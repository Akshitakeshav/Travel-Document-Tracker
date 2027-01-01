import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { getAdminReminderLogs } from '../../api/admin.js';
import { EmptyState, ErrorState, LoadingState, Notice } from '../StateBlock.jsx';
import { TYPE_LABELS, formatDate, formatDateTime } from '../../utils/format.js';

const STATUS_BADGE = {
  sent: { label: 'Sent', className: 'pill-green' },
  failed: { label: 'Failed', className: 'pill-danger' },
  pending: { label: 'Pending', className: 'pill-orange' },
  skipped: { label: 'Skipped', className: 'pill-muted' },
};

export default function AdminReminders() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setActionError('');
    try {
      setData(await getAdminReminderLogs(statusFilter));
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load reminder delivery status.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Reminder delivery</p>
          <h2>Email delivery log</h2>
          <p className="muted-text small-text">
            Latest 100 matching deliveries. A sent record is never sent again for the same document,
            offset and expiry date.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      <Notice type="error">{actionError}</Notice>

      {data && (
        <section className="stat-grid" aria-label="Delivery summary">
          <article className="stat-card stat-valid">
            <span className="stat-label">Sent</span>
            <strong className="stat-value">{data.summary.sent}</strong>
            <span className="stat-note">Accepted by the email provider</span>
          </article>
          <article className="stat-card stat-expired">
            <span className="stat-label">Failed</span>
            <strong className="stat-value">{data.summary.failed}</strong>
            <span className="stat-note">Retried on the next reminder run</span>
          </article>
          <article className="stat-card stat-warning">
            <span className="stat-label">Pending</span>
            <strong className="stat-value">{data.summary.pending}</strong>
            <span className="stat-note">Claimed; not sent again</span>
          </article>
          <article className="stat-card">
            <span className="stat-label">Skipped</span>
            <strong className="stat-value">{data.summary.skipped}</strong>
            <span className="stat-note">No delivery attempted</span>
          </article>
        </section>
      )}

      <section className="card filter-card filter-card-single" aria-label="Filter reminder logs">
        <div className="field">
          <label htmlFor="admin-reminder-status">Delivery status</label>
          <select
            id="admin-reminder-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>
      </section>

      {loading && <LoadingState label="Loading reminder deliveries…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && data && data.logs.length === 0 && (
        <EmptyState
          title="No reminder deliveries found"
          message={
            statusFilter
              ? 'No delivery records match this status. Try another filter.'
              : 'Delivery records appear when the reminder job runs and finds documents due for an email.'
          }
        />
      )}

      {!loading && !error && data && data.logs.length > 0 && (
        <section className="card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Recipient</th>
                  <th scope="col">Document</th>
                  <th scope="col">Trigger</th>
                  <th scope="col">Expiry</th>
                  <th scope="col">Status</th>
                  <th scope="col">Delivery</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log) => {
                  const badge = STATUS_BADGE[log.status] || { label: log.status, className: 'pill-muted' };
                  return (
                    <tr key={log.id}>
                      <td>
                        <strong>{log.user?.name || 'Unknown user'}</strong>
                        <span className="table-sub">{log.recipientEmail}</span>
                      </td>
                      <td>
                        <strong>{log.document?.title || 'Deleted document'}</strong>
                        <span className="table-sub">
                          {log.document ? TYPE_LABELS[log.document.type] || log.document.type : 'Removed'}
                        </span>
                      </td>
                      <td>{log.offsetDays} days before</td>
                      <td>{formatDate(log.expiryDate)}</td>
                      <td>
                        <span className={`pill ${badge.className}`}>{badge.label}</span>
                        {log.error && <span className="table-error">{log.error}</span>}
                      </td>
                      <td>
                        {log.sentAt
                          ? formatDateTime(log.sentAt)
                          : log.attemptedAt
                            ? `Attempted ${formatDateTime(log.attemptedAt)}`
                            : formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
