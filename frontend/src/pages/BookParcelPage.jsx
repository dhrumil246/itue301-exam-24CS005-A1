import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [form, setForm] = useState({ originHubId: '', destinationCity: '', weightKg: '', serviceType: 'standard' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [trackingId, setTrackingId] = useState('');

  useEffect(() => {
    api('/hubs')
      .then((data) => setHubs(data.hubs))
      .catch(() => setError('Unable to load hubs. Please refresh.'))
      .finally(() => setHubsLoading(false));
  }, []);

  // Derived during render (not stored in state): 50 + 20/kg, x1.5 for express, rounded.
  const weight = parseFloat(form.weightKg);
  const estimate =
    weight > 0 ? Math.round((50 + 20 * weight) * (form.serviceType === 'express' ? 1.5 : 1)) : null;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setTrackingId('');
    setSubmitting(true);
    try {
      const data = await api('/parcels', {
        method: 'POST',
        token,
        body: { ...form, weightKg: weight }, // the server computes the charge itself
      });
      setTrackingId(data.parcel.trackingId);
      setForm({ ...form, destinationCity: '', weightKg: '' });
    } catch (err) {
      if (err.status === 401) return logout();
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="narrow">
      <h1>Book a parcel</h1>

      {trackingId && (
        <div className="msg msg-success" role="status">
          Parcel booked. Tracking ID: <strong>{trackingId}</strong> · <Link to="/my-parcels">View my parcels</Link>
        </div>
      )}

      <form className="form" onSubmit={onSubmit}>
        <label>
          Origin hub
          <select name="originHubId" value={form.originHubId} onChange={onChange} required disabled={hubsLoading}>
            <option value="">{hubsLoading ? 'Loading hubs…' : 'Select a hub'}</option>
            {hubs.map((h) => (
              <option key={h._id} value={h._id} disabled={!h.isOperational}>
                {h.name} — {h.city}
                {!h.isOperational && ' (not operational)'}
              </option>
            ))}
          </select>
        </label>

        <label>
          Destination city
          <input name="destinationCity" value={form.destinationCity} onChange={onChange} required />
        </label>

        <label>
          Weight (kg)
          <input
            name="weightKg"
            type="number"
            step="0.1"
            min="0.1"
            max="30"
            value={form.weightKg}
            onChange={onChange}
            required
          />
        </label>

        <label>
          Service type
          <select name="serviceType" value={form.serviceType} onChange={onChange}>
            <option value="standard">Standard</option>
            <option value="express">Express (×1.5)</option>
          </select>
        </label>

        <p className="estimate">
          Estimated charge: <strong>₹{estimate ?? '___'}</strong>
        </p>

        {error && <p className="msg msg-error" role="alert">{error}</p>}

        <button className="btn" disabled={submitting}>
          {submitting ? 'Booking…' : 'Book parcel'}
        </button>
      </form>
    </section>
  );
}
