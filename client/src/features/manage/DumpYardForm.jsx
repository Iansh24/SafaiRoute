// OWNER: Person 3
import { useState } from 'react';
import { X } from 'lucide-react';
import LocationPickerMap from '../../components/LocationPickerMap';

export default function DumpYardForm({ initialData, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: initialData?.name || '',
    lat: initialData?.lat ?? 19.0558,
    lng: initialData?.lng ?? 72.9272,
  });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Dump yard name is required';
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
      lat: Number(form.lat),
      lng: Number(form.lng),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">{initialData ? 'Edit Dump Yard' : 'Add Dump Yard'}</h3>
          <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-field full">
              <label htmlFor="dump-name">Dump Yard Name</label>
              <input
                id="dump-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Deonar Dumping Ground"
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="dump-lat">Latitude</label>
              <input
                id="dump-lat"
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
              />
              {errors.lat ? <span className="field-error">{errors.lat}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="dump-lng">Longitude</label>
              <input
                id="dump-lng"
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
              {saving ? 'Saving...' : 'Save Dump Yard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

