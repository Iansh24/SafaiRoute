import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, RefreshCw } from 'lucide-react';
import { getBins, createBin, updateBin, deleteBin } from '../api/bins';
import { getTrucks, createTruck, updateTruck, deleteTruck } from '../api/trucks';
import { getDumps, createDump, updateDump, deleteDump } from '../api/dumps';
import { useToast } from '../components/Toast';
import ConfirmModal from '../components/ConfirmModal';
import BinForm from '../features/manage/BinForm';
import TruckForm from '../features/manage/TruckForm';
import DumpYardForm from '../features/manage/DumpYardForm';

const TABS = [
  { id: 'bins', label: 'Bins' },
  { id: 'trucks', label: 'Trucks' },
  { id: 'dumps', label: 'Dump Yards' },
];

export default function Manage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('bins');
  const [search, setSearch] = useState('');
  const [bins, setBins] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [dumps, setDumps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [binsData, trucksData, dumpsData] = await Promise.all([
        getBins(),
        getTrucks(),
        getDumps(),
      ]);
      setBins(binsData);
      setTrucks(trucksData);
      setDumps(dumpsData);
    } catch (err) {
      setError(err.message || 'Failed to load assets');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const query = search.trim().toLowerCase();

  const filteredBins = useMemo(
    () =>
      bins.filter(
        (b) =>
          b.name.toLowerCase().includes(query) ||
          b.area.toLowerCase().includes(query) ||
          b.type.toLowerCase().includes(query)
      ),
    [bins, query]
  );

  const filteredTrucks = useMemo(
    () =>
      trucks.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          (t.status || '').toLowerCase().includes(query)
      ),
    [trucks, query]
  );

  const filteredDumps = useMemo(
    () => dumps.filter((d) => d.name.toLowerCase().includes(query)),
    [dumps, query]
  );

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (activeTab === 'bins') {
        if (editingItem) {
          await updateBin(editingItem._id, payload);
          showToast('Bin updated');
        } else {
          await createBin(payload);
          showToast('Bin created');
        }
      } else if (activeTab === 'trucks') {
        if (editingItem) {
          await updateTruck(editingItem._id, payload);
          showToast('Truck updated');
        } else {
          await createTruck(payload);
          showToast('Truck created');
        }
      } else if (editingItem) {
        await updateDump(editingItem._id, payload);
        showToast('Dump yard updated');
      } else {
        await createDump(payload);
        showToast('Dump yard created');
      }
      setFormOpen(false);
      setEditingItem(null);
      await loadAll();
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (activeTab === 'bins') {
        await deleteBin(deleteTarget._id);
        showToast('Bin deleted');
      } else if (activeTab === 'trucks') {
        await deleteTruck(deleteTarget._id);
        showToast('Truck deleted');
      } else {
        await deleteDump(deleteTarget._id);
        showToast('Dump yard deleted');
      }
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const addButtonLabel =
    activeTab === 'bins' ? 'Add Bin' : activeTab === 'trucks' ? 'Add Truck' : 'Add Dump Yard';

  return (
    <>
      {error ? (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadAll}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      <div className="tabs-bar">
        <div className="tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id);
                setSearch('');
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="btn-group">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              aria-label={`Search ${activeTab}`}
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={handleOpenAdd}>
            <Plus size={16} />
            <span>{addButtonLabel}</span>
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="state-box">Loading {activeTab}...</div>
        ) : activeTab === 'bins' ? (
          filteredBins.length === 0 ? (
            <div className="state-box">No matching bins found.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Area</th>
                    <th>Type</th>
                    <th>Fill (%)</th>
                    <th>Capacity (kg)</th>
                    <th>Coordinates</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBins.map((bin) => (
                    <tr key={bin._id}>
                      <td><strong>{bin.name}</strong></td>
                      <td>{bin.area}</td>
                      <td>
                        <span className={`badge badge-${bin.type}`}>{bin.type}</span>
                      </td>
                      <td>{bin.fillPct}%</td>
                      <td>{bin.capacityKg}</td>
                      <td>
                        {bin.lat.toFixed(4)}, {bin.lng.toFixed(4)}
                      </td>
                      <td>
                        <div className="btn-group">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => handleOpenEdit(bin)}
                          >
                            <Pencil size={13} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setDeleteTarget(bin)}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'trucks' ? (
          filteredTrucks.length === 0 ? (
            <div className="state-box">No matching trucks found.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Load / Capacity (kg)</th>
                    <th>Efficiency (km/L)</th>
                    <th>Coordinates</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrucks.map((truck) => (
                    <tr key={truck._id}>
                      <td><strong>{truck.name}</strong></td>
                      <td>
                        <span className={`badge badge-${truck.status || 'idle'}`}>
                          {truck.status || 'idle'}
                        </span>
                      </td>
                      <td>
                        {truck.loadKg ?? 0} / {truck.capacityKg}
                      </td>
                      <td>{truck.kmPerLitre}</td>
                      <td>
                        {truck.lat.toFixed(4)}, {truck.lng.toFixed(4)}
                      </td>
                      <td>
                        <div className="btn-group">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => handleOpenEdit(truck)}
                          >
                            <Pencil size={13} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setDeleteTarget(truck)}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredDumps.length === 0 ? (
          <div className="state-box">No matching dump yards found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Coordinates</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDumps.map((dump) => (
                  <tr key={dump._id}>
                    <td><strong>{dump.name}</strong></td>
                    <td>
                      {dump.lat.toFixed(4)}, {dump.lng.toFixed(4)}
                    </td>
                    <td>
                      <div className="btn-group">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleOpenEdit(dump)}
                        >
                          <Pencil size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setDeleteTarget(dump)}
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && activeTab === 'bins' ? (
        <BinForm
          initialData={editingItem}
          onSave={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditingItem(null);
          }}
          saving={saving}
        />
      ) : null}

      {formOpen && activeTab === 'trucks' ? (
        <TruckForm
          initialData={editingItem}
          onSave={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditingItem(null);
          }}
          saving={saving}
        />
      ) : null}

      {formOpen && activeTab === 'dumps' ? (
        <DumpYardForm
          initialData={editingItem}
          onSave={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditingItem(null);
          }}
          saving={saving}
        />
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm Delete"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"? This cannot be undone.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

