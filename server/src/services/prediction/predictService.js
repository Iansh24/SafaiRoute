// OWNER: Person 3
import Bin from '../../models/Bin.js';

/**
 * Stub: Rule-based fill percentage estimation.
 * Returns current Bin[] until P3 implements weather/festival/day prediction logic.
 */
export async function predictBinFills() {
  const bins = await Bin.find().sort({ area: 1, name: 1 }).lean();
  return bins;
}

