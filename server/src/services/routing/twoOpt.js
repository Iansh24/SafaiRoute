// OWNER: Person 1
import { roadKm } from '../../utils/distance.js';

const EPSILON = 1e-6;
const DEFAULT_MAX_ITERATIONS = 100;

function roundKm(value) {
  return Math.round(value * 1000) / 1000;
}

function roundKg(value) {
  return Math.round(value * 100) / 100;
}

function coordKey(point) {
  return `${Number(point.lat).toFixed(5)},${Number(point.lng).toFixed(5)}`;
}

function lookupMatrixIndex(pointsIndex, point) {
  if (!pointsIndex || !point) return undefined;

  if (typeof pointsIndex === 'function') {
    return pointsIndex(point);
  }

  const keys = [];
  if (point.refId !== undefined && point.refId !== null) keys.push(String(point.refId));
  if (point._id !== undefined && point._id !== null) keys.push(String(point._id));
  if (Number.isFinite(point.lat) && Number.isFinite(point.lng)) {
    keys.push(coordKey(point));
  }

  for (const key of keys) {
    const idx = pointsIndex instanceof Map ? pointsIndex.get(key) : pointsIndex[key];
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) {
      return idx;
    }
  }

  return undefined;
}

function createDistFn(pointsIndex, matrix) {
  return function distFn(a, b) {
    if (!a || !b) return 0;

    if (Array.isArray(matrix) && pointsIndex) {
      const idxA = lookupMatrixIndex(pointsIndex, a);
      const idxB = lookupMatrixIndex(pointsIndex, b);
      if (
        idxA !== undefined &&
        idxB !== undefined &&
        Array.isArray(matrix[idxA]) &&
        typeof matrix[idxA][idxB] === 'number' &&
        Number.isFinite(matrix[idxA][idxB])
      ) {
        return matrix[idxA][idxB];
      }
    }

    return roundKm(roadKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }));
  };
}

function computeTripDistance(stops, startPoint, endPoint, distFn) {
  let total = 0;
  let prev = startPoint || null;

  for (const stop of stops) {
    if (prev) {
      total += distFn(prev, stop);
    }
    prev = stop;
  }

  if (endPoint && prev) {
    total += distFn(prev, endPoint);
  }

  return total;
}

function computeRouteDistance(startPoint, stops, distFn) {
  let total = 0;
  let prev = startPoint || null;

  for (const stop of stops) {
    if (prev) {
      total += distFn(prev, stop);
    }
    prev = stop;
  }

  return roundKm(total);
}

/**
 * Run 2-opt local search on the bin stops of a single trip.
 * Does not mutate input stops and never moves already-completed (`done: true`) stops.
 */
export function optimizeTripWithTwoOpt(stops, startPoint, endPoint, distFn, options = {}) {
  if (!Array.isArray(stops) || stops.length < 2) {
    return Array.isArray(stops) ? stops.map((s) => ({ ...s })) : [];
  }

  const maxIterations = Math.max(1, Number(options.maxIterations) || DEFAULT_MAX_ITERATIONS);
  let best = stops.map((s) => ({ ...s }));
  let bestDist = computeTripDistance(best, startPoint, endPoint, distFn);

  // Keep any leading completed stops locked in place
  let firstMutableIndex = 0;
  while (firstMutableIndex < best.length && best[firstMutableIndex]?.done) {
    firstMutableIndex += 1;
  }

  for (let iter = 0; iter < maxIterations; iter += 1) {
    let improved = false;

    for (let i = firstMutableIndex; i < best.length - 1; i += 1) {
      for (let j = i + 1; j < best.length; j += 1) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];

        const candidateDist = computeTripDistance(candidate, startPoint, endPoint, distFn);
        if (candidateDist + EPSILON < bestDist) {
          best = candidate;
          bestDist = candidateDist;
          improved = true;
        }
      }
    }

    if (!improved) {
      break;
    }
  }

  return best;
}

/**
 * Optimize every trip within a route independently without crossing dump yard stops.
 * Returns a new route object with updated trips, flattened stops, running loadKg, beforeKm, and afterKm.
 */
export function optimizeRouteTrips(route, pointsIndex, matrix, options = {}) {
  if (!route || !Array.isArray(route.trips)) {
    return route;
  }

  const distFn = createDistFn(pointsIndex, matrix);
  const originalTrips = route.trips;

  // Infer initial load if not explicitly provided on route
  let initialLoadKg = 0;
  if (typeof route.initialLoadKg === 'number' && Number.isFinite(route.initialLoadKg)) {
    initialLoadKg = Math.max(0, route.initialLoadKg);
  } else if (originalTrips.length > 0 && Array.isArray(originalTrips[0].stops)) {
    const trip0Demand = originalTrips[0].stops.reduce(
      (sum, s) => sum + (s.kind !== 'dump' ? Number(s.demandKg) || 0 : 0),
      0
    );
    const inferred = (Number(originalTrips[0].loadKg) || 0) - trip0Demand;
    if (inferred > 0) {
      initialLoadKg = roundKg(inferred);
    }
  }

  const beforeKm = Array.isArray(route.stops) && route.stops.length > 0
    ? computeRouteDistance(route.startPoint, route.stops, distFn)
    : (() => {
        const flatBefore = [];
        for (const t of originalTrips) {
          for (const s of t.stops || []) flatBefore.push(s);
          if (t.dumpStop) flatBefore.push(t.dumpStop);
        }
        return computeRouteDistance(route.startPoint, flatBefore, distFn);
      })();

  const optimizedTrips = [];
  let prevTripEnd = route.startPoint || null;

  for (const trip of originalTrips) {
    const binStops = (trip.stops || [])
      .filter((s) => s.kind !== 'dump')
      .map((s) => ({ ...s }));
    const dumpStop = trip.dumpStop ? { ...trip.dumpStop } : null;

    const optimizedBins = optimizeTripWithTwoOpt(
      binStops,
      prevTripEnd,
      dumpStop,
      distFn,
      options
    );

    optimizedTrips.push({
      ...trip,
      stops: optimizedBins,
      dumpStop,
    });

    prevTripEnd =
      dumpStop || (optimizedBins.length > 0 ? optimizedBins[optimizedBins.length - 1] : prevTripEnd);
  }

  const stops = [];
  let runningLoad = initialLoadKg;

  for (const trip of optimizedTrips) {
    for (const binStop of trip.stops) {
      const demand = Number.isFinite(binStop.demandKg) ? binStop.demandKg : 0;
      runningLoad = roundKg(runningLoad + demand);
      stops.push({
        kind: 'bin',
        refId: binStop.refId,
        lat: binStop.lat,
        lng: binStop.lng,
        loadKg: runningLoad,
        done: Boolean(binStop.done),
      });
    }

    if (trip.dumpStop) {
      runningLoad = 0;
      stops.push({
        kind: 'dump',
        refId: trip.dumpStop.refId,
        lat: trip.dumpStop.lat,
        lng: trip.dumpStop.lng,
        loadKg: 0,
        done: Boolean(trip.dumpStop.done),
      });
    }
  }

  const afterKm = computeRouteDistance(route.startPoint, stops, distFn);

  return {
    ...route,
    trips: optimizedTrips,
    stops,
    distanceKm: afterKm,
    beforeKm,
    afterKm,
  };
}
