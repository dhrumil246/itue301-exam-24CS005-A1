// Colour map for the status pill. The values are CSS variables defined in index.css (the theme tokens).
const STATUS_COLORS = {
  booked: { bg: 'var(--status-booked-bg)', fg: 'var(--status-booked-fg)', border: 'var(--status-booked-line)' },
  'in-transit': { bg: 'var(--status-transit-bg)', fg: 'var(--status-transit-fg)', border: 'var(--status-transit-line)' },
  'out-for-delivery': { bg: 'var(--status-out-bg)', fg: 'var(--status-out-fg)', border: 'var(--status-out-line)' },
  delivered: { bg: 'var(--status-delivered-bg)', fg: 'var(--status-delivered-fg)', border: 'var(--status-delivered-line)' },
  cancelled: { bg: 'var(--status-cancelled-bg)', fg: 'var(--status-cancelled-fg)', border: 'var(--status-cancelled-line)' },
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
