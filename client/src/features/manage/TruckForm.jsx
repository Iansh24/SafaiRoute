// OWNER: Person 3
import { useState } from 'react';
import { X } from 'lucide-react';
import LocationPickerMap from '../../components/LocationPickerMap';

const TRUCK_STATUSES = ['idle', 'active', 'full'];

export default function TruckForm({ initialData, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: initialData?.name || '',
    capacityKg: initialData?.capacityKg ?? 3000,
    loadKg: initialData?.loadKg ?? 0,
    status: initialData?.status || 'idle',
    kmPerLitre: initialData?.kmPerLitre ?? 4,
    lat: initialData?.lat ?? 19.076,
    lng: initialData?.lng ?? 72.8777,
  });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Truck name is required';
    const cap = Number(form.capacityKg);
    if (!Number.isFinite(cap) || cap < 1) next.capacityKg = 'Capacity must be at least 1 kg';
    const load = Number(form.loadKg);
    if (!Number.isFinite(load) || load < 0) next.loadKg = 'Load cannot be negative';
    const kpl = Number(form.kmPerLitre);
    if (!Number.isFinite(kpl) || kpl <= 0) next.kmPerLitre = 'kmPerLitre must be > 0';
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) next.lat = 'Valid latitude (-90 to 90) required';
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) next.lng = 'Valid longitude (-180 to 180) required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      name: form.name.trim(),
      capacityKg: Number(form.capacityKg),
      loadKg: Number(form.loadKg),
      status: form.status,
      kmPerLitre: Number(form.kmPerLitre),
      lat: Number(form.lat),
      lng: Number(form.lng),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">{initialData ? 'Edit Truck' : 'Add Truck'}</h3>
          <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="truck-name">Truck Name / Plate</label>
              <input
                id="truck-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. MH-01-SR-105"
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="truck-status">Status</label>
              <select
                id="truck-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                {TRUCK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="truck-cap">Capacity (kg)</label>
              <input
                id="truck-cap"
                type="number"
                min="1"
                value={form.capacityKg}
                onChange={(e) => setForm((f) => ({ ...f, capacityKg: e.target.value }))}
              />
              {errors.capacityKg ? <span className="field-error">{errors.capacityKg}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="truck-load">Current Load (kg)</label>
              <input
                id="truck-load"
                type="number"
                min="0"
                value={form.loadKg}
                onChange={(e) => setForm((f) => ({ ...f, loadKg: e.target.value }))}
              />
              {errors.loadKg ? <span className="field-error">{errors.loadKg}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="truck-kpl">Fuel Efficiency (km/L)</label>
              <input
                id="truck-kpl"
                type="number"
                step="0.1"
                min="0.1"
                value={form.kmPerLitre}
                onChange={(e) => setForm((f) => ({ ...f, kmPerLitre: e.target.value }))}
              />
              {errors.kmPerLitre ? <span className="field-error">{errors.kmPerLitre}</span> : null}
            </div>

            <div className="form-field" />

            <div className="form-field">
              <label htmlFor="truck-lat">Latitude</label>
              <input
                id="truck-lat"
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
              />
              {errors.lat ? <span className="field-error">{errors.lat}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="truck-lng">Longitude</label>
              <input
                id="truck-lng"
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
              {saving ? 'Saving...' : 'Save Truck'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

