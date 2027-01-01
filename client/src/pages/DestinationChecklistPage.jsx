import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import { downloadChecklistPdf, getDestination, listDestinations } from '../api/destinations.js';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import { downloadBlob, formatDate, formatDateTime } from '../utils/format.js';

export default function DestinationChecklistPage() {
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [checked, setChecked] = useState(() => new Set());
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await listDestinations();
      setDestinations(list);
      setSelectedId((previous) => {
        if (list.some((item) => item.id === previous)) return previous;
        return list[0]?.id || '';
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load destination checklists.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadDetail = useCallback(async () => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    setDetailError('');
    setDownloadError('');
    setChecked(new Set());
    setDetail(null);
    try {
      setDetail(await getDestination(selectedId));
    } catch (requestError) {
      setDetailError(getErrorMessage(requestError, 'Could not load this checklist.'));
    } finally {
      setDetailLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  function toggleItem(itemId) {
    setChecked((previous) => {
      const next = new Set(previous);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  async function handleDownload() {
    if (!detail) return;
    setDownloading(true);
    setDownloadError('');
    try {
      const response = await downloadChecklistPdf(detail.destination.id);
      const slug =
        detail.destination.country
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'destination';
      downloadBlob(response.data, `destination-checklist-${slug}.pdf`);
    } catch (requestError) {
      setDownloadError(getErrorMessage(requestError, 'Could not download the checklist PDF.'));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Destination checklist"
        title="Know what to prepare before you go"
        description="Requirements are entered by an administrator. The app does not invent visa rules. Confirm final rules with official authorities before travel."
      />

      {loading && <LoadingState label="Loading destinations…" />}
      {!loading && error && <ErrorState message={error} onRetry={loadList} />}

      {!loading && !error && destinations.length === 0 && (
        <EmptyState
          title="No destination checklists yet"
          message="An administrator has not added destination requirements. Check back later."
        />
      )}

      {!loading && !error && destinations.length > 0 && (
        <div className="checklist-layout">
          <aside className="card destination-picker" aria-label="Choose a destination">
            <p className="eyebrow">Destinations</p>
            <h2>Choose a country</h2>
            <div className="destination-list">
              {destinations.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`destination-option${item.id === selectedId ? ' active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                  aria-pressed={item.id === selectedId}
                >
                  <span>{item.country}</span>
                  <small>
                    {item.itemCount} item{item.itemCount === 1 ? '' : 's'}
                  </small>
                </button>
              ))}
            </div>
          </aside>

          <div className="checklist-main">
            {detailLoading && <LoadingState label="Loading checklist…" />}
            {!detailLoading && detailError && <ErrorState message={detailError} onRetry={loadDetail} />}

            {!detailLoading && !detailError && detail && (
              <>
                <section className="card checklist-card">
                  <div className="section-heading checklist-head">
                    <div>
                      <p className="eyebrow">Admin-entered checklist</p>
                      <h2>{detail.destination.country}</h2>
                      <p className="muted-text small-text">
                        Last updated {formatDateTime(detail.destination.updatedAt)}
                        {detail.destination.updatedBy ? ` by ${detail.destination.updatedBy}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleDownload}
                      disabled={downloading}
                    >
                      {downloading ? 'Preparing PDF…' : 'Download checklist PDF'}
                    </button>
                  </div>

                  <Notice type="error">{downloadError}</Notice>

                  {detail.destination.notes && (
                    <div className="notes-callout">
                      <p className="eyebrow">Destination notes</p>
                      <p>{detail.destination.notes}</p>
                    </div>
                  )}

                  <div className="checklist-items">
                    {detail.destination.items.map((item, index) => (
                      <label className="checklist-item" key={item.id} htmlFor={`check-${item.id}`}>
                        <input
                          id={`check-${item.id}`}
                          type="checkbox"
                          checked={checked.has(item.id)}
                          onChange={() => toggleItem(item.id)}
                        />
                        <span className="checklist-copy">
                          <span className="checklist-label">
                            {index + 1}. {item.label}
                            <span className={`pill ${item.required ? 'pill-orange' : 'pill-green'}`}>
                              {item.required ? 'Required' : 'Optional'}
                            </span>
                          </span>
                          {item.details && <span className="checklist-details">{item.details}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="field-hint checklist-hint">
                    Tick items as you prepare. Ticks stay on this screen only and are not saved. The PDF
                    includes the admin-entered items with blank checkboxes.
                  </p>
                </section>

                <section className="card stack-card" aria-labelledby="matching-documents-heading">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Your folder</p>
                      <h2 id="matching-documents-heading">Saved documents for {detail.destination.country}</h2>
                    </div>
                  </div>
                  {detail.myDocuments.length === 0 ? (
                    <p className="muted-text">
                      No saved documents match this destination. Add a document and set its country or
                      destination to {detail.destination.country} to see it here.
                    </p>
                  ) : (
                    <ul className="simple-list">
                      {detail.myDocuments.map((document) => (
                        <li key={document.id} className="simple-list-row">
                          <div>
                            <strong>{document.title}</strong>
                            <span className="row-sub">
                              {document.typeLabel} · {document.numberMasked} · Expires{' '}
                              {formatDate(document.expiryDate)}
                            </span>
                          </div>
                          <StatusBadge status={document.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
