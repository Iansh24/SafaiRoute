// OWNER: Person 1
import { roadKm } from '../../utils/distance.js';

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

function createDistKm(pointsIndex, matrix) {
  return function distKm(a, b) {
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

function findNearestDump(point, dumps, distKm) {
  let bestDump = null;
  let bestDist = Infinity;

  for (const dump of dumps) {
    const d = distKm(point, dump);
    const dumpId = String(dump._id || '');
    const bestId = bestDump ? String(bestDump._id || '') : '';

    if (d < bestDist || (d === bestDist && dumpId < bestId)) {
      bestDist = d;
      bestDump = dump;
    }
  }

  return { dump: bestDump, distanceKm: bestDist };
}

function makeDumpStop(dump) {
  return {
    kind: 'dump',
    refId: dump._id,
    lat: dump.lat,
    lng: dump.lng,
    loadKg: 0,
    done: false,
  };
}

/**
 * Capacity-aware greedy CVRP assignment with automatic nearest dump-yard trips
 * and a per-truck maximum trip cap.
 */
export function assignBinsToTrucks({
  prioritizedBins = [],
  trucks = [],
  dumps = [],
  pointsIndex,
  matrix,
  maxTripsPerTruck = 2,
} = {}) {
  if (!Array.isArray(prioritizedBins) || prioritizedBins.length === 0) {
    return { routes: [], unservedBinIds: [] };
  }

  if (
    !Array.isArray(trucks) ||
    trucks.length === 0 ||
    !Array.isArray(dumps) ||
    dumps.length === 0
  ) {
    return {
      routes: [],
      unservedBinIds: prioritizedBins.map((b) => String(b._id)),
    };
  }

  const distKm = createDistKm(pointsIndex, matrix);
  const effectiveMaxTrips = Math.max(1, Math.floor(Number(maxTripsPerTruck) || 2));

  const truckStates = trucks.map((truck) => {
    const initialLoadKg = Math.max(0, Number(truck.loadKg) || 0);
    return {
      truckId: truck._id,
      truckIdStr: String(truck._id),
      capacityKg: Math.max(0, Number(truck.capacityKg) || 0),
      initialLoadKg,
      status: truck.status || 'idle',
      startPoint: { lat: truck.lat, lng: truck.lng },
      trips: [
        {
          stops: [],
          loadKg: initialLoadKg,
          dumpStop: null,
        },
      ],
    };
  });

  const unservedBinIds = [];

  for (const bin of prioritizedBins) {
    const binDemand = Math.max(0, Number(bin.demandKg) || 0);
    let bestChoice = null;

    for (const state of truckStates) {
      if (state.status === 'full') continue;
      if (binDemand > state.capacityKg) continue;

      const currentTrip = state.trips[state.trips.length - 1];
      const lastPoint =
        currentTrip.stops.length > 0
          ? currentTrip.stops[currentTrip.stops.length - 1]
          : state.startPoint;

      if (roundKg(currentTrip.loadKg + binDemand) <= state.capacityKg) {
        const extraKm = distKm(lastPoint, bin);
        if (
          !bestChoice ||
          extraKm < bestChoice.extraKm ||
          (extraKm === bestChoice.extraKm && state.truckIdStr < bestChoice.state.truckIdStr)
        ) {
          bestChoice = {
            state,
            openNewTrip: false,
            extraKm,
            closeDump: null,
          };
        }
      } else if (state.trips.length < effectiveMaxTrips) {
        const { dump, distanceKm: toDumpKm } = findNearestDump(lastPoint, dumps, distKm);
        if (!dump) continue;

        const dumpToBinKm = distKm(dump, bin);
        const extraKm = toDumpKm + dumpToBinKm;

        if (
          !bestChoice ||
          extraKm < bestChoice.extraKm ||
          (extraKm === bestChoice.extraKm && state.truckIdStr < bestChoice.state.truckIdStr)
        ) {
          bestChoice = {
            state,
            openNewTrip: true,
            extraKm,
            closeDump: dump,
          };
        }
      }
    }

    if (!bestChoice) {
      unservedBinIds.push(String(bin._id));
      continue;
    }

    const { state, openNewTrip, closeDump } = bestChoice;
    const binStop = {
      kind: 'bin',
      refId: bin._id,
      lat: bin.lat,
      lng: bin.lng,
      demandKg: binDemand,
      done: false,
    };

    if (openNewTrip) {
      const prevTrip = state.trips[state.trips.length - 1];
      prevTrip.dumpStop = makeDumpStop(closeDump);
      state.trips.push({
        stops: [binStop],
        loadKg: roundKg(binDemand),
        dumpStop: null,
      });
    } else {
      const currentTrip = state.trips[state.trips.length - 1];
      currentTrip.stops.push(binStop);
      currentTrip.loadKg = roundKg(currentTrip.loadKg + binDemand);
    }
  }

  const routes = [];

  for (const state of truckStates) {
    const hasAssignedBins = state.trips.some((t) => t.stops.length > 0);
    if (!hasAssignedBins) continue;

    // Close the final trip with the nearest dump yard from its last bin
    const lastTrip = state.trips[state.trips.length - 1];
    if (lastTrip.stops.length > 0 && !lastTrip.dumpStop) {
      const lastBin = lastTrip.stops[lastTrip.stops.length - 1];
      const { dump } = findNearestDump(lastBin, dumps, distKm);
      if (dump) {
        lastTrip.dumpStop = makeDumpStop(dump);
      }
    }

    const stops = [];
    let runningLoad = state.initialLoadKg;

    for (const trip of state.trips) {
      for (const binStop of trip.stops) {
        runningLoad = roundKg(runningLoad + binStop.demandKg);
        stops.push({
          kind: 'bin',
          refId: binStop.refId,
          lat: binStop.lat,
          lng: binStop.lng,
          loadKg: runningLoad,
          done: false,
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
          done: false,
        });
      }
    }

    let distanceKm = 0;
    let prevPoint = state.startPoint;
    for (const stop of stops) {
      distanceKm += distKm(prevPoint, stop);
      prevPoint = stop;
    }

    routes.push({
      truckId: state.truckId,
      startPoint: state.startPoint,
      distanceKm: roundKm(distanceKm),
      trips: state.trips,
      stops,
    });
  }

  return { routes, unservedBinIds };
}
