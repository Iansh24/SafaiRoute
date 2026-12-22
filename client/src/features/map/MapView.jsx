// OWNER: Person 2
import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { APP_CONFIG } from '../../config';
import TruckMarker from './TruckMarker';
import Legend from './Legend';

const ROUTE_COLORS = ['#15803d', '#1d4ed8', '#d97706', '#7c3aed', '#0f766e'];

const dumpIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<div class="pin-badge pin-dump" title="Dump Yard"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/></svg></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -14],
});

function getBinColor(fillPct) {
  if (fillPct >= 80) return '#dc2626';
  if (fillPct >= 50) return '#eab308';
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

export default function MapView({ bins = [], trucks = [], dumps = [], plan, loading }) {
  const allPoints = useMemo(() => {
    const pts = [];
    bins.forEach((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng) && pts.push([b.lat, b.lng]));
    trucks.forEach((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng) && pts.push([t.lat, t.lng]));
    dumps.forEach((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng) && pts.push([d.lat, d.lng]));
    return pts;
  }, [bins, trucks, dumps]);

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

            {(plan?.routes || []).map((route, idx) =>
              route.geometry?.length > 1 ? (
                <Polyline
                  key={route.truckId || idx}
                  positions={route.geometry}
                  pathOptions={{
                    color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
                    weight: 4,
                    opacity: 0.85,
                  }}
                />
              ) : null
            )}

            {bins.map((bin) => {
              const color = getBinColor(bin.fillPct);
              const demandKg = Math.round(((bin.capacityKg || 0) * (bin.fillPct || 0)) / 100);
              return (
                <CircleMarker
                  key={bin._id}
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
                      <strong style={{ display: 'block', marginBottom: '4px' }}>{bin.name}</strong>
                      <div>Area: {bin.area}</div>
                      <div>Type: {bin.type}</div>
                      <div>
                        Fill: <strong>{bin.fillPct}%</strong> ({demandKg} / {bin.capacityKg} kg)
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}

            {trucks.map((truck) => (
              <TruckMarker key={truck._id} truck={truck} />
            ))}

            {dumps.map((dump) => (
              <Marker key={dump._id} position={[dump.lat, dump.lng]} icon={dumpIcon}>
                <Popup>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>{dump.name}</strong>
                    <div>Dump Yard</div>
                    <div>
                      {dump.lat.toFixed(4)}, {dump.lng.toFixed(4)}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>
      <Legend />
    </div>
  );
}

