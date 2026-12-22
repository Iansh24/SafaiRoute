// OWNER: Person 3
import { useState } from 'react';
import { X } from 'lucide-react';
import LocationPickerMap from '../../components/LocationPickerMap';

const BIN_TYPES = ['market', 'hospital', 'residential', 'commercial'];

export default function BinForm({ initialData, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: initialData?.name || '',
    area: initialData?.area || '',
    type: initialData?.type || 'residential',
    lat: initialData?.lat ?? 19.076,
    lng: initialData?.lng ?? 72.8777,
    capacityKg: initialData?.capacityKg ?? 500,
    fillPct: initialData?.fillPct ?? 50,
    lastCollectedAt: initialData?.lastCollectedAt
      ? new Date(initialData.lastCollectedAt).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required';
    if (!form.area.trim()) next.area = 'Area is required';
    if (!BIN_TYPES.includes(form.type)) next.type = 'Invalid bin type';
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) next.lat = 'Valid latitude (-90 to 90) required';
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) next.lng = 'Valid longitude (-180 to 180) required';
    const cap = Number(form.capacityKg);
    if (!Number.isFinite(cap) || cap < 1) next.capacityKg = 'Capacity must be at least 1 kg';
    const fill = Number(form.fillPct);
    if (!Number.isFinite(fill) || fill < 0 || fill > 100) next.fillPct = 'Fill % must be 0 to 100';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      name: form.name.trim(),
      area: form.area.trim(),
      type: form.type,
      lat: Number(form.lat),
      lng: Number(form.lng),
      capacityKg: Number(form.capacityKg),
      fillPct: Number(form.fillPct),
      lastCollectedAt: new Date(form.lastCollectedAt).toISOString(),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">{initialData ? 'Edit Bin' : 'Add Bin'}</h3>
          <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="bin-name">Bin Name</label>
              <input
                id="bin-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Dadar Flower Market"
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-area">Area</label>
              <input
                id="bin-area"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                placeholder="e.g. Dadar"
              />
              {errors.area ? <span className="field-error">{errors.area}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-type">Type</label>
              <select
                id="bin-type"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              >
                {BIN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errors.type ? <span className="field-error">{errors.type}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-capacity">Capacity (kg)</label>
              <input
                id="bin-capacity"
                type="number"
                min="1"
                value={form.capacityKg}
                onChange={(e) => setForm((f) => ({ ...f, capacityKg: e.target.value }))}
              />
              {errors.capacityKg ? <span className="field-error">{errors.capacityKg}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-fill">Fill (%)</label>
              <input
                id="bin-fill"
                type="number"
                min="0"
                max="100"
                value={form.fillPct}
                onChange={(e) => setForm((f) => ({ ...f, fillPct: e.target.value }))}
              />
              {errors.fillPct ? <span className="field-error">{errors.fillPct}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-collected">Last Collected Date</label>
              <input
                id="bin-collected"
                type="date"
                value={form.lastCollectedAt}
                onChange={(e) => setForm((f) => ({ ...f, lastCollectedAt: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="bin-lat">Latitude</label>
              <input
                id="bin-lat"
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
              />
              {errors.lat ? <span className="field-error">{errors.lat}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="bin-lng">Longitude</label>
              <input
                id="bin-lng"
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
              />
              {errors.lng ? <span className="field-error">{errors.lng}</span> : null}
            </div>

            <div className="form-field full">
              <label>Click on the map to pick coordinates</label>
              <LocationPickerMap
                lat={Number(form.lat)}
                lng={Number(form.lng)}
                onPick={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))}
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onCancel} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Bin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

