// OWNER: Person 2
import { useState } from 'react';
import {
  Route,
  Flame,
  AlertOctagon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { predictBins } from '../../api/predict';
import { optimizeRoutes, reoptimizeRoutes } from '../../api/routes';
import { resetSimulation } from '../../api/sim';
import { getBins } from '../../api/bins';
import { getTrucks } from '../../api/trucks';

function pickOverflowBinId(plan, bins) {
  const routes = Array.isArray(plan?.routes) ? plan.routes : [];
  for (const route of routes) {
    const stops = Array.isArray(route?.stops) ? route.stops : [];
    const pendingBinStop = stops.find((s) => s?.kind === 'bin' && !s.done && s.refId != null);
    if (pendingBinStop) {
      return String(pendingBinStop.refId);
    }
  }

  const firstBin = Array.isArray(bins) ? bins.find((b) => b?._id != null) : null;
  return firstBin ? String(firstBin._id) : '';
}

function pickTruckFullId(plan, trucks) {
  const truckList = Array.isArray(trucks) ? trucks : [];
  const trucksById = new Map(
    truckList.filter((t) => t?._id != null).map((t) => [String(t._id), t])
  );
  const routes = Array.isArray(plan?.routes) ? plan.routes : [];

  for (const route of routes) {
    const stops = Array.isArray(route?.stops) ? route.stops : [];
    const hasPending = stops.some((s) => s && !s.done);
    const id = route?.truckId != null ? String(route.truckId) : null;
    if (!id || !hasPending) continue;
    const truck = trucksById.get(id);
    if (!truck || truck.status !== 'full') {
      return id;
    }
  }

  const firstRouteTruck = routes.find((r) => r?.truckId != null);
  if (firstRouteTruck) {
    return String(firstRouteTruck.truckId);
  }

  const firstNonFull = truckList.find((t) => t?._id != null && t.status !== 'full');
  if (firstNonFull) {
    return String(firstNonFull._id);
  }

  const firstTruck = truckList.find((t) => t?._id != null);
  return firstTruck ? String(firstTruck._id) : '';
}

function buildEvent(type, message, extra = {}) {
  return {
    id: `${type}-${Date.now()}`,
    type,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    message,
    ...extra,
  };
}

export default function Controls({
  plan,
  onPlanChange,
  onRefresh,
  paused,
  onPauseChange,
  onEvent,
}) {
  const [busyAction, setBusyAction] = useState(null);
  const [localPaused, setLocalPaused] = useState(false);
  const [error, setError] = useState('');

  // Inline event-injector picker state ('overflow' | 'truckFull' | null)
  const [pickerMode, setPickerMode] = useState(null);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [binOptions, setBinOptions] = useState([]);
  const [truckOptions, setTruckOptions] = useState([]);
  const [selectedBinId, setSelectedBinId] = useState('');
  const [selectedTruckId, setSelectedTruckId] = useState('');

  const isBusy = busyAction !== null;
  const isPaused = typeof paused === 'boolean' ? paused : localPaused;

  const setPausedState = (nextPaused) => {
    if (typeof onPauseChange === 'function') {
      onPauseChange(nextPaused);
    }
    if (typeof paused !== 'boolean') {
      setLocalPaused(nextPaused);
    }
  };

  const emitEvent = (type, message, extra) => {
    if (typeof onEvent === 'function') {
      onEvent(buildEvent(type, message, extra));
    }
  };

  const closePicker = () => {
    setPickerMode(null);
    setPickerLoading(false);
  };

  const handleOptimize = async () => {
    if (isBusy) return;

    closePicker();
    setBusyAction('optimize');
    setError('');

    let step = 'prediction';
    try {
      await predictBins();

      step = 'optimization';
      const optimizedPlan = await optimizeRoutes();

      if (!optimizedPlan || typeof optimizedPlan !== 'object') {
        throw new Error('Server returned an invalid route plan');
      }

      if (typeof onPlanChange === 'function') {
        onPlanChange(optimizedPlan);
      }

      emitEvent(
        'optimize',
        `Routes optimized (${Number(optimizedPlan.totalKm || 0).toFixed(1)} km est.)`
      );

      if (typeof onRefresh === 'function') {
        await onRefresh();
      }
    } catch (err) {
      const label =
        step === 'prediction' ? 'Fill prediction failed' : 'Route optimization failed';
      setError(`${label}: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const openOverflowPicker = async () => {
    if (isBusy) return;

    if (!plan?._id) {
      setError('Run Optimize first to create an active route plan before triggering overflow.');
      return;
    }

    if (pickerMode === 'overflow') {
      closePicker();
      return;
    }

    setError('');
    setPickerMode('overflow');
    setPickerLoading(true);

    try {
      const bins = await getBins();
      const safeBins = Array.isArray(bins) ? bins.filter((b) => b?._id != null) : [];
      if (safeBins.length === 0) {
        closePicker();
        setError('No bins available to trigger an overflow event.');
        return;
      }
      setBinOptions(safeBins);
      setSelectedBinId(pickOverflowBinId(plan, safeBins));
    } catch (err) {
      closePicker();
      setError(`Failed to load bins: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setPickerLoading(false);
    }
  };

  const openTruckFullPicker = async () => {
    if (isBusy) return;

    if (!plan?._id) {
      setError('Run Optimize first to create an active route plan before marking a truck full.');
      return;
    }

    if (pickerMode === 'truckFull') {
      closePicker();
      return;
    }

    setError('');
    setPickerMode('truckFull');
    setPickerLoading(true);

    try {
      const trucks = await getTrucks();
      const safeTrucks = Array.isArray(trucks) ? trucks.filter((t) => t?._id != null) : [];
      if (safeTrucks.length === 0) {
        closePicker();
        setError('No trucks available to trigger a truck-full event.');
        return;
      }
      setTruckOptions(safeTrucks);
      setSelectedTruckId(pickTruckFullId(plan, safeTrucks));
    } catch (err) {
      closePicker();
      setError(`Failed to load trucks: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setPickerLoading(false);
    }
  };

  const handleConfirmOverflow = async () => {
    if (isBusy || !plan?._id || !selectedBinId) return;

    setBusyAction('overflow');
    setError('');

    try {
      const updatedPlan = await reoptimizeRoutes({
        planId: plan._id,
        event: 'overflow',
        binId: selectedBinId,
      });

      if (!updatedPlan || typeof updatedPlan !== 'object') {
        throw new Error('Server returned an invalid re-optimized route plan');
      }

      const binObj = binOptions.find((b) => String(b._id) === String(selectedBinId));
      emitEvent(
        'overflow',
        `Overflow triggered at ${binObj?.name || selectedBinId}. Routes re-planned.`,
        { binId: selectedBinId, binName: binObj?.name }
      );

      closePicker();

      if (typeof onPlanChange === 'function') {
        onPlanChange(updatedPlan);
      }

      if (typeof onRefresh === 'function') {
        await onRefresh();
      }
    } catch (err) {
      setError(`Trigger overflow failed: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmTruckFull = async () => {
    if (isBusy || !plan?._id || !selectedTruckId) return;

    setBusyAction('truckFull');
    setError('');

    try {
      const updatedPlan = await reoptimizeRoutes({
        planId: plan._id,
        event: 'truckFull',
        truckId: selectedTruckId,
      });

      if (!updatedPlan || typeof updatedPlan !== 'object') {
        throw new Error('Server returned an invalid re-optimized route plan');
      }

      const truckObj = truckOptions.find((t) => String(t._id) === String(selectedTruckId));
      emitEvent(
        'truckFull',
        `${truckObj?.name || selectedTruckId} marked full. Rerouted to nearest dump yard.`,
        { truckId: selectedTruckId, truckName: truckObj?.name }
      );

      closePicker();

      if (typeof onPlanChange === 'function') {
        onPlanChange(updatedPlan);
      }

      if (typeof onRefresh === 'function') {
        await onRefresh();
      }
    } catch (err) {
      setError(`Truck full event failed: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePause = () => {
    if (isBusy) return;
    const nextPaused = !isPaused;
    setPausedState(nextPaused);
    emitEvent('simulation', nextPaused ? 'Simulation paused.' : 'Simulation resumed.');
  };

  const handleReset = async () => {
    if (isBusy) return;

    closePicker();
    setBusyAction('reset');
    setError('');

    try {
      await resetSimulation();
      setPausedState(false);
      emitEvent('simulation', 'Simulation reset.');

      if (typeof onRefresh === 'function') {
        await onRefresh();
      }
    } catch (err) {
      setError(`Simulation reset failed: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div className="btn-group">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleOptimize}
          disabled={isBusy}
          aria-busy={busyAction === 'optimize'}
        >
          {busyAction === 'optimize' ? <Loader2 size={16} /> : <Route size={16} />}
          <span>{busyAction === 'optimize' ? 'Optimizing...' : 'Optimize'}</span>
        </button>

        <button
          type="button"
          className="btn"
          onClick={openOverflowPicker}
          disabled={isBusy}
          aria-expanded={pickerMode === 'overflow'}
          aria-busy={busyAction === 'overflow'}
        >
          {busyAction === 'overflow' ? <Loader2 size={16} /> : <Flame size={16} />}
          <span>{busyAction === 'overflow' ? 'Re-optimizing...' : 'Trigger Overflow'}</span>
        </button>

        <button
          type="button"
          className="btn"
          onClick={openTruckFullPicker}
          disabled={isBusy}
          aria-expanded={pickerMode === 'truckFull'}
          aria-busy={busyAction === 'truckFull'}
        >
          {busyAction === 'truckFull' ? <Loader2 size={16} /> : <AlertOctagon size={16} />}
          <span>{busyAction === 'truckFull' ? 'Re-optimizing...' : 'Truck Full'}</span>
        </button>

        <button
          type="button"
          className="btn"
          onClick={handleTogglePause}
          disabled={isBusy}
          aria-pressed={isPaused}
        >
          {isPaused ? <Play size={16} /> : <Pause size={16} />}
          <span>{isPaused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          className="btn"
          onClick={handleReset}
          disabled={isBusy}
          aria-busy={busyAction === 'reset'}
        >
          {busyAction === 'reset' ? <Loader2 size={16} /> : <RotateCcw size={16} />}
          <span>{busyAction === 'reset' ? 'Resetting...' : 'Reset'}</span>
        </button>
      </div>

      {pickerMode ? (
        <div
          className="card"
          style={{
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {pickerLoading ? (
            <span style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
              Loading {pickerMode === 'overflow' ? 'bins' : 'trucks'}...
            </span>
          ) : pickerMode === 'overflow' ? (
            <>
              <label
                htmlFor="overflow-bin-select"
                style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)' }}
              >
                Select overflowing bin:
              </label>
              <select
                id="overflow-bin-select"
                value={selectedBinId}
                onChange={(e) => setSelectedBinId(e.target.value)}
                disabled={isBusy}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border-strong)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  minWidth: '220px',
                }}
              >
                {binOptions.map((bin) => (
                  <option key={String(bin._id)} value={String(bin._id)}>
                    {bin.name} ({bin.area} — {bin.fillPct ?? 0}%)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleConfirmOverflow}
                disabled={isBusy || !selectedBinId}
              >
                {busyAction === 'overflow' ? 'Re-optimizing...' : 'Confirm Overflow'}
              </button>
            </>
          ) : (
            <>
              <label
                htmlFor="truck-full-select"
                style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)' }}
              >
                Select full truck:
              </label>
              <select
                id="truck-full-select"
                value={selectedTruckId}
                onChange={(e) => setSelectedTruckId(e.target.value)}
                disabled={isBusy}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border-strong)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  minWidth: '220px',
                }}
              >
                {truckOptions.map((truck) => (
                  <option key={String(truck._id)} value={String(truck._id)}>
                    {truck.name} ({truck.status || 'idle'} — {truck.loadKg ?? 0}/{truck.capacityKg ?? '?'} kg)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleConfirmTruckFull}
                disabled={isBusy || !selectedTruckId}
              >
                {busyAction === 'truckFull' ? 'Re-optimizing...' : 'Confirm Truck Full'}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={closePicker}
            disabled={isBusy}
            aria-label="Cancel event"
            style={{ marginLeft: 'auto' }}
          >
            <X size={14} />
            <span>Cancel</span>
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}

