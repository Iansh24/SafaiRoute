// OWNER: Person 2
import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { APP_CONFIG } from '../../config';
import TruckMarker from './TruckMarker';
import Legend from './Legend';

const dumpIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<div class="pin-badge pin-dump" title="Dump Yard"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/></svg></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -14],
});

function hasValidCoords(item) {
  return Boolean(item) && Number.isFinite(item.lat) && Number.isFinite(item.lng);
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

function FitBounds({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    }
  }, [points, map]);

  return null;
}

export default function MapView({ bins = [], trucks = [], dumps = [], plan = null, loading = false }) {
  // `plan` is accepted to preserve the dashboard contract; route polylines belong to Step 2.
  void plan;

  const validBins = useMemo(() => (Array.isArray(bins) ? bins.filter(hasValidCoords) : []), [bins]);
  const validTrucks = useMemo(() => (Array.isArray(trucks) ? trucks.filter(hasValidCoords) : []), [trucks]);
  const validDumps = useMemo(() => (Array.isArray(dumps) ? dumps.filter(hasValidCoords) : []), [dumps]);

  const allPoints = useMemo(() => {
    const pts = [];
    validBins.forEach((b) => pts.push([b.lat, b.lng]));
    validTrucks.forEach((t) => pts.push([t.lat, t.lng]));
    validDumps.forEach((d) => pts.push([d.lat, d.lng]));
    return pts;
  }, [validBins, validTrucks, validDumps]);

  const binMarkers = useMemo(
    () =>
      validBins.map((bin, idx) => {
        const fillPct = normalizeFillPct(bin.fillPct);
        const color = getBinColor(fillPct);
        const capacityKg = Number.isFinite(Number(bin.capacityKg)) ? Number(bin.capacityKg) : null;
        const demandKg = capacityKg !== null ? Math.round((capacityKg * fillPct) / 100) : null;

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
              <div style={{ minWidth: '170px' }}>
                <strong style={{ display: 'block', marginBottom: '4px' }}>{bin.name || 'Unnamed Bin'}</strong>
                <div>Area: {bin.area || 'Unknown'}</div>
                <div>Type: {bin.type || 'Unknown'}</div>
                <div>
                  Fill: <strong>{fillPct}%</strong>
                  {capacityKg !== null ? ` (${demandKg} / ${capacityKg} kg)` : ''}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      }),
    [validBins]
  );

  const truckMarkers = useMemo(
    () => validTrucks.map((truck, idx) => <TruckMarker key={truck._id || `truck-${idx}`} truck={truck} />),
    [validTrucks]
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
                {dump.lat.toFixed(4)}, {dump.lng.toFixed(4)}
              </div>
            </div>
          </Popup>
        </Marker>
      )),
    [validDumps]
  );

  return (
    <div className="card map-card">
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
            <FitBounds points={allPoints} />

            {binMarkers}
            {truckMarkers}
            {dumpMarkers}
          </MapContainer>
        )}
      </div>
      <Legend />
    </div>
  );
}

