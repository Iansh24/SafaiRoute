// OWNER: Person 2
import { useState } from 'react';
import { Route, Flame, AlertOctagon, Loader2 } from 'lucide-react';
import { predictBins } from '../../api/predict';
import { optimizeRoutes } from '../../api/routes';

export default function Controls({ plan: _plan, onPlanChange, onRefresh }) {
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState('');

  const handleOptimize = async () => {
    if (optimizing) return;

    setOptimizing(true);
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
      const label = step === 'prediction' ? 'Fill prediction failed' : 'Route optimization failed';
      setError(`${label}: ${err?.message || 'Unexpected error occurred'}`);
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div className="btn-group">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleOptimize}
          disabled={optimizing}
          aria-busy={optimizing}
        >
          {optimizing ? <Loader2 size={16} /> : <Route size={16} />}
          <span>{optimizing ? 'Optimizing...' : 'Optimize'}</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled
          title="Coming soon"
        >
          <Flame size={16} />
          <span>Trigger Overflow</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled
          title="Coming soon"
        >
          <AlertOctagon size={16} />
          <span>Truck Full</span>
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

