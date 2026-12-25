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
  return firstBin ? String(firstBin._id) : null;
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
  return firstTruck ? String(firstTruck._id) : null;
}

export default function Controls({
  plan,
  onPlanChange,
  onRefresh,
  paused,
  onPauseChange,
}) {
  const [busyAction, setBusyAction] = useState(null);
  const [localPaused, setLocalPaused] = useState(false);
  const [error, setError] = useState('');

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

  const handleOptimize = async () => {
    if (isBusy) return;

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

  const handleTriggerOverflow = async () => {
    if (isBusy) return;

    if (!plan?._id) {
      setError('Run Optimize first to create an active route plan before triggering overflow.');
      return;
    }

    setBusyAction('overflow');
    setError('');

    try {
      const bins = await getBins();
      const binId = pickOverflowBinId(plan, bins);
      if (!binId) {
        throw new Error('No bins available to trigger an overflow event');
      }

      const updatedPlan = await reoptimizeRoutes({
        planId: plan._id,
        event: 'overflow',
        binId,
      });

      if (!updatedPlan || typeof updatedPlan !== 'object') {
        throw new Error('Server returned an invalid re-optimized route plan');
      }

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

  const handleTruckFull = async () => {
    if (isBusy) return;

    if (!plan?._id) {
      setError('Run Optimize first to create an active route plan before marking a truck full.');
      return;
    }

    setBusyAction('truckFull');
    setError('');

    try {
      const trucks = await getTrucks();
      const truckId = pickTruckFullId(plan, trucks);
      if (!truckId) {
        throw new Error('No trucks available to trigger a truck-full event');
      }

      const updatedPlan = await reoptimizeRoutes({
        planId: plan._id,
        event: 'truckFull',
        truckId,
      });

      if (!updatedPlan || typeof updatedPlan !== 'object') {
        throw new Error('Server returned an invalid re-optimized route plan');
      }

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
    setPausedState(!isPaused);
  };

  const handleReset = async () => {
    if (isBusy) return;

    setBusyAction('reset');
    setError('');

    try {
      await resetSimulation();
      setPausedState(false);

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
          onClick={handleTriggerOverflow}
          disabled={isBusy}
          aria-busy={busyAction === 'overflow'}
        >
          {busyAction === 'overflow' ? <Loader2 size={16} /> : <Flame size={16} />}
          <span>{busyAction === 'overflow' ? 'Re-optimizing...' : 'Trigger Overflow'}</span>
        </button>

        <button
          type="button"
          className="btn"
          onClick={handleTruckFull}
          disabled={isBusy}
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

