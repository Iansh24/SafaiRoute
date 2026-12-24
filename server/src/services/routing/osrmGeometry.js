// OWNER: Person 1

const OSRM_ROUTE_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const OSRM_TIMEOUT_MS = 5000;

const geometryCache = new Map();

function roundKm(value) {
  return Math.round(value * 1000) / 1000;
}

function validatePoints(points) {
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    if (
      !point ||
      typeof point.lat !== 'number' ||
      typeof point.lng !== 'number' ||
      !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lng) ||
      point.lat < -90 ||
      point.lat > 90 ||
      point.lng < -180 ||
      point.lng > 180
    ) {
      throw new Error(
        `Invalid point at index ${i}: expected finite numeric lat (-90..90) and lng (-180..180)`
      );
    }
  }
}

function buildCacheKey(points) {
  return points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');
}

function cloneResult(result) {
  return {
    geometry: result.geometry.map(([lat, lng]) => [lat, lng]),
    distanceKm: result.distanceKm,
    usedFallback: result.usedFallback,
  };
}

async function fetchOsrmGeometry(points) {
  // OSRM expects longitude,latitude order
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `${OSRM_ROUTE_BASE_URL}/${coords}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`OSRM HTTP ${res.status}`);
    }

    const data = await res.json();
    const firstRoute = Array.isArray(data?.routes) ? data.routes[0] : null;
    const rawCoords = firstRoute?.geometry?.coordinates;

    if (!data || data.code !== 'Ok' || !Array.isArray(rawCoords) || rawCoords.length === 0) {
      throw new Error('OSRM returned invalid route geometry payload');
    }

    // Convert GeoJSON [lng, lat] pairs to Leaflet [lat, lng]
    const geometry = rawCoords.map(([lng, lat]) => [lat, lng]);
    const distanceKm =
      typeof firstRoute.distance === 'number' &&
      Number.isFinite(firstRoute.distance) &&
      firstRoute.distance >= 0
        ? roundKm(firstRoute.distance / 1000)
        : null;

    return {
      geometry,
      distanceKm,
      usedFallback: false,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetch real road driving geometry ([lat, lng] pairs) for ordered { lat, lng } points.
 * Uses OSRM /route with in-memory caching and falls back to straight-line points on error/offline.
 */
export async function getRouteGeometry(points) {
  if (!Array.isArray(points) || points.length === 0) {
    return { geometry: [], distanceKm: 0, usedFallback: false };
  }

  validatePoints(points);

  if (points.length === 1) {
    return {
      geometry: [[points[0].lat, points[0].lng]],
      distanceKm: 0,
      usedFallback: false,
    };
  }

  const cacheKey = buildCacheKey(points);
  if (geometryCache.has(cacheKey)) {
    return cloneResult(geometryCache.get(cacheKey));
  }

  let result;
  try {
    result = await fetchOsrmGeometry(points);
  } catch (err) {
    console.warn('[osrmGeometry] fallback used:', err.message);
    result = {
      geometry: points.map((p) => [p.lat, p.lng]),
      distanceKm: null,
      usedFallback: true,
    };
  }

  geometryCache.set(cacheKey, result);
  return cloneResult(result);
}

/**
 * Clear the in-memory route geometry cache.
 */
export function clearGeometryCache() {
  geometryCache.clear();
}
