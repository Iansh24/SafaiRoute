const EARTH_RADIUS_KM = 6371;
const ROAD_TORTUOSITY_FACTOR = 1.3;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in km between two { lat, lng } points.
 */
export function haversineKm(a, b) {
  if (!a || !b || typeof a.lat !== 'number' || typeof a.lng !== 'number' || typeof b.lat !== 'number' || typeof b.lng !== 'number') {
    throw new Error('Both points must have numeric lat and lng');
  }

  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Estimated road distance in km (Haversine * 1.3).
 */
export function roadKm(a, b) {
  return haversineKm(a, b) * ROAD_TORTUOSITY_FACTOR;
}

