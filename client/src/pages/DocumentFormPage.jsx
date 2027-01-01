import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import { createDocument, getDocument, updateDocument } from '../api/documents.js';
import OverstayNotice from '../components/OverstayNotice.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import {
  DOCUMENT_TYPE_OPTIONS,
  formatFileSize,
  toDateInput,
} from '../utils/format.js';

const EMPTY_FORM = {
  type: 'passport',
  title: '',
  documentNumber: '',
  country: '',
  issueDate: '',
  expiryDate: '',
  entryDate: '',
  permittedStayDays: '',
  notes: '',
  renewalNote: '',
};

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export default function DocumentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [existing, setExisting] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [removeFile, setRemoveFile] = useState(false);
  const fileInputRef = useRef(null);

  const loadDocument = useCallback(async () => {
    if (!isEdit) return;
    setLoading(true);
    setLoadError('');
    try {
      const document = await getDocument(id);
      setExisting(document);
      setForm({
        type: document.type,
        title: document.title,
        documentNumber: '',
        country: document.country || '',
        issueDate: toDateInput(document.issueDate),
        expiryDate: toDateInput(document.expiryDate),
        entryDate: toDateInput(document.entryDate),
        permittedStayDays: document.permittedStayDays ? String(document.permittedStayDays) : '',
        notes: document.notes || '',
        renewalNote: '',
      });
      setFile(null);
      setRemoveFile(false);
      setFileError('');
      setError('');
    } catch (requestError) {
      setLoadError(getErrorMessage(requestError, 'Could not load this document.'));
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    if (isEdit) {
      loadDocument();
    } else {
      setForm(EMPTY_FORM);
      setExisting(null);
      setError('');
      setFile(null);
      setFileError('');
      setRemoveFile(false);
    }
  }, [isEdit, loadDocument]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function handleFileChange(event) {
    const selected = event.target.files?.[0] || null;
    setFileError('');
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_FILE_TYPES.includes(selected.type)) {
      setFileError('Choose a PDF, JPG or PNG file.');
      setFile(null);
      event.target.value = '';
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setFileError('File is too large. The maximum size is 5 MB.');
      setFile(null);
      event.target.value = '';
      return;
    }
    setFile(selected);
    setRemoveFile(false);
  }

  function clearSelectedFile() {
    setFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validateForm() {
    if (form.title.trim().length < 2) return 'Enter a title of at least 2 characters.';
    if (!isEdit && form.documentNumber.trim().length < 2) return 'Enter the document number.';
    if (form.documentNumber.trim() && !/^[A-Za-z0-9][A-Za-z0-9\-/ ]*$/.test(form.documentNumber.trim())) {
      return 'Document number can use letters, numbers, spaces, hyphens or slashes only.';
    }
    if (!form.issueDate || !form.expiryDate) return 'Enter both the issue date and expiry date.';
    if (form.expiryDate < form.issueDate) return 'Expiry date must be on or after the issue date.';
    if (form.type === 'visa') {
      if (form.entryDate && form.entryDate > form.expiryDate) {
        return 'Entry date cannot be after the visa expiry date.';
      }
      if (form.permittedStayDays !== '') {
        const days = Number(form.permittedStayDays);
        if (!Number.isInteger(days) || days < 1 || days > 3650) {
          return 'Permitted stay must be a whole number between 1 and 3650 days.';
        }
      }
    }
    if (fileError) return fileError;
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = new FormData();
    payload.append('type', form.type);
    payload.append('title', form.title.trim());
    if (!isEdit || form.documentNumber.trim()) {
      payload.append('documentNumber', form.documentNumber.trim());
    }
    payload.append('country', form.country.trim());
    payload.append('issueDate', form.issueDate);
    payload.append('expiryDate', form.expiryDate);
    payload.append('notes', form.notes.trim());

    if (form.type === 'visa') {
      if (isEdit) {
        payload.append('entryDate', form.entryDate || '');
        payload.append('permittedStayDays', form.permittedStayDays === '' ? '' : String(Number(form.permittedStayDays)));
        if (form.renewalNote.trim()) payload.append('renewalNote', form.renewalNote.trim());
      } else {
        if (form.entryDate) payload.append('entryDate', form.entryDate);
        if (form.permittedStayDays !== '') {
          payload.append('permittedStayDays', String(Number(form.permittedStayDays)));
        }
      }
    }

    if (isEdit) payload.append('removeFile', removeFile && !file ? 'true' : 'false');
    if (file) payload.append('file', file);

    setSubmitting(true);
    try {
      if (isEdit) await updateDocument(id, payload);
      else await createDocument(payload);
      navigate('/documents');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not save the document. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={isEdit ? 'Edit document' : 'New document'}
        title={isEdit ? 'Edit document details' : 'Add a travel document'}
        description={
          isEdit
            ? 'Update dates, notes or the attachment. The saved document number stays hidden until you replace it.'
            : 'Save a passport, visa, insurance policy or vaccination record with an optional encrypted file.'
        }
        actions={
          <Link to="/documents" className="btn btn-secondary">
            Back to documents
          </Link>
        }
      />

      {loading && <LoadingState label="Loading document…" />}
      {!loading && loadError && <ErrorState message={loadError} onRetry={loadDocument} />}

      {!loading && !loadError && (
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <Notice type="error">{error}</Notice>
          {existing?.overstay && <OverstayNotice overstay={existing.overstay} />}

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="doc-type">Document type</label>
              <select id="doc-type" name="type" value={form.type} onChange={handleChange} required>
                {DOCUMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="doc-title">Title</label>
              <input
                id="doc-title"
                name="title"
                type="text"
                placeholder="e.g. Indian passport"
                value={form.title}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>
          </div>

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="doc-number">Document number</label>
              <input
                id="doc-number"
                name="documentNumber"
                type="text"
                placeholder={isEdit ? `Leave blank to keep ${existing?.numberMasked || 'current number'}` : 'e.g. P1234567'}
                value={form.documentNumber}
                onChange={handleChange}
                autoComplete="off"
                maxLength={60}
                required={!isEdit}
                aria-describedby="doc-number-hint"
              />
              <span id="doc-number-hint" className="field-hint">
                {isEdit
                  ? 'The saved number is hidden for security. Enter a new number only to replace it.'
                  : 'Encrypted before storage. Other screens show only the last 4 characters.'}
              </span>
            </div>
            <div className="field">
              <label htmlFor="doc-country">Country or destination</label>
              <input
                id="doc-country"
                name="country"
                type="text"
                placeholder="e.g. France"
                value={form.country}
                onChange={handleChange}
                maxLength={80}
                aria-describedby="doc-country-hint"
              />
              <span id="doc-country-hint" className="field-hint">
                Used to show your matching documents on destination checklists.
              </span>
            </div>
          </div>

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="doc-issue">Issue date</label>
              <input
                id="doc-issue"
                name="issueDate"
                type="date"
                value={form.issueDate}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="doc-expiry">Expiry date</label>
              <input
                id="doc-expiry"
                name="expiryDate"
                type="date"
                value={form.expiryDate}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {form.type === 'visa' && (
            <fieldset className="form-fieldset">
              <legend>Visa stay details</legend>
              <p className="fieldset-hint">
                Optional. When an entry date is present, the app checks your permitted stay and visa
                expiry for an overstay warning. The entry day counts as day 1.
              </p>
              <div className="form-grid three">
                <div className="field">
                  <label htmlFor="doc-entry">Entry date</label>
                  <input
                    id="doc-entry"
                    name="entryDate"
                    type="date"
                    value={form.entryDate}
                    onChange={handleChange}
                  />
                </div>
                <div className="field">
                  <label htmlFor="doc-stay">Permitted stay (days)</label>
                  <input
                    id="doc-stay"
                    name="permittedStayDays"
                    type="number"
                    min="1"
                    max="3650"
                    step="1"
                    placeholder="e.g. 30"
                    value={form.permittedStayDays}
                    onChange={handleChange}
                  />
                </div>
                {isEdit && (
                  <div className="field">
                    <label htmlFor="doc-renewal-note">Renewal note</label>
                    <input
                      id="doc-renewal-note"
                      name="renewalNote"
                      type="text"
                      placeholder="Optional note for the renewal log"
                      value={form.renewalNote}
                      onChange={handleChange}
                      maxLength={500}
                    />
                  </div>
                )}
              </div>
              {isEdit && (
                <p className="fieldset-hint">
                  Changing the expiry date adds an entry to the renewal log shown in Travel History.
                </p>
              )}
            </fieldset>
          )}

          <div className="field">
            <label htmlFor="doc-notes">Notes</label>
            <textarea
              id="doc-notes"
              name="notes"
              rows="3"
              placeholder="Optional details, such as where the original is kept."
              value={form.notes}
              onChange={handleChange}
              maxLength={1000}
            />
          </div>

          <div className="field">
            <label htmlFor="doc-file">Attachment (optional)</label>
            <input
              id="doc-file"
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFileChange}
              aria-describedby="doc-file-hint"
            />
            <span id="doc-file-hint" className="field-hint">
              PDF, JPG or PNG. Maximum 5 MB. The file is encrypted before it is stored.
            </span>

            {existing?.file && !file && (
              <div className="file-current">
                <span>
                  {removeFile
                    ? `"${existing.file.filename}" will be removed when you save.`
                    : `Current file: ${existing.file.filename} (${formatFileSize(existing.file.size)})`}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setRemoveFile((value) => !value)}
                >
                  {removeFile ? 'Keep current file' : 'Remove current file'}
                </button>
              </div>
            )}

            {file && (
              <div className="file-current">
                <span>
                  New file: {file.name} ({formatFileSize(file.size)})
                  {existing?.file ? ' — replaces the current file on save.' : ''}
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearSelectedFile}>
                  Clear selection
                </button>
              </div>
            )}

            <Notice type="error">{fileError}</Notice>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add document'}
            </button>
            <Link to="/documents" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
