import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const FILTERS = ['All', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    api('/parcels/my', { token })
      .then((data) => setParcels(data.parcels))
      .catch((err) => {
        if (err.status === 401) {
          logout();
          navigate('/');
        } else {
          setError('Unable to load your parcels. Please try again.');
        }
      })
      .finally(() => setLoading(false)); // runs on success and failure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Filtering happens at render time on the already-fetched array: no new request.
  const visible = filter === 'All' ? parcels : parcels.filter((p) => p.status === filter);

  const handleCancel = async (trackingId) => {
    const parcel = parcels.find((p) => p.trackingId === trackingId);
    setActionError('');
    try {
      const data = await api(`/parcels/${parcel._id}/cancel`, { method: 'PATCH', token });
      setParcels((prev) => prev.map((p) => (p._id === parcel._id ? data.parcel : p))); // no re-fetch
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
      } else {
        setActionError(err.message);
      }
    }
  };

  return (
    <section>
      <div className="page-head">
        <h1>My parcels</h1>
        <label className="filter">
          Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </label>
      </div>

      {actionError && <p className="msg msg-error" role="alert">{actionError}</p>}

      {loading && <p className="state">Loading your parcels…</p>}
      {!loading && error && <p className="msg msg-error" role="alert">{error}</p>}

      {!loading && !error && parcels.length === 0 && (
        <div className="state">
          You have no parcels yet. <Link to="/book">Book your first parcel</Link>
        </div>
      )}
      {!loading && !error && parcels.length > 0 && visible.length === 0 && (
        <p className="state">No parcels with status “{filter}”.</p>
      )}

      <div className="grid">
        {visible.map((p) => (
          <ParcelCard
            key={p._id}
            trackingId={p.trackingId}
            destinationCity={p.destinationCity}
            weightKg={p.weightKg}
            serviceType={p.serviceType}
            status={p.status}
            charge={p.charge}
            onCancel={handleCancel}
          />
        ))}
      </div>
    </section>
  );
}
