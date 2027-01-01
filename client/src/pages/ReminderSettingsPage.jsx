import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import {
  getReminderLogs,
  getReminderSettings,
  updateReminderSettings,
} from '../api/reminders.js';
import PageHeader from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { TYPE_LABELS, formatDate, formatDateTime } from '../utils/format.js';

const PRESETS = [90, 60, 30];

const LOG_STATUS = {
  sent: { label: 'Sent', className: 'pill-green' },
  failed: { label: 'Failed', className: 'pill-danger' },
  pending: { label: 'Pending', className: 'pill-warning' },
  skipped: { label: 'Skipped', className: 'pill-muted' },
};

export default function ReminderSettingsPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offsets, setOffsets] = useState([90, 60, 30]);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [newOffset, setNewOffset] = useState('');
  const [formError, setFormError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [settingData, logData] = await Promise.all([
        getReminderSettings(),
        getReminderLogs(),
      ]);
      setSettings(settingData);
      setOffsets(settingData.offsetsDays);
      setEmailEnabled(settingData.emailEnabled);
      setLogs(logData);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load reminder settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function addOffset(rawValue) {
    setFormError('');
    setSaveSuccess('');
    const value = Number(rawValue);
    if (!Number.isInteger(value) || value < 1 || value > 365) {
      setFormError('Enter a whole number of days between 1 and 365.');
      return;
    }
    if (offsets.includes(value)) {
      setFormError(`${value} days is already in your schedule.`);
      return;
    }
    if (offsets.length >= 6) {
      setFormError('You can keep up to 6 reminder offsets.');
      return;
    }
    setOffsets((previous) => [...previous, value].sort((a, b) => b - a));
    setNewOffset('');
  }

  function removeOffset(value) {
    setFormError('');
    setSaveSuccess('');
    if (offsets.length <= 1) {
      setFormError('Keep at least one reminder offset. You can turn emails off instead.');
      return;
    }
    setOffsets((previous) => previous.filter((offset) => offset !== value));
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    setSaveError('');
    setSaveSuccess('');
    if (offsets.length === 0) {
      setFormError('Add at least one reminder offset.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateReminderSettings({ offsetsDays: offsets, emailEnabled });
      setSettings(updated);
      setOffsets(updated.offsetsDays);
      setEmailEnabled(updated.emailEnabled);
      setSaveSuccess('Reminder settings saved.');
      const freshLogs = await getReminderLogs();
      setLogs(freshLogs);
    } catch (requestError) {
      setSaveError(getErrorMessage(requestError, 'Could not save reminder settings.'));
    } finally {
      setSaving(false);
    }
  }

  const missingPresets = PRESETS.filter((preset) => !offsets.includes(preset));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Reminders"
        title="Reminder settings"
        description="Choose when reminder emails are sent. Each reminder is sent at most once per document, offset and expiry date."
      />

      {loading && <LoadingState label="Loading reminder settings…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && settings && (
        <>
          <div className="two-column-grid">
            <form className="card form-card" onSubmit={handleSave}>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Schedule</p>
                  <h2>Email reminders</h2>
                </div>
                <span className={`pill ${emailEnabled ? 'pill-green' : 'pill-muted'}`}>
                  {emailEnabled ? 'On' : 'Off'}
                </span>
              </div>

              <Notice type="error">{formError || saveError}</Notice>
              <Notice type="success">{saveSuccess}</Notice>

              <label className="switch-row" htmlFor="email-enabled">
                <span>
                  <strong>Send reminder emails</strong>
                  <span className="field-hint">Emails go to {user?.email}. Turn this off to pause all reminders.</span>
                </span>
                <input
                  id="email-enabled"
                  type="checkbox"
                  role="switch"
                  checked={emailEnabled}
                  onChange={(event) => {
                    setEmailEnabled(event.target.checked);
                    setSaveSuccess('');
                  }}
                />
              </label>

              <div className="field">
                <span className="label-text">Send reminders this many days before expiry</span>
                <p className="field-hint">
                  Use 1 to 365 days. You can add up to 6 offsets. Remaining days are checked once a
                  day.
                </p>
                <div className="chip-row" aria-label="Current reminder offsets">
                  {offsets.map((offset) => (
                    <span className="chip chip-removable" key={offset}>
                      {offset} days before
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() => removeOffset(offset)}
                        aria-label={`Remove reminder ${offset} days before expiry`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="inline-add">
                <div className="field">
                  <label htmlFor="new-offset">Add another offset (days)</label>
                  <input
                    id="new-offset"
                    type="number"
                    min="1"
                    max="365"
                    step="1"
                    placeholder="e.g. 14"
                    value={newOffset}
                    onChange={(event) => setNewOffset(event.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => addOffset(newOffset)}
                  disabled={newOffset === ''}
                >
                  Add offset
                </button>
              </div>

              {missingPresets.length > 0 && (
                <div className="preset-row">
                  <span className="field-hint">Quick add:</span>
                  {missingPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => addOffset(preset)}
                    >
                      + {preset} days
                    </button>
                  ))}
                </div>
              )}

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save reminder settings'}
                </button>
              </div>
            </form>

            <aside className="card info-card">
              <p className="eyebrow">How it works</p>
              <h2>One reminder per threshold</h2>
              <ul className="info-list">
                <li>The daily job checks documents that have not expired yet.</li>
                <li>At 90, 60 and 30 days before expiry, it sends one email for that threshold.</li>
                <li>If the job misses a day, the next run sends one catch-up email for the nearest missed threshold.</li>
                <li>A saved delivery record stops the same reminder from being sent twice.</li>
                <li>If you change a document’s expiry date after renewal, new reminders use the new date.</li>
              </ul>
            </aside>
          </div>

          <section className="card stack-card" aria-labelledby="reminder-history-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Delivery history</p>
                <h2 id="reminder-history-heading">Recent reminder emails</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
                Refresh
              </button>
            </div>

            {logs.length === 0 ? (
              <EmptyState
                title="No reminder emails yet"
                message="Delivery records will appear here when a scheduled reminder is attempted."
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Document</th>
                      <th scope="col">Trigger</th>
                      <th scope="col">Expiry date</th>
                      <th scope="col">Status</th>
                      <th scope="col">Delivery</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => {
                      const badge = LOG_STATUS[log.status] || { label: log.status, className: 'pill-muted' };
                      return (
                        <tr key={log.id}>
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
                            {log.status === 'failed' && log.error && (
                              <span className="table-error">{log.error}</span>
                            )}
                          </td>
                          <td>
                            {log.sentAt ? formatDateTime(log.sentAt) : formatDateTime(log.attemptedAt, 'Not sent')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
