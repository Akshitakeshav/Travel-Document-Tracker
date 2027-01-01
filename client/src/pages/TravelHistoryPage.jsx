import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import { createTrip, deleteTrip, listTrips, updateTrip } from '../api/trips.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import {
  PURPOSE_LABELS,
  PURPOSE_OPTIONS,
  formatDate,
  formatDateTime,
  toDateInput,
} from '../utils/format.js';

const EMPTY_TRIP = {
  destinationCountry: '',
  city: '',
  entryDate: '',
  exitDate: '',
  purpose: 'tourism',
  visaDocument: '',
  notes: '',
};

export default function TravelHistoryPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TRIP);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await listTrips());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your travel history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_TRIP);
    setFormError('');
    setShowForm(true);
    setActionError('');
  }

  function openEdit(trip) {
    setEditingId(trip.id);
    setForm({
      destinationCountry: trip.destinationCountry,
      city: trip.city || '',
      entryDate: toDateInput(trip.entryDate),
      exitDate: toDateInput(trip.exitDate),
      purpose: trip.purpose,
      visaDocument: trip.visa?.id || '',
      notes: trip.notes || '',
    });
    setFormError('');
    setShowForm(true);
    setActionError('');
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_TRIP);
    setFormError('');
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (form.destinationCountry.trim().length < 2) {
      setFormError('Enter the destination country.');
      return;
    }
    if (!form.entryDate) {
      setFormError('Enter the entry date.');
      return;
    }
    if (form.exitDate && form.exitDate < form.entryDate) {
      setFormError('Exit date must be on or after the entry date.');
      return;
    }

    const payload = {
      destinationCountry: form.destinationCountry.trim(),
      city: form.city.trim(),
      entryDate: form.entryDate,
      exitDate: form.exitDate || null,
      purpose: form.purpose,
      visaDocument: form.visaDocument || null,
      notes: form.notes.trim(),
    };

    setSaving(true);
    try {
      if (editingId) await updateTrip(editingId, payload);
      else await createTrip(payload);
      closeForm();
      await load();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Could not save the trip.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteTrip(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (requestError) {
      setDeleteTarget(null);
      setActionError(getErrorMessage(requestError, 'Could not delete the trip.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Travel history"
        title="Trips, country visits and visa use"
        description="Keep past and planned trips together. Link a trip to a saved visa to build your usage log."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            Add trip
          </button>
        }
      />

      <Notice type="error">{actionError}</Notice>

      {showForm && (
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{editingId ? 'Edit trip' : 'New trip'}</p>
              <h2>{editingId ? 'Update this trip' : 'Add a trip'}</h2>
            </div>
          </div>

          <Notice type="error">{formError}</Notice>

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="trip-country">Destination country</label>
              <input
                id="trip-country"
                name="destinationCountry"
                type="text"
                placeholder="e.g. Japan"
                value={form.destinationCountry}
                onChange={handleChange}
                maxLength={80}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="trip-city">City or region (optional)</label>
              <input
                id="trip-city"
                name="city"
                type="text"
                placeholder="e.g. Kyoto"
                value={form.city}
                onChange={handleChange}
                maxLength={80}
              />
            </div>
          </div>

          <div className="form-grid three">
            <div className="field">
              <label htmlFor="trip-entry">Entry date</label>
              <input
                id="trip-entry"
                name="entryDate"
                type="date"
                value={form.entryDate}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="trip-exit">Exit date (optional)</label>
              <input
                id="trip-exit"
                name="exitDate"
                type="date"
                value={form.exitDate}
                onChange={handleChange}
                aria-describedby="trip-exit-hint"
              />
              <span id="trip-exit-hint" className="field-hint">
                Leave blank for an ongoing trip.
              </span>
            </div>
            <div className="field">
              <label htmlFor="trip-purpose">Purpose</label>
              <select id="trip-purpose" name="purpose" value={form.purpose} onChange={handleChange}>
                {PURPOSE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="trip-visa">Visa used for this trip (optional)</label>
            <select id="trip-visa" name="visaDocument" value={form.visaDocument} onChange={handleChange}>
              <option value="">No visa linked</option>
              {(data?.visaOptions || []).map((visa) => (
                <option key={visa.id} value={visa.id}>
                  {visa.title} — expires {formatDate(visa.expiryDate)}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Only your saved visa documents appear here. Link a visa to record where it was used.
            </span>
          </div>

          <div className="field">
            <label htmlFor="trip-notes">Notes (optional)</label>
            <textarea
              id="trip-notes"
              name="notes"
              rows="2"
              placeholder="Booking references, places to visit, reminders for yourself…"
              value={form.notes}
              onChange={handleChange}
              maxLength={1000}
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save trip' : 'Add trip'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <LoadingState label="Loading travel history…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && data && (
        <>
          <section className="stat-grid stat-grid-3" aria-label="Travel summary">
            <article className="stat-card stat-card-highlight">
              <span className="stat-label">Trips saved</span>
              <strong className="stat-value">{data.trips.length}</strong>
              <span className="stat-note">Past, current and planned</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Countries visited</span>
              <strong className="stat-value">{data.countries.length}</strong>
              <span className="stat-note">From your saved trips</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Visa-linked trips</span>
              <strong className="stat-value">{data.visaUsage.length}</strong>
              <span className="stat-note">Shown in the visa usage log</span>
            </article>
          </section>

          <section className="card stack-card" aria-labelledby="trips-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Trip history</p>
                <h2 id="trips-heading">All trips</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={openCreate}>
                Add trip
              </button>
            </div>

            {data.trips.length === 0 ? (
              <EmptyState
                title="No trips saved yet"
                message="Add a past or upcoming trip to build your country visit history and link it to a visa."
                action={
                  <button type="button" className="btn btn-primary" onClick={openCreate}>
                    Add your first trip
                  </button>
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Destination</th>
                      <th scope="col">Dates</th>
                      <th scope="col">Purpose</th>
                      <th scope="col">Visa used</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.trips.map((trip) => (
                      <tr key={trip.id}>
                        <td>
                          <strong>{trip.destinationCountry}</strong>
                          {trip.city && <span className="table-sub">{trip.city}</span>}
                        </td>
                        <td>
                          {formatDate(trip.entryDate)}
                          <span className="table-sub">
                            {trip.exitDate ? `to ${formatDate(trip.exitDate)}` : 'Ongoing / no exit date'}
                          </span>
                        </td>
                        <td>{PURPOSE_LABELS[trip.purpose] || trip.purpose}</td>
                        <td>
                          {trip.visa ? (
                            <>
                              <strong>{trip.visa.title}</strong>
                              <span className="table-sub">Expires {formatDate(trip.visa.expiryDate)}</span>
                            </>
                          ) : (
                            <span className="muted-text">Not linked</span>
                          )}
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEdit(trip)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => setDeleteTarget(trip)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="two-column-grid">
            <section className="card stack-card" aria-labelledby="countries-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Country visits</p>
                  <h2 id="countries-heading">Places you have saved</h2>
                </div>
              </div>
              {data.countries.length === 0 ? (
                <p className="muted-text">Country visits appear after you add a trip.</p>
              ) : (
                <ul className="simple-list">
                  {data.countries.map((country) => (
                    <li key={country.country} className="simple-list-row">
                      <div>
                        <strong>{country.country}</strong>
                        <span className="row-sub">
                          First saved entry {formatDate(country.firstEntryDate)} · Latest{' '}
                          {formatDate(country.lastEntryDate)}
                        </span>
                      </div>
                      <span className="pill pill-muted">
                        {country.visits} visit{country.visits === 1 ? '' : 's'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card stack-card" aria-labelledby="visa-usage-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Visa usage</p>
                  <h2 id="visa-usage-heading">Where your visas were used</h2>
                </div>
              </div>
              {data.visaUsage.length === 0 ? (
                <p className="muted-text">
                  No visa-linked trips yet. Add or edit a trip and choose one of your saved visas.
                </p>
              ) : (
                <ul className="simple-list">
                  {data.visaUsage.map((usage) => (
                    <li key={usage.id} className="simple-list-row">
                      <div>
                        <strong>{usage.destinationCountry}</strong>
                        <span className="row-sub">
                          {formatDate(usage.entryDate)}
                          {usage.exitDate ? ` – ${formatDate(usage.exitDate)}` : ' · ongoing'} ·{' '}
                          {usage.visa.title}
                        </span>
                      </div>
                      <span className="pill pill-muted">Expires {formatDate(usage.visa.expiryDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card stack-card" aria-labelledby="renewals-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Renewal log</p>
                <h2 id="renewals-heading">Visa renewals</h2>
              </div>
            </div>
            {data.renewalLogs.length === 0 ? (
              <p className="muted-text">
                No visa renewals logged yet. When you edit a visa and change its expiry date, the app
                adds a renewal entry here.
              </p>
            ) : (
              <ul className="timeline-list">
                {data.renewalLogs.map((entry) => (
                  <li key={entry.id} className="timeline-item">
                    <span className="timeline-dot" aria-hidden="true" />
                    <div>
                      <strong>{entry.visaTitle}</strong>
                      <span className="row-sub">
                        Expiry changed from {formatDate(entry.previousExpiryDate)} to{' '}
                        {formatDate(entry.newExpiryDate)}
                      </span>
                      {entry.note && <p className="timeline-note">{entry.note}</p>}
                      <span className="timeline-date">Logged {formatDateTime(entry.renewedAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this trip?"
        message={
          deleteTarget
            ? `Remove the trip to ${deleteTarget.destinationCountry} (${formatDate(deleteTarget.entryDate)}) from your travel history? The linked visa document will stay.`
            : ''
        }
        confirmLabel="Delete trip"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
