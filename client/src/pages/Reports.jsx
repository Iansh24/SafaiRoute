import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getSavingsReport, getAuditReport } from '../api/reports';
import SavingsCards from '../features/insights/SavingsCards';
import AuditTable from '../features/insights/AuditTable';

export default function Reports() {
  const [savings, setSavings] = useState(null);
  const [auditRows, setAuditRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [savingsData, auditData] = await Promise.all([
        getSavingsReport(),
        getAuditReport(),
      ]);
      setSavings(savingsData);
      setAuditRows(auditData);
    } catch (err) {
      setError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <>
      {error ? (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadReports}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      <SavingsCards savings={savings} loading={loading} />
      <AuditTable rows={auditRows} loading={loading} />
    </>
  );
}

