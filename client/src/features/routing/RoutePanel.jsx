// OWNER: Person 1
import { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  AlertTriangle,
  Route,
  MapPin,
  Warehouse,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getDumps } from '../../api/dumps';
import './RoutePanel.css';

function formatLoad(stop) {
  const load = Number(stop?.loadKg) || 0;
  if (stop?.kind === 'dump') {
    return `${load} kg (emptied)`;
  }
  return `${Math.round(load * 10) / 10} kg`;
}

export default function RoutePanel({ trucks = [], bins = [], dumps, plan, loading }) {
  const [fallbackDumps, setFallbackDumps] = useState([]);
  const [expandedOverrides, setExpandedOverrides] = useState({});

  const hasDumpStops = Boolean(
    plan?.routes?.some((r) => r.stops?.some((s) => s.kind === 'dump'))
  );

  // Dashboard does not currently pass `dumps` as a prop; fetch read-only if omitted.
  useEffect(() => {
    if (dumps !== undefined || !hasDumpStops || fallbackDumps.length > 0) return;

    let active = true;
    getDumps()
      .then((data) => {
        if (active && Array.isArray(data)) {
          setFallbackDumps(data);
        }
      })
      .catch(() => {
        // Keep graceful "Dump Yard" fallback if lookup fails
      });

    return () => {
      active = false;
    };
  }, [dumps, hasDumpStops, fallbackDumps.length]);

  const effectiveDumps = dumps !== undefined ? dumps : fallbackDumps;

  const binNamesById = useMemo(
    () => new Map((bins || []).map((b) => [String(b._id), b.name])),
    [bins]
  );

  const dumpNamesById = useMemo(
    () => new Map((effectiveDumps || []).map((d) => [String(d._id), d.name])),
    [effectiveDumps]
  );

  const routesByTruckId = useMemo(
    () => new Map((plan?.routes || []).map((route) => [String(route.truckId), route])),
    [plan]
  );

  const firstRoutedTruckId = useMemo(() => {
    const first = (trucks || []).find((t) => routesByTruckId.has(String(t._id)));
    return first ? String(first._id) : null;
  }, [trucks, routesByTruckId]);

  const hasPlanRoutes = Boolean(plan?.routes?.length > 0);
  const unservedIds = Array.isArray(plan?.unservedBinIds) ? plan.unservedBinIds : [];

  const toggleTruckExpanded = (truckId, currentlyExpanded) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [truckId]: !currentlyExpanded,
    }));
  };

  const resolveStopLabel = (stop) => {
    const idKey = stop?.refId !== undefined && stop?.refId !== null ? String(stop.refId) : '';
    if (stop?.kind === 'dump') {
      const name = idKey ? dumpNamesById.get(idKey) : '';
      return name ? `Dump: ${name}` : 'Dump Yard';
    }
    return (idKey && binNamesById.get(idKey)) || 'Bin';
  };

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Fleet &amp; Routes</h2>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {trucks.length} {trucks.length === 1 ? 'truck' : 'trucks'}
        </span>
      </div>

      {hasPlanRoutes ? (
        <div className="rp-plan-summary">
          <span className="rp-plan-km">
            <Route size={15} />
            <span>Total: {Number(plan.totalKm || 0).toFixed(1)} km</span>
          </span>
          <span
            className={`rp-plan-type ${
              plan.type === 'fixed' ? 'rp-plan-type-fixed' : ''
            }`}
          >
            {plan.type || 'optimized'}
          </span>
        </div>
      ) : null}

      {unservedIds.length > 0 ? (
        <div className="rp-unserved-box" role="alert">
          <div className="rp-unserved-head">
            <AlertTriangle size={15} />
            <span>
              {unservedIds.length} unserved {unservedIds.length === 1 ? 'bin' : 'bins'} (capacity limit)
            </span>
          </div>
          <div className="rp-unserved-list">
            {unservedIds.map((id, idx) => {
              const label = binNamesById.get(String(id)) || `Bin ${idx + 1}`;
              return (
                <span key={`${String(id)}-${idx}`} className="rp-unserved-chip">
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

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
            const truckId = String(truck._id);
            const pct = truck.capacityKg
              ? Math.min(100, Math.round(((Number(truck.loadKg) || 0) / truck.capacityKg) * 100))
              : 0;
            const route = routesByTruckId.get(truckId);
            const statusClass = `badge-${truck.status || 'idle'}`;
            const stops = route?.stops || [];
            const doneCount = stops.filter((s) => s.done).length;
            const defaultExpanded =
              truck.status === 'active' || truckId === firstRoutedTruckId;
            const isExpanded =
              expandedOverrides[truckId] !== undefined
                ? expandedOverrides[truckId]
                : defaultExpanded;

            return (
              <div key={truckId} className="truck-item">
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
                  <div className="rp-route-section">
                    <button
                      type="button"
                      className="rp-route-toggle"
                      onClick={() => toggleTruckExpanded(truckId, isExpanded)}
                      aria-expanded={isExpanded}
                    >
                      <div className="rp-pills">
                        <span className="rp-pill">
                          {Number(route.distanceKm || 0).toFixed(1)} km
                        </span>
                        <span className="rp-pill">
                          {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
                        </span>
                        <span className={`rp-pill ${doneCount > 0 ? 'rp-pill-done' : ''}`}>
                          {doneCount}/{stops.length} done
                        </span>
                      </div>
                      <span className="rp-chevron">
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </button>

                    {isExpanded && stops.length > 0 ? (
                      <ol className="rp-stop-list">
                        {stops.map((stop, idx) => {
                          const isDump = stop.kind === 'dump';
                          const isDone = Boolean(stop.done);
                          const label = resolveStopLabel(stop);

                          return (
                            <li
                              key={`${String(stop.refId)}-${idx}`}
                              className={`rp-stop-row ${isDump ? 'rp-stop-dump' : ''} ${
                                isDone ? 'rp-stop-done' : ''
                              }`}
                            >
                              <div className="rp-stop-left">
                                <span className="rp-stop-index">{idx + 1}</span>
                                <span className="rp-stop-icon">
                                  {isDone ? (
                                    <CheckCircle2 size={14} color="var(--color-primary)" />
                                  ) : isDump ? (
                                    <Warehouse size={14} />
                                  ) : (
                                    <MapPin size={14} color="var(--color-primary)" />
                                  )}
                                </span>
                                <span className="rp-stop-label" title={label}>
                                  {label}
                                </span>
                              </div>
                              <span className="rp-stop-load">{formatLoad(stop)}</span>
                            </li>
                          );
                        })}
                      </ol>
                    ) : null}
                  </div>
                ) : (
                  <div className="rp-no-route">No route planned yet</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
