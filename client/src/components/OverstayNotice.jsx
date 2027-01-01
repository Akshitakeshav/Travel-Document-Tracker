export default function OverstayNotice({ overstay, compact = false }) {
  if (!overstay) return null;
  const isOverstay = overstay.level === 'overstay';
  return (
    <div
      className={`alert ${isOverstay ? 'alert-danger' : 'alert-warning'} overstay-notice${compact ? ' is-compact' : ''}`}
      role={isOverstay ? 'alert' : 'status'}
    >
      <strong>{isOverstay ? 'Overstay warning' : 'Stay limit approaching'}</strong>
      <p>{overstay.message}</p>
      {!compact && (
        <p className="overstay-basis">
          Calculated from your entry date, permitted stay and visa expiry. Last allowed day:{' '}
          {overstay.allowedUntilLabel}.
        </p>
      )}
    </div>
  );
}
