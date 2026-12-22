// OWNER: Person 2
import { Clock } from 'lucide-react';

export default function EventLog({ events = [] }) {
  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Shift Event Log</h2>
      </div>
      {events.length === 0 ? (
        <div className="state-box" style={{ padding: '20px 12px' }}>
          <Clock size={22} />
          <span>No shift events yet. Simulation events will appear here.</span>
        </div>
      ) : (
        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
          {events.map((ev, idx) => (
            <li key={ev.id || idx} style={{ marginBottom: '6px' }}>
              <strong>{ev.time}</strong> — {ev.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

