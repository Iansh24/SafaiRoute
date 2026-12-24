// OWNER: Person 1

export const SELECTION_RULES = {
  minFillPctByType: {
    hospital: 40,
    market: 60,
    commercial: 60,
    residential: 60,
  },
  typePriorityRank: {
    hospital: 1,
    market: 2,
    commercial: 3,
    residential: 4,
  },
  defaultMinFillPct: 60,
  defaultPriorityRank: 5,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getClampedFillPct(bin) {
  const numeric = Number(bin?.fillPct);
  if (!Number.isFinite(numeric)) return 0;
  return clamp(numeric, 0, 100);
}

function capitalize(str) {
  if (!str) return 'Bin';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Compute waste demand in kg for a bin: capacityKg * (clamped fillPct / 100), rounded to 2 decimals.
 */
export function getBinDemandKg(bin) {
  const capacityKg = Math.max(0, Number(bin?.capacityKg) || 0);
  const fillPct = getClampedFillPct(bin);
  return Math.round(capacityKg * (fillPct / 100) * 100) / 100;
}

/**
 * Return explainability and priority metadata for a bin.
 */
export function getPriorityMeta(bin, options = {}) {
  const type = String(bin?.type || '').toLowerCase();
  const threshold =
    SELECTION_RULES.minFillPctByType[type] ?? SELECTION_RULES.defaultMinFillPct;
  const priorityRank =
    SELECTION_RULES.typePriorityRank[type] ?? SELECTION_RULES.defaultPriorityRank;
  const fillPct = getClampedFillPct(bin);
  const demandKg = getBinDemandKg(bin);
  const isForced = Boolean(options?.isForced);

  let priorityReason;
  if (isForced && fillPct < threshold) {
    priorityReason = 'Forced overflow priority';
  } else if (fillPct < threshold) {
    priorityReason = `Below threshold (${fillPct}% < ${threshold}%)`;
  } else if (type === 'hospital') {
    priorityReason = `Hospital priority (${fillPct}% >= ${threshold}%)`;
  } else {
    priorityReason = `${capitalize(type)} high fill (${fillPct}% >= ${threshold}%)`;
  }

  return {
    priorityRank,
    threshold,
    fillPct,
    demandKg,
    priorityReason,
  };
}

/**
 * Filter bins eligible for collection and sort them deterministically by priority.
 */
export function selectAndPrioritizeBins(bins, options = {}) {
  if (!Array.isArray(bins) || bins.length === 0) {
    return [];
  }

  const forcedIds = new Set(
    Array.from(options?.forceIncludeIds || [], (id) => String(id))
  );

  const selected = [];

  for (const bin of bins) {
    if (!bin) continue;
    const raw = typeof bin.toObject === 'function' ? bin.toObject() : { ...bin };
    const idStr = raw._id !== undefined && raw._id !== null ? String(raw._id) : '';
    const isForced = Boolean(idStr && forcedIds.has(idStr));
    const meta = getPriorityMeta(raw, { isForced });

    if (meta.fillPct < meta.threshold && !isForced) {
      continue;
    }

    selected.push({
      ...raw,
      demandKg: meta.demandKg,
      priorityRank: meta.priorityRank,
      priorityReason: meta.priorityReason,
      _sortFillPct: meta.fillPct,
      _sortId: idStr,
    });
  }

  selected.sort((a, b) => {
    if (a.priorityRank !== b.priorityRank) {
      return a.priorityRank - b.priorityRank;
    }
    if (a._sortFillPct !== b._sortFillPct) {
      return b._sortFillPct - a._sortFillPct;
    }
    if (a.demandKg !== b.demandKg) {
      return b.demandKg - a.demandKg;
    }
    if (a._sortId < b._sortId) return -1;
    if (a._sortId > b._sortId) return 1;
    return 0;
  });

  return selected.map(({ _sortFillPct, _sortId, ...cleanBin }) => cleanBin);
}
