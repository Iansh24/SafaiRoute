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
        <Truck size={14} color="#1d4ed8" />
        Truck
      </span>
      <span className="legend-item">
        <Warehouse size={14} color="#7c3aed" />
        Dump Yard
      </span>
    </div>
  );
}

