import { useCallback, useEffect, useState } from 'react';
import { Trash2, AlertCircle, Truck, Scale, RefreshCw } from 'lucide-react';
import { getBins } from '../api/bins';
import { getTrucks } from '../api/trucks';
import { getDumps } from '../api/dumps';
import { getLatestRoute } from '../api/routes';
import StatCard from '../components/StatCard';
import MapView from '../features/map/MapView';
import Controls from '../features/map/Controls';
import EventLog from '../features/map/EventLog';
import RoutePanel from '../features/routing/RoutePanel';

export default function Dashboard() {
  const [bins, setBins] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [dumps, setDumps] = useState([]);
  const [plan, setPlan] = useState(null);
  const [events] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [binsData, trucksData, dumpsData, planData] = await Promise.all([
        getBins(),
        getTrucks(),
        getDumps(),
        getLatestRoute(),
      ]);
      setBins(binsData);
      setTrucks(trucksData);
      setDumps(dumpsData);
      setPlan(planData);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const highFillBins = bins.filter((b) => b.fillPct >= 80).length;
  const totalTruckCapacity = trucks.reduce((sum, t) => sum + (Number(t.capacityKg) || 0), 0);

  return (
    <>
      {error ? (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadData}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      <div className="stats-grid">
        <StatCard
          label="Total Bins"
          value={loading ? '...' : bins.length}
          sub="Monitored ward bins"
          icon={Trash2}
        />
        <StatCard
          label="Bins at 80%+"
          value={loading ? '...' : highFillBins}
          sub="High priority threshold"
          icon={AlertCircle}
        />
        <StatCard
          label="Collection Trucks"
          value={loading ? '...' : trucks.length}
          sub="Ward fleet vehicles"
          icon={Truck}
        />
        <StatCard
          label="Total Truck Capacity"
          value={loading ? '...' : `${totalTruckCapacity.toLocaleString()} kg`}
          sub="Combined fleet payload"
          icon={Scale}
        />
      </div>

      <div className="dashboard-toolbar">
        <Controls plan={plan} onPlanChange={setPlan} onRefresh={loadData} />
        <button type="button" className="btn" onClick={loadData} disabled={loading}>
          <RefreshCw size={15} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="dashboard-grid">
        <MapView bins={bins} trucks={trucks} dumps={dumps} plan={plan} loading={loading} />
        <div className="dashboard-side">
          <RoutePanel trucks={trucks} bins={bins} plan={plan} loading={loading} />
          <EventLog events={events} />
        </div>
      </div>
    </>
  );
}

