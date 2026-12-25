// OWNER: Person 2
import { useEffect, useRef } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

const truckIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<div class="pin-badge pin-truck" title="Truck"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -14],
});

function isValidLatLngPair(pos) {
  return Array.isArray(pos) && pos.length >= 2 && Number.isFinite(pos[0]) && Number.isFinite(pos[1]);
}

export default function TruckMarker({ truck, positionOverride = null }) {
  const markerRef = useRef(null);

  const hasOverride = isValidLatLngPair(positionOverride);
  const lat = hasOverride ? positionOverride[0] : truck?.lat;
  const lng = hasOverride ? positionOverride[1] : truck?.lng;
  const hasValidPosition = Number.isFinite(lat) && Number.isFinite(lng);

  useEffect(() => {
    if (markerRef.current && hasValidPosition) {
      markerRef.current.setLatLng([lat, lng]);
    }
  }, [lat, lng, hasValidPosition]);

  if (!hasValidPosition) {
    return null;
  }

  return (
    <Marker ref={markerRef} position={[lat, lng]} icon={truckIcon}>
      <Popup>
        <div style={{ minWidth: '170px' }}>
          <strong style={{ display: 'block', marginBottom: '4px' }}>
            {truck.name || 'Unnamed Truck'}
          </strong>
          <div>Status: {truck.status || 'idle'}</div>
          <div>
            Load: {truck.loadKg ?? 0} / {truck.capacityKg ?? '—'} kg
          </div>
          <div>Efficiency: {truck.kmPerLitre ?? '—'} km/L</div>
        </div>
      </Popup>
    </Marker>
  );
}

