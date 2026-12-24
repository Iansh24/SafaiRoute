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
import { roadKm } from '../../utils/distance.js';

function roundKm(value) {
  return Math.round(value * 1000) / 1000;
}

function createServiceError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function findNearestDumpByRoad(point, dumps) {
  let bestDump = null;
  let bestDist = Infinity;

  for (const dump of dumps) {
    const d = roadKm({ lat: point.lat, lng: point.lng }, { lat: dump.lat, lng: dump.lng });
    const dumpId = String(dump._id || '');
    const bestId = bestDump ? String(bestDump._id || '') : '';
    if (d < bestDist || (d === bestDist && dumpId < bestId)) {
      bestDist = d;
      bestDump = dump;
    }
  }

  return bestDump;
}

function computePathFallbackKm(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += roadKm(points[i - 1], points[i]);
  }
  return roundKm(total);
}

function freezeStop(stop) {
  return {
    kind: stop.kind,
    refId: stop.refId,
    lat: stop.lat,
    lng: stop.lng,
    loadKg: stop.loadKg,
    done: Boolean(stop.done),
  };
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
 * Live re-optimization after an `overflow` or `truckFull` event.
 * Keeps all `done: true` stops completely unchanged, starts remaining trucks
 * from their current position & load, and updates the persisted RoutePlan.
 */
export async function reoptimizeRoutes({ planId, event, binId, truckId }) {
  if (!event || !['overflow', 'truckFull'].includes(event)) {
    throw createServiceError(400, "event must be 'overflow' or 'truckFull'");
  }

  if (!planId) {
    throw createServiceError(400, 'planId is required');
  }

  const plan = await RoutePlan.findById(planId);
  if (!plan) {
    throw createServiceError(404, 'RoutePlan not found');
  }

  const [bins, trucks, dumps] = await Promise.all([
    Bin.find().lean(),
    Truck.find().lean(),
    DumpYard.find().lean(),
  ]);

  if (dumps.length === 0) {
    throw createServiceError(400, 'At least one dump yard is required to re-optimize');
  }

  // Step 1: Freeze done stops per truck and collect pending bin IDs
  const doneStopsByTruckId = new Map();
  const pendingBinIdSet = new Set();

  for (const route of plan.routes || []) {
    const tId = String(route.truckId);
    const doneStops = [];

    for (const stop of route.stops || []) {
      if (stop.done) {
        doneStops.push(freezeStop(stop));
      } else if (stop.kind === 'bin') {
        pendingBinIdSet.add(String(stop.refId));
      }
    }

    doneStopsByTruckId.set(tId, doneStops);
  }

  for (const unservedId of plan.unservedBinIds || []) {
    pendingBinIdSet.add(String(unservedId));
  }

  const forceIncludeIds = new Set();
  let fullTruckRoute = null;
  let overflowBinIdStr = null;

  // Step 2: Handle event-specific mutations
  if (event === 'overflow') {
    if (!binId) {
      throw createServiceError(400, 'binId is required for overflow event');
    }

    overflowBinIdStr = String(binId);
    const targetBin = bins.find((b) => String(b._id) === overflowBinIdStr);
    if (!targetBin) {
      throw createServiceError(404, 'Bin not found');
    }

    await Bin.findByIdAndUpdate(binId, { fillPct: 100 });
    targetBin.fillPct = 100;

    pendingBinIdSet.add(overflowBinIdStr);
    forceIncludeIds.add(overflowBinIdStr);
  } else if (event === 'truckFull') {
    if (!truckId) {
      throw createServiceError(400, 'truckId is required for truckFull event');
    }

    const targetTruckIdStr = String(truckId);
    const targetTruck = trucks.find((t) => String(t._id) === targetTruckIdStr);
    if (!targetTruck) {
      throw createServiceError(404, 'Truck not found');
    }

    await Truck.findByIdAndUpdate(truckId, { status: 'full' });
    targetTruck.status = 'full';

    const doneStops = doneStopsByTruckId.get(targetTruckIdStr) || [];
    const currentPos = { lat: targetTruck.lat, lng: targetTruck.lng };
    const nearestDump = findNearestDumpByRoad(currentPos, dumps);

    const dumpStop = {
      kind: 'dump',
      refId: nearestDump._id,
      lat: nearestDump.lat,
      lng: nearestDump.lng,
      loadKg: 0,
      done: false,
    };

    const fullStops = [...doneStops, dumpStop];
    const geoPoints = [
      currentPos,
      ...fullStops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ];
    const { geometry, distanceKm: osrmDist, usedFallback } =
      await getRouteGeometry(geoPoints);

    const distanceKm =
      !usedFallback && osrmDist !== null ? osrmDist : computePathFallbackKm(geoPoints);

    fullTruckRoute = {
      truckId: targetTruck._id,
      distanceKm: roundKm(distanceKm),
      geometry,
      stops: fullStops,
    };
  }

  // Step 3: Re-plan remaining fleet routes
  const remainingTrucks = trucks.filter(
    (t) => !(event === 'truckFull' && String(t._id) === String(truckId))
  );

  const pendingBins = bins.filter((b) => pendingBinIdSet.has(String(b._id)));
  let prioritizedBins = selectAndPrioritizeBins(pendingBins, { forceIncludeIds });

  if (overflowBinIdStr) {
    const idx = prioritizedBins.findIndex((b) => String(b._id) === overflowBinIdStr);
    if (idx > 0) {
      const [overflowBin] = prioritizedBins.splice(idx, 1);
      prioritizedBins = [overflowBin, ...prioritizedBins];
    }
  }

  let twoOptRoutes = [];
  let unservedBinIds = [];

  if (prioritizedBins.length > 0 && remainingTrucks.length > 0) {
    const { points, pointsIndex } = buildPointsAndIndex(
      remainingTrucks,
      prioritizedBins,
      dumps
    );
    const matrix = await getDistanceMatrix(points);

    const assigned = assignBinsToTrucks({
      prioritizedBins,
      trucks: remainingTrucks,
      dumps,
      pointsIndex,
      matrix,
      maxTripsPerTruck: 2,
    });

    unservedBinIds = assigned.unservedBinIds;
    twoOptRoutes = assigned.routes.map((route) =>
      optimizeRouteTrips(route, pointsIndex, matrix)
    );
  } else if (prioritizedBins.length > 0) {
    unservedBinIds = prioritizedBins.map((b) => String(b._id));
  }

  const plannedByTruckId = new Map(twoOptRoutes.map((r) => [String(r.truckId), r]));
  const finalRoutes = [];

  if (fullTruckRoute) {
    finalRoutes.push(fullTruckRoute);
  }

  for (const truck of remainingTrucks) {
    const tId = String(truck._id);
    const doneStops = doneStopsByTruckId.get(tId) || [];
    const planned = plannedByTruckId.get(tId);

    if (doneStops.length === 0 && !planned) {
      continue;
    }

    const newPendingStops = planned
      ? planned.stops.map((s) => ({
          kind: s.kind,
          refId: s.refId,
          lat: s.lat,
          lng: s.lng,
          loadKg: s.loadKg,
          done: false,
        }))
      : [];

    const combinedStops = [...doneStops, ...newPendingStops];
    const geoPoints = [
      { lat: truck.lat, lng: truck.lng },
      ...combinedStops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ];
    const { geometry, distanceKm: osrmDist, usedFallback } =
      await getRouteGeometry(geoPoints);

    const fallbackKm =
      doneStops.length === 0 && planned
        ? planned.distanceKm
        : computePathFallbackKm(geoPoints);
    const distanceKm = !usedFallback && osrmDist !== null ? osrmDist : fallbackKm;

    finalRoutes.push({
      truckId: truck._id,
      distanceKm: roundKm(distanceKm),
      geometry,
      stops: combinedStops,
    });
  }

  const totalKm = roundKm(finalRoutes.reduce((sum, r) => sum + r.distanceKm, 0));

  plan.routes = finalRoutes;
  plan.totalKm = totalKm;
  plan.unservedBinIds = unservedBinIds;

  await plan.save();
  return plan.toObject();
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
