// OWNER: Person 2
import { Truck, Warehouse } from 'lucide-react';

export default function Legend() {
  return (
    <div className="map-legend">
      <span className="legend-item">
        <span className="legend-dot" style={{ background: '#16a34a' }} />
        Bin &lt; 50%
      </span>
      <span className="legend-item">
        <span className="legend-dot" style={{ background: '#eab308' }} />
        Bin 50–79%
      </span>
      <span className="legend-item">
        <span className="legend-dot" style={{ background: '#dc2626' }} />
        Bin 80%+
      </span>
      <span className="legend-item">
        <span
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            background: '#1d4ed8',
            color: '#ffffff',
            border: '1.5px solid #ffffff',
            boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.2)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Truck size={11} />
        </span>
        Truck
      </span>
      <span className="legend-item">
        <span
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '5px',
            background: '#7c3aed',
            color: '#ffffff',
            border: '1.5px solid #ffffff',
            boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.2)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Warehouse size={11} />
        </span>
        Dump Yard
      </span>
      <span className="legend-item">
        <span
          style={{
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            background: '#64748b',
            color: '#ffffff',
            border: '1.5px solid #ffffff',
            boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.2)',
            fontSize: '9px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
          }}
        >
          &#10003;
        </span>
        Stop Done
      </span>
      <span className="legend-item">
        <span
          style={{
            width: '18px',
            height: '3px',
            borderRadius: '2px',
            background: '#15803d',
            display: 'inline-block',
          }}
        />
        Truck Route
      </span>
      <span className="legend-item" style={{ marginLeft: 'auto', color: 'var(--color-text-muted)' }}>
        Fill &amp; route metrics: estimated (simulation)
      </span>
    </div>
  );
}

