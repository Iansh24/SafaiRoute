// OWNER: Person 2
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { APP_CONFIG } from '../../config';
import { tickSimulation } from '../../api/sim';
import { getLatestRoute } from '../../api/routes';
import TruckMarker from './TruckMarker';
import Legend from './Legend';

const ROUTE_COLORS = ['#15803d', '#1d4ed8', '#d97706', '#7c3aed', '#0f766e', '#db2777', '#0284c7', '#be123c'];
const ANIMATION_INTERVAL_MS = 180;
const MAX_STEPS_PER_STOP = 18;
const TICK_ERROR_COOLDOWN_MS = 3000;

const dumpIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<div class="pin-badge pin-dump" title="Dump Yard"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/></svg></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -14],
});

const stopIconCache = new Map();

function getStopIcon(label, color, done) {
  const key = `${color}|${label}|${done ? '1' : '0'}`;
  if (stopIconCache.has(key)) {
    return stopIconCache.get(key);
  }

  const bg = done ? '#64748b' : color;
  const text = done ? '&#10003;' : label;
  const icon = L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="width:18px;height:18px;border-radius:50%;background:${bg};color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;box-shadow:0 1px 3px rgba(15,23,42,0.35);line-height:1;">${text}</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });

  stopIconCache.set(key, icon);
  return icon;
}

function hasValidCoords(item) {
  return Boolean(item) && Number.isFinite(item.lat) && Number.isFinite(item.lng);
}

function isValidLatLngPair(point) {
  return Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1]);
}

