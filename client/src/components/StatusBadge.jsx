import { STATUS_LABELS } from '../utils/format.js';

export default function StatusBadge({ status, label }) {
  const text = label || STATUS_LABELS[status] || status;
  return (
    <span className={`badge badge-${status || 'neutral'}`}>
      <span className="badge-dot" aria-hidden="true" />
      {text}
    </span>
  );
}
