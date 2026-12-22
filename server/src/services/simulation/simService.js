// OWNER: Person 2
import Truck from '../../models/Truck.js';
import RoutePlan from '../../models/RoutePlan.js';

/**
 * Stub: Advance simulation by one stop/tick.
 */
export async function tickSimulation({ planId }) {
  const trucks = await Truck.find().sort({ name: 1 }).lean();
  const plan = planId ? await RoutePlan.findById(planId).lean() : null;
  return {
    trucks,
    plan: plan || null,
  };
}

/**
 * Stub: Reset simulation state.
 */
export async function resetSimulation() {
  return { ok: true };
}

