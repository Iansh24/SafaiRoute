// OWNER: Person 1
import RoutePlan from '../../models/RoutePlan.js';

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

/**
 * Stub: Compute optimized CVRP routes across fleet.
 */
export async function optimizeRoutes() {
  return createEmptyPlan('optimized');
}

/**
 * Stub: Re-optimize remaining routes after overflow or truckFull event.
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

