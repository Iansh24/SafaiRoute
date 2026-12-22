// OWNER: Person 3

/**
 * Stub: Return savings comparison shape with null values until analytics is built.
 * Expected shape: { fixedKm, optimizedKm, litres, rupees, co2Kg }
 */
export async function getSavingsReport() {
  return {
    fixedKm: null,
    optimizedKm: null,
    litres: null,
    rupees: null,
    co2Kg: null,
  };
}

/**
 * Stub: Return weight audit list until analytics is built.
 * Expected shape: [{ truckId, expectedKg, actualKg, diffPct, flagged }]
 */
export async function getAuditReport() {
  return [];
}

