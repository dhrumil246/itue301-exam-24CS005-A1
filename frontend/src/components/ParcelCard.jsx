// Colour map for the status pill (kept inside the black / grey / terracotta palette).
const STATUS_COLORS = {
  booked: { bg: '#f2f2f2', fg: '#111111', border: '#d4d4d4' },
  'in-transit': { bg: '#f7e6dc', fg: '#8f4421', border: '#e9c4ae' },
  'out-for-delivery': { bg: '#c56a3d', fg: '#ffffff', border: '#c56a3d' },
  delivered: { bg: '#111111', fg: '#ffffff', border: '#111111' },
  cancelled: { bg: '#ffffff', fg: '#8a8a8a', border: '#d4d4d4' },
};

// Presentational only: receives data and an onCancel callback, never calls the API.
export default function ParcelCard({ trackingId, destinationCity, weightKg, serviceType, status, charge, onCancel }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.booked;

  return (
    <article className="card">
      <div className="card-top">
        <span className="tracking">{trackingId}</span>
        <span className="pill" style={{ background: c.bg, color: c.fg, borderColor: c.border }}>
          {status}
        </span>
      </div>

      <h3 className="card-city">
        {destinationCity}
        {serviceType === 'express' && <span className="tag">EXPRESS</span>}
      </h3>

      <dl className="card-meta">
        <div>
          <dt>Weight</dt>
          <dd>{weightKg} kg</dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd>{serviceType}</dd>
        </div>
        <div>
          <dt>Charge</dt>
          <dd>₹{charge}</dd>
        </div>
      </dl>

      {status === 'booked' && (
        <button className="btn btn-outline" onClick={() => onCancel(trackingId)}>
          Cancel
        </button>
      )}
    </article>
  );
}
