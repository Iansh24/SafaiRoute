// OWNER: Person 3
import { ClipboardCheck } from 'lucide-react';

export default function AuditTable({ rows = [], loading }) {
  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">Weighbridge Weight Audit</h2>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          Flags variance &gt; 15% for review
        </span>
      </div>

      {loading ? (
        <div className="state-box">Loading audit records...</div>
      ) : rows.length === 0 ? (
        <div className="state-box">
          <ClipboardCheck size={28} />
          <strong>No audit records yet</strong>
          <span>Weighbridge variance flags will appear here once trips are completed.</span>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Truck ID</th>
                <th>Expected (kg)</th>
                <th>Actual (kg)</th>
                <th>Difference (%)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.truckId || idx}>
                  <td>{row.truckId}</td>
                  <td>{row.expectedKg ?? '-'}</td>
                  <td>{row.actualKg ?? '-'}</td>
                  <td>{row.diffPct !== undefined && row.diffPct !== null ? `${row.diffPct}%` : '-'}</td>
                  <td>
                    <span className={`badge ${row.flagged ? 'badge-full' : 'badge-active'}`}>
                      {row.flagged ? 'Check this' : 'Normal'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

