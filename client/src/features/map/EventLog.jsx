// OWNER: Person 2
import { Clock } from 'lucide-react';

function formatEventTime(ev) {
  if (ev?.time) return String(ev.time);
  const raw = ev?.timestamp || ev?.createdAt;
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return String(raw);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function getEventBadgeClass(type) {
  const normalized = String(type || '').toLowerCase();
  if (normalized === 'overflow' || normalized === 'truckfull' || normalized === 'full') {
    return 'badge badge-full';
  }
  if (normalized === 'optimize' || normalized === 'reoptimize' || normalized === 'tick') {
    return 'badge badge-active';
  }
  return 'badge badge-idle';
}

export default function EventLog({ events = [] }) {
  const safeEvents = Array.isArray(events) ? events.filter(Boolean) : [];

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Shift Event Log</h2>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {safeEvents.length} {safeEvents.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {safeEvents.length === 0 ? (
        <div className="state-box" style={{ padding: '20px 12px' }}>
          <Clock size={22} />
          <span>No shift events yet. Simulation events will appear here.</span>
        </div>
      ) : (
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxHeight: '260px',
            overflowY: 'auto',
            fontSize: '13px',
            color: 'var(--color-text-secondary)',
          }}
        >
          {safeEvents.map((ev, idx) => {
            const eventTime = formatEventTime(ev);
            const eventType = ev.type || ev.event || '';
            const affectedTruck = ev.truckName || (ev.truckId ? `Truck ${ev.truckId}` : '');
            const affectedBin = ev.binName || (ev.binId ? `Bin ${ev.binId}` : '');

            return (
              <li
                key={ev.id || ev._id || idx}
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '8px 10px',
                  background: 'var(--color-surface-muted)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    marginBottom: ev.message || affectedTruck || affectedBin ? '4px' : 0,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    {eventType ? (
                      <span className={getEventBadgeClass(eventType)}>{eventType}</span>
                    ) : null}
                    {eventTime ? (
                      <strong style={{ fontSize: '12px', color: 'var(--color-text)' }}>
                        {eventTime}
                      </strong>
                    ) : null}
                  </div>
                </div>

                {ev.message ? (
                  <div style={{ color: 'var(--color-text)', marginBottom: affectedTruck || affectedBin ? '2px' : 0 }}>
                    {ev.message}
                  </div>
                ) : null}

                {affectedTruck || affectedBin ? (
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {affectedTruck ? <span>Truck: {affectedTruck}</span> : null}
                    {affectedTruck && affectedBin ? <span> &middot; </span> : null}
                    {affectedBin ? <span>Bin: {affectedBin}</span> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

