import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { getComplianceReport } from '../../api/admin.js';
import { EmptyState, ErrorState, LoadingState } from '../StateBlock.jsx';
import { formatDateTime } from '../../utils/format.js';

function RatePill({ rate }) {
  if (rate === null || rate === undefined) return <span className="pill pill-muted">No documents</span>;
  const className = rate >= 80 ? 'pill-green' : rate >= 50 ? 'pill-orange' : 'pill-danger';
  return <span className={`pill ${className}`}>{rate}% valid</span>;
}

export default function AdminCompliance() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReport(await getComplianceReport());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load the compliance report.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading compliance report…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!report) return null;

  const { totals, rows } = report;

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Compliance report</p>
          <h2>Document status by traveller</h2>
          <p className="muted-text small-text">
            Counts only. The report never includes document numbers, file names or attachments.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      <section className="stat-grid" aria-label="Compliance summary">
        <article className="stat-card stat-card-highlight">
          <span className="stat-label">Travellers</span>
          <strong className="stat-value">{totals.travellers}</strong>
          <span className="stat-note">Compliance rate: {totals.overallRate === null ? '—' : `${totals.overallRate}%`}</span>
        </article>
        <article className="stat-card stat-valid">
          <span className="stat-label">Valid documents</span>
          <strong className="stat-value">{totals.valid}</strong>
          <span className="stat-note">More than 90 days left</span>
        </article>
        <article className="stat-card stat-warning">
          <span className="stat-label">Expiring Soon</span>
          <strong className="stat-value">{totals.expiringSoon}</strong>
          <span className="stat-note">Within the next 90 days</span>
        </article>
        <article className="stat-card stat-expired">
          <span className="stat-label">Expired</span>
          <strong className="stat-value">{totals.expired}</strong>
          <span className="stat-note">Out of {totals.documents} documents tracked</span>
        </article>
      </section>

      <p className="muted-text small-text">Generated {formatDateTime(report.generatedAt)}.</p>

      {rows.length === 0 ? (
        <EmptyState title="No traveller accounts yet" message="Compliance rows will appear when travellers register." />
      ) : (
        <section className="card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Traveller</th>
                  <th scope="col">Total</th>
                  <th scope="col">Valid</th>
                  <th scope="col">Expiring Soon</th>
                  <th scope="col">Expired</th>
                  <th scope="col">Compliance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.user.id}>
                    <td>
                      <strong>{row.user.name}</strong>
                      <span className="table-sub">{row.user.email}</span>
                      {!row.user.isActive && <span className="pill pill-muted">Inactive</span>}
                    </td>
                    <td>{row.total}</td>
                    <td>{row.valid}</td>
                    <td>{row.expiringSoon}</td>
                    <td>{row.expired}</td>
                    <td>
                      <RatePill rate={row.complianceRate} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
