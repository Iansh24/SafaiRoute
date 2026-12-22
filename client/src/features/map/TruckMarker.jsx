// OWNER: Person 2
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

const truckIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<div class="pin-badge pin-truck" title="Truck"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg></div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -14],
});

export default function TruckMarker({ truck }) {
  if (!Number.isFinite(truck?.lat) || !Number.isFinite(truck?.lng)) {
    return null;
  }

  return (
    <Marker position={[truck.lat, truck.lng]} icon={truckIcon}>
      <Popup>
        <div style={{ minWidth: '170px' }}>
          <strong style={{ display: 'block', marginBottom: '4px' }}>{truck.name}</strong>
          <div>Status: {truck.status || 'idle'}</div>
          <div>
            Load: {truck.loadKg ?? 0} / {truck.capacityKg} kg
          </div>
          <div>Efficiency: {truck.kmPerLitre} km/L</div>
        </div>
      </Popup>
    </Marker>
  );
}

