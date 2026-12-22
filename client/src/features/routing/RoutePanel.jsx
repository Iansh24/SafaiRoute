// OWNER: Person 1
import { Truck, AlertTriangle } from 'lucide-react';

export default function RoutePanel({ trucks = [], plan, loading }) {
  const routesByTruckId = new Map(
    (plan?.routes || []).map((route) => [String(route.truckId), route])
  );

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Fleet &amp; Routes</h2>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {trucks.length} {trucks.length === 1 ? 'truck' : 'trucks'}
        </span>
      </div>

      {loading ? (
        <div className="state-box">Loading fleet status...</div>
      ) : trucks.length === 0 ? (
        <div className="state-box">
          <Truck size={24} />
          <span>No trucks registered yet. Add trucks in Manage.</span>
        </div>
      ) : (
        <div className="truck-list">
          {trucks.map((truck) => {
            const pct = truck.capacityKg
              ? Math.min(100, Math.round((truck.loadKg / truck.capacityKg) * 100))
              : 0;
            const route = routesByTruckId.get(String(truck._id));
            const statusClass = `badge-${truck.status || 'idle'}`;

            return (
              <div key={truck._id} className="truck-item">
                <div className="truck-item-head">
                  <span className="truck-name">{truck.name}</span>
                  <span className={`badge ${statusClass}`}>{truck.status || 'idle'}</span>
                </div>

                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div className="truck-meta">
                  <span>
                    Load: {truck.loadKg ?? 0} / {truck.capacityKg} kg ({pct}%)
                  </span>
                  <span>{truck.kmPerLitre} km/L</span>
                </div>

                {route ? (
                  <div
                    style={{
                      marginTop: '8px',
                      paddingTop: '8px',
                      borderTop: '1px dashed var(--color-border)',
                      fontSize: '12px',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    Stops: {route.stops?.length || 0} &middot; Distance:{' '}
                    {Number(route.distanceKm || 0).toFixed(1)} km
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {plan?.unservedBinIds?.length > 0 ? (
        <div
          style={{
            marginTop: '12px',
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-warning-soft)',
            color: '#92400e',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertTriangle size={16} />
          <span>{plan.unservedBinIds.length} unserved bins in current plan</span>
        </div>
      ) : null}
    </div>
  );
}

