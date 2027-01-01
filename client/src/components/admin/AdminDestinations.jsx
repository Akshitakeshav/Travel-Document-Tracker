import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import {
  createAdminDestination,
  deleteAdminDestination,
  listAdminDestinations,
  updateAdminDestination,
} from '../../api/admin.js';
import ConfirmDialog from '../ConfirmDialog.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../StateBlock.jsx';
import { formatDateTime } from '../../utils/format.js';

const EMPTY_ITEM = { label: '', details: '', required: true };
const EMPTY_FORM = { country: '', notes: '', items: [{ ...EMPTY_ITEM }] };

export default function AdminDestinations() {
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDestinations(await listAdminDestinations());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load destination checklists.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm({ country: '', notes: '', items: [{ ...EMPTY_ITEM }] });
    setFormError('');
    setShowForm(true);
    setActionError('');
    setSuccess('');
  }

  function openEdit(destination) {
    setEditingId(destination.id);
    setForm({
      country: destination.country,
      notes: destination.notes || '',
      items:
        destination.items.length > 0
          ? destination.items.map((item) => ({
              label: item.label,
              details: item.details || '',
              required: item.required !== false,
            }))
          : [{ ...EMPTY_ITEM }],
    });
    setFormError('');
    setShowForm(true);
    setActionError('');
    setSuccess('');
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
  }

  function updateItem(index, field, value) {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function addItem() {
    setFormError('');
    if (form.items.length >= 30) {
      setFormError('Use 30 checklist items or fewer.');
      return;
    }
    setForm((previous) => ({ ...previous, items: [...previous.items, { ...EMPTY_ITEM }] }));
  }

  function removeItem(index) {
    setFormError('');
    if (form.items.length <= 1) {
      setFormError('Keep at least one checklist item.');
      return;
    }
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_item, itemIndex) => itemIndex !== index),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setActionError('');
    setSuccess('');
    if (form.country.trim().length < 2) {
      setFormError('Enter the country name.');
      return;
    }
    if (form.items.length === 0) {
      setFormError('Add at least one checklist item.');
      return;
    }
    const badIndex = form.items.findIndex((item) => item.label.trim().length < 2);
    if (badIndex !== -1) {
      setFormError(`Item ${badIndex + 1} needs a label of at least 2 characters.`);
      return;
    }

    const payload = {
      country: form.country.trim(),
      notes: form.notes.trim(),
      items: form.items.map((item) => ({
        label: item.label.trim(),
        details: item.details.trim(),
        required: Boolean(item.required),
      })),
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateAdminDestination(editingId, payload);
        setSuccess(`Checklist for ${payload.country} updated.`);
      } else {
        await createAdminDestination(payload);
        setSuccess(`Checklist for ${payload.country} added.`);
      }
      closeForm();
      await load();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Could not save the destination checklist.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError('');
    setSuccess('');
    try {
      await deleteAdminDestination(deleteTarget.id);
      setSuccess(`Checklist for ${deleteTarget.country} deleted.`);
      setDeleteTarget(null);
      await load();
    } catch (requestError) {
      setDeleteTarget(null);
      setActionError(getErrorMessage(requestError, 'Could not delete the destination checklist.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Destination requirements</p>
          <h2>Admin-entered checklists</h2>
          <p className="muted-text small-text">
            Enter requirements from official sources only. The app never generates visa rules. Users see
            exactly what you save here.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          Add destination
        </button>
      </div>

      <Notice type="error">{actionError}</Notice>
      <Notice type="success">{success}</Notice>

      {showForm && (
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{editingId ? 'Edit destination' : 'New destination'}</p>
              <h2>{editingId ? 'Update checklist requirements' : 'Add a destination checklist'}</h2>
            </div>
          </div>

          <Notice type="error">{formError}</Notice>

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="destination-country">Country</label>
              <input
                id="destination-country"
                type="text"
                placeholder="e.g. Japan"
                value={form.country}
                onChange={(event) => setForm((previous) => ({ ...previous, country: event.target.value }))}
                maxLength={80}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="destination-notes">Destination notes (optional)</label>
              <input
                id="destination-notes"
                type="text"
                placeholder="Source or general note shown at the top"
                value={form.notes}
                onChange={(event) => setForm((previous) => ({ ...previous, notes: event.target.value }))}
                maxLength={2000}
              />
            </div>
          </div>

          <div className="items-editor">
            <div className="section-heading">
              <div>
                <span className="label-text">Checklist items</span>
                <p className="field-hint">Add 1 to 30 items. Mark each item as required or optional.</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
                Add item
              </button>
            </div>

            {form.items.map((item, index) => (
              <div className="destination-item-row" key={index}>
                <div className="field">
                  <label htmlFor={`destination-item-label-${index}`}>Item {index + 1} label</label>
                  <input
                    id={`destination-item-label-${index}`}
                    type="text"
                    placeholder="e.g. Passport valid for six months"
                    value={item.label}
                    onChange={(event) => updateItem(index, 'label', event.target.value)}
                    maxLength={150}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor={`destination-item-details-${index}`}>Details (optional)</label>
                  <input
                    id={`destination-item-details-${index}`}
                    type="text"
                    placeholder="Extra instruction from the official source"
                    value={item.details}
                    onChange={(event) => updateItem(index, 'details', event.target.value)}
                    maxLength={500}
                  />
                </div>
                <div className="item-row-controls">
                  <label className="checkbox-inline" htmlFor={`destination-item-required-${index}`}>
                    <input
                      id={`destination-item-required-${index}`}
                      type="checkbox"
                      checked={item.required}
                      onChange={(event) => updateItem(index, 'required', event.target.checked)}
                    />
                    Required
                  </label>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => removeItem(index)}
                    aria-label={`Remove checklist item ${index + 1}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save checklist' : 'Add checklist'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <LoadingState label="Loading destination checklists…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && destinations.length === 0 && (
        <EmptyState
          title="No destination checklists yet"
          message="Add a destination and enter the exact requirements yourself. Travellers will only see what you save here."
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Add the first destination
            </button>
          }
        />
      )}

      {!loading && !error && destinations.length > 0 && (
        <div className="destination-admin-grid">
          {destinations.map((destination) => (
            <article className="card stack-card" key={destination.id}>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Destination checklist</p>
                  <h2>{destination.country}</h2>
                  <p className="muted-text small-text">
                    Updated {formatDateTime(destination.updatedAt)}
                    {destination.updatedBy ? ` by ${destination.updatedBy}` : ''}
                  </p>
                </div>
                <span className="pill pill-muted">
                  {destination.items.length} item{destination.items.length === 1 ? '' : 's'}
                </span>
              </div>
              {destination.notes && <p className="muted-text">{destination.notes}</p>}
              <ol className="admin-destination-items">
                {destination.items.map((item) => (
                  <li key={item.id}>
                    <span>{item.label}</span>
                    <span className={`pill ${item.required ? 'pill-orange' : 'pill-green'}`}>
                      {item.required ? 'Required' : 'Optional'}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(destination)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => setDeleteTarget(destination)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this destination checklist?"
        message={
          deleteTarget
            ? `The checklist for ${deleteTarget.country} will be removed for all travellers. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete checklist"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
