import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '../api/dashboard.js';
import { getErrorMessage } from '../api/client.js';
import OverstayNotice from '../components/OverstayNotice.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateBlock.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { expiryHint, formatDate } from '../utils/format.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getDashboard());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'traveller';

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${firstName}.`}
        description="Here is what needs your attention across your travel documents and trips."
        actions={
          <Link to="/documents/new" className="btn btn-primary">
            Add document
          </Link>
        }
      />

      {loading && <LoadingState label="Loading your dashboard…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && data && (
        <>
          <section className="stat-grid" aria-label="Document summary">
            <article className="stat-card stat-card-highlight">
              <span className="stat-label">Total documents</span>
              <strong className="stat-value">{data.summary.totalDocuments}</strong>
              <span className="stat-note">Stored in your private folder</span>
            </article>
            <article className="stat-card stat-valid">
              <span className="stat-label">Valid</span>
              <strong className="stat-value">{data.summary.valid}</strong>
              <span className="stat-note">More than 90 days left</span>
            </article>
            <article className="stat-card stat-warning">
              <span className="stat-label">Expiring Soon</span>
              <strong className="stat-value">{data.summary.expiringSoon}</strong>
              <span className="stat-note">Within the next 90 days</span>
            </article>
            <article className="stat-card stat-expired">
              <span className="stat-label">Expired</span>
              <strong className="stat-value">{data.summary.expired}</strong>
              <span className="stat-note">Needs attention or renewal</span>
            </article>
          </section>

          {data.overstayWarnings.length > 0 && (
            <section className="card stack-card" aria-labelledby="overstay-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Stay limits</p>
                  <h2 id="overstay-heading">Overstay alerts</h2>
                </div>
                <span className="pill pill-danger">{data.overstayWarnings.length} active</span>
              </div>
              <div className="alert-list">
                {data.overstayWarnings.map((warning) => (
                  <div className="alert-item" key={warning.documentId}>
                    <div className="alert-item-head">
                      <strong>{warning.title}</strong>
                      <Link className="text-link" to={`/documents/${warning.documentId}/edit`}>
                        Review visa
                      </Link>
                    </div>
                    <OverstayNotice overstay={warning} compact />
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="dashboard-grid">
            <section className="card stack-card" aria-labelledby="attention-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Next up</p>
                  <h2 id="attention-heading">Documents by expiry</h2>
                </div>
                <Link className="text-link" to="/documents">
                  View all
                </Link>
              </div>

              {data.documents.length === 0 ? (
                <EmptyState
                  title="No documents yet"
                  message="Add a passport, visa, insurance policy or vaccination record to start tracking expiry dates."
                  action={
                    <Link to="/documents/new" className="btn btn-primary">
                      Add your first document
                    </Link>
                  }
                />
              ) : (
                <ul className="expiry-list">
                  {data.documents.map((document) => (
                    <li key={document.id} className="expiry-row">
                      <div className="expiry-main">
                        <span className={`type-pill type-${document.type}`}>{document.typeLabel}</span>
                        <div>
                          <Link className="row-title" to={`/documents/${document.id}/edit`}>
                            {document.title}
                          </Link>
                          <span className="row-sub">
                            {document.country || 'No country added'} · Expires {formatDate(document.expiryDate)}{' '}
                            <span className={`hint hint-${document.status}`}>
                              ({expiryHint(document.daysUntilExpiry)})
                            </span>
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={document.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="side-stack">
              <section className="card reminder-summary-card" aria-labelledby="reminder-summary-heading">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Reminders</p>
                    <h2 id="reminder-summary-heading">Email reminders</h2>
                  </div>
                  <span className={`pill ${data.summary.remindersEnabled ? 'pill-green' : 'pill-muted'}`}>
                    {data.summary.remindersEnabled ? 'On' : 'Off'}
                  </span>
                </div>
                {data.summary.remindersEnabled ? (
                  <>
                    <p className="muted-text">
                      You will get an email before each document expires:
                    </p>
                    <div className="chip-row">
                      {data.summary.reminderOffsets.map((offset) => (
                        <span className="chip" key={offset}>
                          {offset} days before
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="muted-text">
                    Email reminders are paused. Turn them on when you want expiry alerts.
                  </p>
                )}
                <Link to="/reminders" className="btn btn-secondary btn-sm">
                  Change reminder settings
                </Link>
              </section>

              <section className="card" aria-labelledby="trips-summary-heading">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Travel</p>
                    <h2 id="trips-summary-heading">Upcoming trips</h2>
                  </div>
                  <Link className="text-link" to="/trips">
                    Travel history
                  </Link>
                </div>
                <p className="muted-text small-text">
                  {data.summary.upcomingTrips} upcoming · {data.summary.activeTrips} active now
                </p>
                {data.upcomingTrips.length === 0 ? (
                  <p className="muted-text">
                    No upcoming trips saved. Add one in Travel History to keep plans and visas
                    together.
                  </p>
                ) : (
                  <ul className="trip-mini-list">
                    {data.upcomingTrips.map((trip) => (
                      <li key={trip.id}>
                        <strong>
                          {trip.city ? `${trip.city}, ` : ''}
                          {trip.destinationCountry}
                        </strong>
                        <span>
                          {formatDate(trip.entryDate)}
                          {trip.exitDate ? ` – ${formatDate(trip.exitDate)}` : ' · ongoing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
