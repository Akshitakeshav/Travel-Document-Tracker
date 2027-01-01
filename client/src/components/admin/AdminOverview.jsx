import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { getAdminOverview } from '../../api/admin.js';
import { ErrorState, LoadingState } from '../StateBlock.jsx';
import { formatDateTime } from '../../utils/format.js';

const LABELS = {
  usersByRole: { traveller: 'Travellers', admin: 'Administrators' },
  documentsByType: { passport: 'Passport', visa: 'Visa', insurance: 'Insurance', vaccination: 'Vaccination' },
  documentsByStatus: { valid: 'Valid', expiring_soon: 'Expiring Soon', expired: 'Expired' },
  remindersByStatus: { sent: 'Sent', failed: 'Failed', pending: 'Pending', skipped: 'Skipped' },
  supportByStatus: { open: 'Open', answered: 'Answered' },
};

function DistributionCard({ title, eyebrow, values, total, labels }) {
  return (
    <section className="card stack-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <span className="pill pill-muted">{total} total</span>
      </div>
      <div className="bar-list">
        {Object.entries(labels).map(([key, label]) => {
          const count = values?.[key] || 0;
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div className="bar-row" key={key}>
              <div className="bar-label">
                <span>{label}</span>
                <strong>
                  {count} <small>({percent}%)</small>
                </strong>
              </div>
              <div className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getAdminOverview());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load usage analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading usage analytics…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { stats } = data;
  const totalDocuments = Object.values(data.documentsByStatus).reduce((sum, value) => sum + value, 0);
  const totalReminders = Object.values(data.remindersByStatus).reduce((sum, value) => sum + value, 0);
  const totalSupport = Object.values(data.supportByStatus).reduce((sum, value) => sum + value, 0);

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Live usage analytics</p>
          <h2>Account and activity overview</h2>
          <p className="muted-text small-text">
            Generated {formatDateTime(data.generatedAt)} from live records only. Online means activity in the last 5 minutes (includes you). Press Refresh for a new count.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      <section className="stat-grid" aria-label="Key analytics">
        <article className="stat-card stat-card-highlight">
          <span className="stat-label">Online now</span>
          <strong className="stat-value">{stats.onlineUsers ?? 0}</strong>
          <span className="stat-note">
            {stats.loggedInLast24h ?? 0} signed in in 24h · {stats.totalUsers} accounts ({stats.activeUsers} enabled)
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Travel documents</span>
          <strong className="stat-value">{stats.totalDocuments}</strong>
          <span className="stat-note">Across all traveller accounts</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Trips saved</span>
          <strong className="stat-value">{stats.totalTrips}</strong>
          <span className="stat-note">{stats.uniqueDestinations} unique destination countries</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Reminders sent (30 days)</span>
          <strong className="stat-value">{stats.remindersSentLast30}</strong>
          <span className="stat-note">{stats.openQueries} open support queries</span>
        </article>
      </section>

      <div className="analytics-grid">
        <DistributionCard
          eyebrow="Users"
          title="Accounts by role"
          values={data.usersByRole}
          total={stats.totalUsers}
          labels={LABELS.usersByRole}
        />
        <DistributionCard
          eyebrow="Documents"
          title="Documents by type"
          values={data.documentsByType}
          total={totalDocuments}
          labels={LABELS.documentsByType}
        />
        <DistributionCard
          eyebrow="Documents"
          title="Documents by expiry status"
          values={data.documentsByStatus}
          total={totalDocuments}
          labels={LABELS.documentsByStatus}
        />
        <DistributionCard
          eyebrow="Reminders"
          title="Reminder delivery status"
          values={data.remindersByStatus}
          total={totalReminders}
          labels={LABELS.remindersByStatus}
        />
        <DistributionCard
          eyebrow="Support"
          title="Support queries"
          values={data.supportByStatus}
          total={totalSupport}
          labels={LABELS.supportByStatus}
        />
      </div>
    </div>
  );
}
