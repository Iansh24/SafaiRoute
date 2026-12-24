// OWNER: Person 1
import { roadKm } from '../../utils/distance.js';

const OSRM_TABLE_BASE_URL = 'https://router.project-osrm.org/table/v1/driving';
const OSRM_TIMEOUT_MS = 5000;

const matrixCache = new Map();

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

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function buildFallbackMatrix(points) {
  const n = points.length;
  const matrix = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) {
        matrix[i][j] = 0;
      } else {
        matrix[i][j] = roundKm(roadKm(points[i], points[j]));
      }
    }
  }

  return matrix;
}

async function fetchOsrmMatrix(points) {
  const n = points.length;
  // OSRM expects longitude,latitude order
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `${OSRM_TABLE_BASE_URL}/${coords}?annotations=distance`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`OSRM HTTP ${res.status}`);
    }

    const data = await res.json();
    if (
      !data ||
      data.code !== 'Ok' ||
      !Array.isArray(data.distances) ||
      data.distances.length !== n
    ) {
      throw new Error('OSRM returned invalid table payload or dimensions');
    }

    const matrix = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i += 1) {
      const row = data.distances[i];
      if (!Array.isArray(row) || row.length !== n) {
        throw new Error(`OSRM returned invalid row dimensions at index ${i}`);
      }

      for (let j = 0; j < n; j += 1) {
        if (i === j) {
          matrix[i][j] = 0;
        } else {
          const meters = row[j];
          if (typeof meters === 'number' && Number.isFinite(meters) && meters >= 0) {
            matrix[i][j] = roundKm(meters / 1000);
          } else {
            matrix[i][j] = roundKm(roadKm(points[i], points[j]));
          }
        }
      }
    }

    return matrix;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Compute an NxN road distance matrix (in km) for an array of { lat, lng } points.
 * Uses OSRM /table with in-memory caching and falls back to roadKm() on error/offline.
 */
export async function getDistanceMatrix(points) {
  if (!Array.isArray(points) || points.length === 0) {
    return [];
  }

  validatePoints(points);

  if (points.length === 1) {
    return [[0]];
  }

  const cacheKey = buildCacheKey(points);
  if (matrixCache.has(cacheKey)) {
    return cloneMatrix(matrixCache.get(cacheKey));
  }

  let matrix;
  try {
    matrix = await fetchOsrmMatrix(points);
  } catch (err) {
    console.warn('[distanceMatrix] OSRM fallback used:', err.message);
    matrix = buildFallbackMatrix(points);
  }

  matrixCache.set(cacheKey, matrix);
  return cloneMatrix(matrix);
}

/**
 * Clear the in-memory distance matrix cache.
 */
export function clearDistanceCache() {
  matrixCache.clear();
}
