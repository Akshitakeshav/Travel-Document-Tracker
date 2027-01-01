export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="state-block" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="state-block empty-state">
      <div className="empty-mark" aria-hidden="true">
        ✦
      </div>
      <h2>{title}</h2>
      {message && <p>{message}</p>}
      {action && <div className="state-action">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry, retryLabel = 'Try again' }) {
  return (
    <div className="state-block error-state" role="alert">
      <div className="error-mark" aria-hidden="true">
        !
      </div>
      <h2>We could not load this</h2>
      <p>{message}</p>
      {onRetry && (
        <div className="state-action">
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            {retryLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function Notice({ type = 'info', children }) {
  if (!children) return null;
  const role = type === 'error' || type === 'danger' ? 'alert' : 'status';
  return (
    <div className={`alert alert-${type}`} role={role}>
      {children}
    </div>
  );
}
