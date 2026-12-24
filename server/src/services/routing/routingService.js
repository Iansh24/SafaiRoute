// OWNER: Person 1
import Bin from '../../models/Bin.js';
import Truck from '../../models/Truck.js';
import DumpYard from '../../models/DumpYard.js';
import RoutePlan from '../../models/RoutePlan.js';
import { selectAndPrioritizeBins } from './binSelection.js';
import { getDistanceMatrix } from './distanceMatrix.js';
import { assignBinsToTrucks } from './cvrpAssign.js';
import { optimizeRouteTrips } from './twoOpt.js';
import { getRouteGeometry } from './osrmGeometry.js';

function roundKm(value) {
  return Math.round(value * 1000) / 1000;
}

function createEmptyPlan(type = 'optimized') {
  return {
    _id: null,
    createdAt: new Date().toISOString(),
    type,
    totalKm: 0,
    unservedBinIds: [],
    routes: [],
  };
}

function buildPointsAndIndex(trucks, bins, dumps) {
  const points = [];
  const pointsIndex = new Map();

  const register = (item) => {
    const idKey = String(item._id);
    if (!pointsIndex.has(idKey)) {
      pointsIndex.set(idKey, points.length);
      points.push({ lat: item.lat, lng: item.lng });
    }
  };

  for (const truck of trucks) register(truck);
  for (const bin of bins) register(bin);
  for (const dump of dumps) register(dump);

  return { points, pointsIndex };
}

/**
 * Compute optimized CVRP routes across the fleet, fetch road geometry,
 * and persist the resulting RoutePlan (`type: 'optimized'`) in MongoDB.
 */
export async function optimizeRoutes() {
  const [bins, trucks, dumps] = await Promise.all([
    Bin.find().lean(),
    Truck.find().lean(),
    DumpYard.find().lean(),
  ]);

  if (dumps.length === 0 || trucks.length === 0) {
    const emptyPlan = await RoutePlan.create({
      type: 'optimized',
      totalKm: 0,
      unservedBinIds: [],
      routes: [],
    });
    return emptyPlan.toObject();
  }

  // Step 1: Select & prioritize bins
  const prioritizedBins = selectAndPrioritizeBins(bins);
  if (prioritizedBins.length === 0) {
    const emptyPlan = await RoutePlan.create({
      type: 'optimized',
      totalKm: 0,
      unservedBinIds: [],
      routes: [],
    });
    return emptyPlan.toObject();
  }

  // Step 2: Unified distance matrix (OSRM /table with cached fallback)
  const { points, pointsIndex } = buildPointsAndIndex(trucks, prioritizedBins, dumps);
  const matrix = await getDistanceMatrix(points);

  // Step 3: Capacity-aware CVRP assignment (max 2 trips/truck)
  const { routes: assignedRoutes, unservedBinIds } = assignBinsToTrucks({
    prioritizedBins,
    trucks,
    dumps,
    pointsIndex,
    matrix,
    maxTripsPerTruck: 2,
  });

  // Step 4: Intra-trip 2-opt improvement
  const twoOptRoutes = assignedRoutes.map((route) =>
    optimizeRouteTrips(route, pointsIndex, matrix)
  );

  // Step 5: Road geometry per truck (sequential to respect OSRM rate limits)
  const finalRoutes = [];
  for (const route of twoOptRoutes) {
    const geoPoints = [
      route.startPoint,
      ...route.stops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ];
    const { geometry, distanceKm: osrmDistanceKm, usedFallback } =
      await getRouteGeometry(geoPoints);

    const distanceKm =
      !usedFallback && osrmDistanceKm !== null ? osrmDistanceKm : route.distanceKm;

    finalRoutes.push({
      truckId: route.truckId,
      distanceKm: roundKm(distanceKm),
      geometry,
      stops: route.stops.map((s) => ({
        kind: s.kind,
        refId: s.refId,
        lat: s.lat,
        lng: s.lng,
        loadKg: s.loadKg,
        done: false,
      })),
    });
  }

  const totalKm = roundKm(finalRoutes.reduce((sum, r) => sum + r.distanceKm, 0));

  const savedPlan = await RoutePlan.create({
    type: 'optimized',
    totalKm,
    unservedBinIds,
    routes: finalRoutes,
  });

  return savedPlan.toObject();
}

/**
 * Stub: Re-optimize remaining routes after overflow or truckFull event.
 * Will be implemented in Prompt 6.
 */
export async function reoptimizeRoutes({ planId, event, binId, truckId }) {
  if (planId) {
    const existing = await RoutePlan.findById(planId).lean();
    if (existing) {
      return existing;
    }
  }
  return createEmptyPlan('optimized');
}

/**
 * Return latest saved RoutePlan (filtered by type if provided), or an empty plan shape.
 */
export async function getLatestPlan(type) {
  const filter = type && ['fixed', 'optimized'].includes(type) ? { type } : {};
  const latest = await RoutePlan.findOne(filter).sort({ createdAt: -1 }).lean();
  if (latest) {
    return latest;
  }
  return createEmptyPlan(filter.type || 'optimized');
}
