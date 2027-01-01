import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import { deleteDocument, downloadDocumentFile, listDocuments } from '../api/documents.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import OverstayNotice from '../components/OverstayNotice.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import {
  DOCUMENT_TYPE_OPTIONS,
  STATUS_LABELS,
  downloadBlob,
  expiryHint,
  formatDate,
  formatFileSize,
} from '../utils/format.js';

const EMPTY_FILTERS = { search: '', type: '', status: '' };

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [actionError, setActionError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDocuments(await listDocuments());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your documents.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleDocuments = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    return documents.filter((document) => {
      if (filters.type && document.type !== filters.type) return false;
      if (filters.status && document.status !== filters.status) return false;
      if (!term) return true;
      return [document.title, document.country, document.numberMasked, document.typeLabel]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term));
    });
  }, [documents, filters]);

  const hasFilters = Boolean(filters.search.trim() || filters.type || filters.status);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((previous) => ({ ...previous, [name]: value }));
  }

  async function handleDownload(document) {
    setActionError('');
    setDownloadingId(document.id);
    try {
      const response = await downloadDocumentFile(document.id);
      downloadBlob(response.data, document.file?.filename || 'document');
    } catch (requestError) {
      setActionError(
        getErrorMessage(requestError, 'Could not download the file. It may be missing from storage.')
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteDocument(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (requestError) {
      setDeleteTarget(null);
      setActionError(getErrorMessage(requestError, 'Could not delete the document.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Documents"
        title="Your travel documents"
        description="Passports, visas, insurance and vaccination records. Numbers are masked; files are encrypted."
        actions={
          <Link to="/documents/new" className="btn btn-primary">
            Add document
          </Link>
        }
      />

      <Notice type="error">{actionError}</Notice>

      {!loading && !error && documents.length > 0 && (
        <section className="card filter-card" aria-label="Filter documents">
          <div className="field">
            <label htmlFor="document-search">Search</label>
            <input
              id="document-search"
              name="search"
              type="search"
              placeholder="Title, country or last 4 digits"
              value={filters.search}
              onChange={updateFilter}
            />
          </div>
          <div className="field">
            <label htmlFor="document-type-filter">Type</label>
            <select id="document-type-filter" name="type" value={filters.type} onChange={updateFilter}>
              <option value="">All types</option>
              {DOCUMENT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="document-status-filter">Status</label>
            <select id="document-status-filter" name="status" value={filters.status} onChange={updateFilter}>
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {loading && <LoadingState label="Loading your documents…" />}

      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && documents.length === 0 && (
        <EmptyState
          title="No documents yet"
          message="Add your first record. You can upload a PDF, JPG or PNG up to 5 MB, or save the details without a file."
          action={
            <Link to="/documents/new" className="btn btn-primary">
              Add your first document
            </Link>
          }
        />
      )}

      {!loading && !error && documents.length > 0 && visibleDocuments.length === 0 && (
        <EmptyState
          title="No documents match these filters"
          message="Try a different search, type or status."
          action={
            <button type="button" className="btn btn-secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </button>
          }
        />
      )}

      {!loading && !error && visibleDocuments.length > 0 && (
        <>
          <p className="result-count" role="status">
            Showing {visibleDocuments.length} of {documents.length} document
            {documents.length === 1 ? '' : 's'}
          </p>
          <div className="doc-grid">
            {visibleDocuments.map((document) => (
              <article className="card doc-card" key={document.id}>
                <div className="doc-card-top">
                  <span className={`type-pill type-${document.type}`}>{document.typeLabel}</span>
                  <StatusBadge status={document.status} />
                </div>

                <div>
                  <h2 className="doc-title">{document.title}</h2>
                  <p className="doc-sub">
                    {document.country || 'No country added'} <span aria-hidden="true">·</span>{' '}
                    {document.numberMasked}
                  </p>
                </div>

                <dl className="meta-list">
                  <div>
                    <dt>Expires</dt>
                    <dd>
                      {formatDate(document.expiryDate)}{' '}
                      <span className={`hint hint-${document.status}`}>
                        ({expiryHint(document.daysUntilExpiry)})
                      </span>
                    </dd>
                  </div>
                  {document.type === 'visa' && document.entryDate && (
                    <div>
                      <dt>Entry date</dt>
                      <dd>{formatDate(document.entryDate)}</dd>
                    </div>
                  )}
                  {document.type === 'visa' && document.permittedStayDays && (
                    <div>
                      <dt>Permitted stay</dt>
                      <dd>{document.permittedStayDays} days</dd>
                    </div>
                  )}
                  {document.file && (
                    <div>
                      <dt>File</dt>
                      <dd>
                        {document.file.filename} ({formatFileSize(document.file.size)})
                      </dd>
                    </div>
                  )}
                  {document.renewalLog.length > 0 && (
                    <div>
                      <dt>Renewals</dt>
                      <dd>
                        {document.renewalLog.length} renewal
                        {document.renewalLog.length === 1 ? '' : 's'} logged
                      </dd>
                    </div>
                  )}
                </dl>

                {document.notes && <p className="doc-notes">{document.notes}</p>}

                <OverstayNotice overstay={document.overstay} compact />

                <div className="doc-actions">
                  {document.file && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDownload(document)}
                      disabled={downloadingId === document.id}
                    >
                      {downloadingId === document.id ? 'Downloading…' : 'Download file'}
                    </button>
                  )}
                  <Link to={`/documents/${document.id}/edit`} className="btn btn-secondary btn-sm">
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => setDeleteTarget(document)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this document?"
        message={
          deleteTarget
            ? `"${deleteTarget.title}" and its stored file will be removed. Linked trips will stay, but their visa link will be cleared. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete document"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
