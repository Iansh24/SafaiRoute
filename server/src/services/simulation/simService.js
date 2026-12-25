// OWNER: Person 2
import mongoose from 'mongoose';
import Bin from '../../models/Bin.js';
import Truck from '../../models/Truck.js';
import RoutePlan from '../../models/RoutePlan.js';
import { haversineKm } from '../../utils/distance.js';

function roundKg(value) {
  return Math.round(value * 10) / 10;
}

function isValidLatLngPair(point) {
  return (
    Array.isArray(point) &&
    point.length >= 2 &&
    Number.isFinite(point[0]) &&
    Number.isFinite(point[1])
  );
}

function hasValidCoords(obj) {
  return Boolean(obj) && Number.isFinite(obj.lat) && Number.isFinite(obj.lng);
}

function getValidGeometry(geometry) {
  if (!Array.isArray(geometry)) return [];
  return geometry.filter(isValidLatLngPair).map(([lat, lng]) => [lat, lng]);
}

function findClosestGeometryIndex(geometry, target, startIndex = 0) {
  if (geometry.length === 0 || !hasValidCoords(target)) return -1;

  const from = Math.max(0, Math.min(startIndex, geometry.length - 1));
  let bestIdx = from;
  let bestDist = Infinity;

  for (let i = from; i < geometry.length; i += 1) {
    const [lat, lng] = geometry[i];
    const dist = haversineKm({ lat, lng }, { lat: target.lat, lng: target.lng });
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function resolveNextPosition(geometry, truck, stop) {
  if (geometry.length > 0 && hasValidCoords(stop)) {
    const currentIdx = hasValidCoords(truck)
      ? Math.max(0, findClosestGeometryIndex(geometry, truck, 0))
      : 0;
    const stopIdx = findClosestGeometryIndex(geometry, stop, currentIdx);
    if (stopIdx !== -1) {
      const [lat, lng] = geometry[stopIdx];
      return { lat, lng };
    }
  }

  if (hasValidCoords(stop)) {
    return { lat: stop.lat, lng: stop.lng };
  }

  return null;
}

function computeBinDemandKg(bin) {
  if (!bin) return 0;
  const capacityKg = Math.max(0, Number(bin.capacityKg) || 0);
  const fillPct = Math.max(0, Math.min(100, Number(bin.fillPct) || 0));
  return roundKg((capacityKg * fillPct) / 100);
}

/**
 * Advance simulation by one stop per truck along its assigned route geometry.
 * Follows the locked API contract: POST /api/sim/tick { planId } -> { trucks, plan }.
 */
export async function tickSimulation({ planId } = {}) {
  const trucks = await Truck.find().sort({ name: 1 });

  if (!planId || !mongoose.isValidObjectId(planId)) {
    return {
      trucks: trucks.map((t) => t.toObject()),
      plan: null,
    };
  }

  const plan = await RoutePlan.findById(planId);
  if (!plan || !Array.isArray(plan.routes) || plan.routes.length === 0) {
    return {
      trucks: trucks.map((t) => t.toObject()),
      plan: plan ? plan.toObject() : null,
    };
  }

  const trucksById = new Map(trucks.map((t) => [String(t._id), t]));
  let planModified = false;

  for (const route of plan.routes) {
    if (!route || !route.truckId || !Array.isArray(route.stops)) {
      continue;
    }

    const truck = trucksById.get(String(route.truckId));
    if (!truck) {
      continue;
    }

    const nextStopIdx = route.stops.findIndex((s) => s && !s.done);
    if (nextStopIdx === -1) {
      if (truck.status === 'active') {
        truck.status = 'idle';
        await truck.save();
      }
      continue;
    }

    const nextStop = route.stops[nextStopIdx];
    const hasMoreStopsAfter = route.stops.slice(nextStopIdx + 1).some((s) => s && !s.done);
    const geometry = getValidGeometry(route.geometry);
    const nextPos = resolveNextPosition(geometry, truck, nextStop);

    if (nextStop.kind === 'dump') {
      if (nextPos) {
        truck.lat = nextPos.lat;
        truck.lng = nextPos.lng;
      }

      truck.loadKg = 0;
      truck.status = hasMoreStopsAfter ? 'active' : 'idle';
      nextStop.done = true;
      planModified = true;

      await truck.save();
      continue;
    }

    if (nextStop.kind === 'bin') {
      const capacityKg = Math.max(0, Number(truck.capacityKg) || 0);
      const currentLoadKg = Math.max(0, Number(truck.loadKg) || 0);
      const availableKg = Math.max(0, capacityKg - currentLoadKg);

      const bin =
        nextStop.refId && mongoose.isValidObjectId(nextStop.refId)
          ? await Bin.findById(nextStop.refId)
          : null;

      if (!bin) {
        // Invalid or deleted bin reference: advance safely without inventing load.
        if (nextPos) {
          truck.lat = nextPos.lat;
          truck.lng = nextPos.lng;
        }
        nextStop.done = true;
        truck.status = hasMoreStopsAfter ? 'active' : 'idle';
        planModified = true;
        await truck.save();
        continue;
      }

      const demandKg = computeBinDemandKg(bin);

      // Never allow a truck to collect more than its available capacity.
      if (capacityKg > 0 && demandKg > availableKg) {
        truck.status = 'full';
        await truck.save();
        continue;
      }

      if (nextPos) {
        truck.lat = nextPos.lat;
        truck.lng = nextPos.lng;
      }

      const nextLoadKg = Math.min(capacityKg, roundKg(currentLoadKg + demandKg));
      truck.loadKg = nextLoadKg;
      truck.status =
        capacityKg > 0 && nextLoadKg >= capacityKg
          ? 'full'
          : hasMoreStopsAfter
            ? 'active'
            : 'idle';

      bin.fillPct = 0;
      bin.lastCollectedAt = new Date();
      nextStop.done = true;
      planModified = true;

      await Promise.all([bin.save(), truck.save()]);
    }
  }

  if (planModified) {
    plan.markModified('routes');
    await plan.save();
  }

  return {
    trucks: trucks.map((t) => t.toObject()),
    plan: plan.toObject(),
  };
}

/**
 * Reset simulation state (truck loads/status and route stop completion flags).
 * Follows the locked API contract: POST /api/sim/reset -> { ok: true }.
 */
export async function resetSimulation() {
  await Promise.all([
    Truck.updateMany({}, { $set: { loadKg: 0, status: 'idle' } }),
    RoutePlan.updateMany({}, { $set: { 'routes.$[].stops.$[].done': false } }),
  ]);

  return { ok: true };
}