function findClosestGeometryIndex(geometry, lat, lng, startIndex = 0) {
  if (geometry.length === 0 || !Number.isFinite(lat) || !Number.isFinite(lng)) return -1;

  const from = Math.max(0, Math.min(startIndex, geometry.length - 1));
  let bestIdx = from;
  let bestDistSq = Infinity;

  for (let i = from; i < geometry.length; i += 1) {
    const dLat = geometry[i][0] - lat;
    const dLng = geometry[i][1] - lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function getBinPriorityInfo(bin) {
  const type = String(bin?.type || '').toLowerCase();
  const fillPct = normalizeFillPct(bin?.fillPct);
  const thresholds = { hospital: 40, market: 60, commercial: 60, residential: 60 };
  const ranks = { hospital: 1, market: 2, commercial: 3, residential: 4 };
  const threshold = thresholds[type] ?? 60;
  const rank = ranks[type] ?? 5;
  const selected = fillPct >= threshold;
  const label = type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Bin';

  let reason;
  if (!selected) {
    reason = `Below threshold (${fillPct}% < ${threshold}%)`;
  } else if (type === 'hospital') {
    reason = `Hospital priority (${fillPct}% >= ${threshold}%)`;
  } else {
    reason = `${label} high fill (${fillPct}% >= ${threshold}%)`;
  }

  return {
    selected,
    rank,
    threshold,
    reason,
  };
}

function normalizeFillPct(fillPct) {
  const num = Number(fillPct);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

function getBinColor(fillPct) {
  const fill = normalizeFillPct(fillPct);
  if (fill >= 80) return '#dc2626';
  if (fill >= 50) return '#eab308';
  return '#16a34a';
}

function FitBounds({ points, fitKey }) {
  const map = useMap();
  const lastFitKeyRef = useRef('');

  useEffect(() => {
    if (points.length === 0 || lastFitKeyRef.current === fitKey) return;
    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
      lastFitKeyRef.current = fitKey;
    }
  }, [points, fitKey, map]);

  return null;
}

export default function MapView({
  bins = [],
  trucks = [],
  dumps = [],
  plan = null,
  loading = false,
  paused = false,
}) {
  const [liveTrucks, setLiveTrucks] = useState(() => (Array.isArray(trucks) ? trucks : []));
  const [livePlan, setLivePlan] = useState(plan);
  const [animatedPositions, setAnimatedPositions] = useState({});
  const [planView, setPlanView] = useState(() => (plan?.type === 'fixed' ? 'fixed' : 'optimized'));
  const [comparePlan, setComparePlan] = useState(null);
  const [loadingPlanView, setLoadingPlanView] = useState(false);
  const [planViewError, setPlanViewError] = useState('');

  const isMountedRef = useRef(true);
  const tickInFlightRef = useRef(false);
  const lastTickErrorAtRef = useRef(0);
  const animStateRef = useRef(new Map());
  const trucksRef = useRef(liveTrucks);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    trucksRef.current = liveTrucks;
  }, [liveTrucks]);

  useEffect(() => {
    setLiveTrucks(Array.isArray(trucks) ? trucks : []);
    setAnimatedPositions({});
    animStateRef.current.clear();
  }, [trucks]);

  useEffect(() => {
    setLivePlan(plan);
    setPlanView(plan?.type === 'fixed' ? 'fixed' : 'optimized');
    setComparePlan(null);
    setPlanViewError('');
    setAnimatedPositions({});
    animStateRef.current.clear();
    lastTickErrorAtRef.current = 0;
  }, [plan]);

  const activePropPlanType = livePlan?.type === 'fixed' ? 'fixed' : 'optimized';
  const isViewingActivePlan = planView === activePropPlanType;
  const displayedPlan = isViewingActivePlan ? livePlan : comparePlan;

  const handlePlanViewChange = async (nextType) => {
    if (nextType === planView) return;

    setPlanView(nextType);
    setPlanViewError('');

    if (nextType === activePropPlanType) {
      setComparePlan(null);
      return;
    }

    setLoadingPlanView(true);
    try {
      const fetched = await getLatestRoute(nextType);
      if (!isMountedRef.current) return;
      setComparePlan(fetched && typeof fetched === 'object' ? fetched : null);
    } catch (err) {
      if (!isMountedRef.current) return;
      setComparePlan(null);
      setPlanViewError(`Failed to load ${nextType} plan: ${err?.message || 'Unexpected error'}`);
    } finally {
      if (isMountedRef.current) {
        setLoadingPlanView(false);
      }
    }
  };

  const validBins = useMemo(() => (Array.isArray(bins) ? bins.filter(hasValidCoords) : []), [bins]);
  const validTrucks = useMemo(() => (Array.isArray(liveTrucks) ? liveTrucks.filter(hasValidCoords) : []), [liveTrucks]);
  const validDumps = useMemo(() => (Array.isArray(dumps) ? dumps.filter(hasValidCoords) : []), [dumps]);

  const binMetaById = useMemo(
    () =>
      new Map(
        (Array.isArray(bins) ? bins : [])
          .filter((b) => b?._id != null)
          .map((b) => [String(b._id), { name: b.name, area: b.area, type: b.type }])
      ),
    [bins]
  );

  const truckNamesById = useMemo(
    () =>
      new Map(
        (Array.isArray(liveTrucks) ? liveTrucks : [])
          .filter((t) => t?._id != null)
          .map((t) => [String(t._id), t.name])
      ),
    [liveTrucks]
  );

  const dumpNamesById = useMemo(
    () => new Map((Array.isArray(dumps) ? dumps : []).filter((d) => d?._id != null).map((d) => [String(d._id), d.name])),
    [dumps]
  );

  const validRoutes = useMemo(() => {
    if (!Array.isArray(displayedPlan?.routes)) return [];
    return displayedPlan.routes
      .filter((route) => Boolean(route))
      .map((route, idx) => {
        const geometry = Array.isArray(route.geometry)
          ? route.geometry.filter(isValidLatLngPair).map(([lat, lng]) => [lat, lng])
          : [];
        const stops = Array.isArray(route.stops) ? route.stops.filter(hasValidCoords) : [];
        const truckIdKey = route.truckId != null ? String(route.truckId) : '';
        const truckName = (truckIdKey && truckNamesById.get(truckIdKey)) || `Truck ${idx + 1}`;
        const distanceKm = Number.isFinite(Number(route.distanceKm)) ? Number(route.distanceKm) : null;

        return {
          key: truckIdKey || `route-${idx}`,
          truckIdKey,
          truckName,
          distanceKm,
          color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
          geometry,
          stops,
        };
      });
  }, [displayedPlan, truckNamesById]);

  const hasPendingStops = useMemo(
    () =>
      isViewingActivePlan &&
      Boolean(livePlan?._id) &&
      validRoutes.some((route) => route.truckIdKey && route.stops.some((stop) => !stop.done)),
    [isViewingActivePlan, livePlan?._id, validRoutes]
  );

  useEffect(() => {
    if (paused || !hasPendingStops || !livePlan?._id) {
      if (!hasPendingStops || !livePlan?._id) {
        animStateRef.current.clear();
        setAnimatedPositions({});
      }
      return undefined;
    }

    const planId = livePlan._id;
    const trucksById = new Map(
      trucksRef.current.filter((t) => t?._id != null).map((t) => [String(t._id), t])
    );

    const activeSegments = [];
    for (const route of validRoutes) {
      if (!route.truckIdKey) continue;
      const truck = trucksById.get(route.truckIdKey);
      if (!truck) continue;

      const nextStopIdx = route.stops.findIndex((stop) => !stop.done);
      if (nextStopIdx === -1) {
        animStateRef.current.delete(route.truckIdKey);
        continue;
      }

      const nextStop = route.stops[nextStopIdx];
      const existing = animStateRef.current.get(route.truckIdKey);
      const isSameTarget =
        existing && existing.planId === planId && existing.stopIdx === nextStopIdx;

      if (isSameTarget) {
        activeSegments.push(existing);
        continue;
      }

      const startGeoIdx =
        route.geometry.length > 0
          ? Math.max(0, findClosestGeometryIndex(route.geometry, truck.lat, truck.lng, 0))
          : -1;
      const endGeoIdx =
        route.geometry.length > 0
          ? Math.max(
              startGeoIdx,
              findClosestGeometryIndex(route.geometry, nextStop.lat, nextStop.lng, startGeoIdx)
            )
          : -1;
      const span = endGeoIdx > startGeoIdx ? endGeoIdx - startGeoIdx : 0;
      const step = span > 0 ? Math.max(1, Math.ceil(span / MAX_STEPS_PER_STOP)) : 0;

      const segment = {
        truckIdKey: route.truckIdKey,
        planId,
        stopIdx: nextStopIdx,
        geoIdx: startGeoIdx,
        endGeoIdx,
        step,
        geometry: route.geometry,
      };
      animStateRef.current.set(route.truckIdKey, segment);
      activeSegments.push(segment);
    }

    if (activeSegments.length === 0) {
      return undefined;
    }

    const syncTickWithBackend = async () => {
      if (tickInFlightRef.current) return;
      if (Date.now() - lastTickErrorAtRef.current < TICK_ERROR_COOLDOWN_MS) return;

      tickInFlightRef.current = true;
      try {
        const result = await tickSimulation(planId);
        if (!isMountedRef.current) return;

        if (Array.isArray(result?.trucks)) {
          setLiveTrucks(result.trucks);
        }
        if (result?.plan && typeof result.plan === 'object') {
          setLivePlan(result.plan);
        }
        setAnimatedPositions({});
      } catch (err) {
        lastTickErrorAtRef.current = Date.now();
        console.warn('Simulation tick failed:', err?.message || err);
      } finally {
        tickInFlightRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      const nextOverrides = {};
      let reachedStop = false;

      for (const seg of activeSegments) {
        if (seg.geometry.length === 0 || seg.geoIdx >= seg.endGeoIdx || seg.step === 0) {
          reachedStop = true;
          continue;
        }

        const nextIdx = Math.min(seg.endGeoIdx, seg.geoIdx + seg.step);
        seg.geoIdx = nextIdx;
        nextOverrides[seg.truckIdKey] = seg.geometry[nextIdx];

        if (nextIdx >= seg.endGeoIdx) {
          reachedStop = true;
        }
      }

      if (isMountedRef.current && Object.keys(nextOverrides).length > 0) {
        setAnimatedPositions((prev) => ({ ...prev, ...nextOverrides }));
      }

      if (reachedStop) {
        syncTickWithBackend();
      }
    }, ANIMATION_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [paused, hasPendingStops, livePlan?._id, validRoutes]);

  const allPoints = useMemo(() => {
    const pts = [];
    validBins.forEach((b) => pts.push([b.lat, b.lng]));
    validTrucks.forEach((t) => pts.push([t.lat, t.lng]));
    validDumps.forEach((d) => pts.push([d.lat, d.lng]));
    validRoutes.forEach((route) => {
      route.stops.forEach((s) => pts.push([s.lat, s.lng]));
    });
    return pts;
  }, [validBins, validTrucks, validDumps, validRoutes]);

  const fitKey = useMemo(
    () => `${validBins.length}|${validDumps.length}|${validTrucks.length}|${displayedPlan?._id || planView}`,
    [validBins.length, validDumps.length, validTrucks.length, displayedPlan?._id, planView]
  );

  const routePolylines = useMemo(
    () =>
      validRoutes.map((route) => {
        const doneCount = route.stops.filter((s) => s.done).length;
        const pendingCount = route.stops.length - doneCount;
        return route.geometry.length > 1 ? (
          <Polyline
            key={`${planView}-${route.key}`}
            positions={route.geometry}
            pathOptions={{
              color: route.color,
              weight: 4,
              opacity: 0.85,
            }}
          >
            <Popup>
              <div style={{ minWidth: '185px' }}>
                <strong style={{ display: 'block', marginBottom: '4px' }}>{route.truckName}</strong>
                <div>Plan type: {displayedPlan?.type || planView}</div>
                {route.distanceKm !== null ? (
                  <div>Distance (est.): {route.distanceKm.toFixed(1)} km</div>
                ) : null}
                <div>
                  Stops: {route.stops.length} ({doneCount} done, {pendingCount} pending)
                </div>
              </div>
            </Popup>
          </Polyline>
        ) : null;
      }),
    [validRoutes, displayedPlan?.type, planView]
  );

  const routeStopMarkers = useMemo(
    () =>
      validRoutes.flatMap((route) =>
        route.stops.map((stop, stopIdx) => {
          const isDump = stop.kind === 'dump';
          const isDone = Boolean(stop.done);
          const refKey = stop.refId != null ? String(stop.refId) : '';
          const binMeta = !isDump && refKey ? binMetaById.get(refKey) : null;
          const stopName = isDump
            ? (refKey && dumpNamesById.get(refKey)) || 'Dump Yard'
            : binMeta?.name || 'Bin';
          const loadKg = Number.isFinite(Number(stop.loadKg)) ? Math.round(Number(stop.loadKg) * 10) / 10 : null;

          return (
            <Marker
              key={`${planView}-${route.key}-stop-${refKey || stopIdx}-${stopIdx}`}
              position={[stop.lat, stop.lng]}
              icon={getStopIcon(String(stopIdx + 1), route.color, isDone)}
              zIndexOffset={-100}
            >
              <Popup>
                <div style={{ minWidth: '190px' }}>
                  <strong style={{ display: 'block', marginBottom: '4px' }}>
                    Stop #{stopIdx + 1}: {stopName}
                  </strong>
                  <div>Truck: {route.truckName}</div>
                  <div>Type: {isDump ? 'Dump Yard' : `Bin${binMeta?.type ? ` (${binMeta.type})` : ''}`}</div>
                  {binMeta?.area ? <div>Area: {binMeta.area}</div> : null}
                  <div>
                    Location: {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                  </div>
                  {loadKg !== null ? (
                    <div>
                      {isDump ? 'Load after dump (est.):' : 'Load after stop (est.):'} {loadKg} kg
                    </div>
                  ) : null}
                  <div>Status: {isDone ? 'Done' : 'Pending'}</div>
                </div>
              </Popup>
            </Marker>
          );
        })
      ),
    [validRoutes, binMetaById, dumpNamesById, planView]
  );

  const binMarkers = useMemo(
    () =>
      validBins.map((bin, idx) => {
        const fillPct = normalizeFillPct(bin.fillPct);
        const color = getBinColor(fillPct);
        const capacityKg = Number.isFinite(Number(bin.capacityKg)) ? Number(bin.capacityKg) : null;
        const demandKg = capacityKg !== null ? Math.round((capacityKg * fillPct) / 100) : null;
        const priority = getBinPriorityInfo(bin);

        return (
          <CircleMarker
            key={bin._id || `bin-${idx}`}
            center={[bin.lat, bin.lng]}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              weight: 1.5,
              fillColor: color,
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <div style={{ minWidth: '205px' }}>
                <strong style={{ display: 'block', marginBottom: '4px' }}>{bin.name || 'Unnamed Bin'}</strong>
                <div>Area: {bin.area || 'Unknown'}</div>
                <div>Type: {bin.type || 'Unknown'}</div>
                <div>
                  Fill (est.): <strong>{fillPct}%</strong>
                  {capacityKg !== null ? ` (${demandKg} / ${capacityKg} kg)` : ''}
                </div>
                <div
                  style={{
                    marginTop: '6px',
                    paddingTop: '6px',
                    borderTop: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ fontWeight: 600, color: priority.selected ? '#15803d' : '#64748b' }}>
                    {priority.selected ? 'Selected for collection' : 'Not selected'}
                  </div>
                  <div>
                    Zone rank: #{priority.rank} &middot; Threshold: {priority.threshold}%
                  </div>
                  <div>Reason: {priority.reason}</div>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  Rule-based estimate (simulation)
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      }),
    [validBins]
  );

  const truckMarkers = useMemo(
    () =>
      validTrucks.map((truck, idx) => {
        const key = truck._id != null ? String(truck._id) : `truck-${idx}`;
        const override =
          isViewingActivePlan && truck._id != null ? animatedPositions[String(truck._id)] : null;
        return <TruckMarker key={key} truck={truck} positionOverride={override} />;
      }),
    [validTrucks, animatedPositions, isViewingActivePlan]
  );

  const dumpMarkers = useMemo(
    () =>
      validDumps.map((dump, idx) => (
        <Marker key={dump._id || `dump-${idx}`} position={[dump.lat, dump.lng]} icon={dumpIcon}>
          <Popup>
            <div>
              <strong style={{ display: 'block', marginBottom: '4px' }}>{dump.name || 'Unnamed Dump Yard'}</strong>
              <div>Dump Yard</div>
              <div>
                Location: {dump.lat.toFixed(4)}, {dump.lng.toFixed(4)}
              </div>
            </div>
          </Popup>
        </Marker>
      )),
    [validDumps]
  );

  const displayedTotalKm = Number.isFinite(Number(displayedPlan?.totalKm))
    ? Number(displayedPlan.totalKm)
    : null;
  const hasDisplayedRoutes = validRoutes.length > 0;

  return (
    <div className="card map-card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 14px',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-surface-muted)',
        }}
      >
        <div className="tabs" role="tablist" aria-label="Route plan view">
          <button
            type="button"
            role="tab"
            aria-selected={planView === 'optimized'}
            className={`tab-btn ${planView === 'optimized' ? 'active' : ''}`}
            onClick={() => handlePlanViewChange('optimized')}
            style={{ padding: '4px 12px', fontSize: '12px' }}
          >
            Optimized
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={planView === 'fixed'}
            className={`tab-btn ${planView === 'fixed' ? 'active' : ''}`}
            onClick={() => handlePlanViewChange('fixed')}
            style={{ padding: '4px 12px', fontSize: '12px' }}
          >
            Fixed
          </button>
        </div>

        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
          {loadingPlanView ? (
            <span>Loading {planView} plan...</span>
          ) : planViewError ? (
            <span style={{ color: 'var(--color-danger)' }}>{planViewError}</span>
          ) : hasDisplayedRoutes && displayedTotalKm !== null ? (
            <span>
              Total (est.): <strong>{displayedTotalKm.toFixed(1)} km</strong> &middot;{' '}
              {validRoutes.length} {validRoutes.length === 1 ? 'route' : 'routes'}
            </span>
          ) : (
            <span>No {planView} route plan available yet.</span>
          )}
        </div>
      </div>

      <div className="map-wrapper">
        {loading && allPoints.length === 0 ? (
          <div className="state-box" style={{ height: '100%', justifyContent: 'center' }}>
            Loading Mumbai ward map...
          </div>
        ) : (
          <MapContainer
            center={APP_CONFIG.defaultCenter}
            zoom={APP_CONFIG.defaultZoom}
            scrollWheelZoom
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitBounds points={allPoints} fitKey={fitKey} />

            {routePolylines}
            {binMarkers}
            {routeStopMarkers}
            {truckMarkers}
            {dumpMarkers}
          </MapContainer>
        )}
      </div>
      <Legend />
    </div>
  );
}

