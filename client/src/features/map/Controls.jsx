// OWNER: Person 2
import { Route, Flame, AlertOctagon } from 'lucide-react';

export default function Controls({ plan: _plan, onPlanChange: _onPlanChange, onRefresh: _onRefresh }) {
  return (
    <div className="btn-group">
      <button
        type="button"
        className="btn btn-primary"
        disabled
        title="Coming soon"
      >
        <Route size={16} />
        <span>Optimize</span>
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
  );
}

