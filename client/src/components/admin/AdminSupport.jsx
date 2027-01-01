import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { listAdminSupport, replyAdminSupport } from '../../api/admin.js';
import { EmptyState, ErrorState, LoadingState, Notice } from '../StateBlock.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function AdminSupport() {
  const [queries, setQueries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQueries(await listAdminSupport(statusFilter));
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load support queries.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleReply(query) {
    setActionError('');
    setSuccess('');
    const message = (drafts[query.id] ?? query.reply?.message ?? '').trim();
    if (message.length < 2) {
      setActionError('Write a reply before sending it.');
      return;
    }
    setSavingId(query.id);
    try {
      await replyAdminSupport(query.id, message);
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[query.id];
        return next;
      });
      setSuccess(`Reply saved for "${query.subject}".`);
      await load();
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Could not save the reply.'));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Support inbox</p>
          <h2>User queries</h2>
          <p className="muted-text small-text">
            Reply to traveller questions. Users see your reply and name on their Support page.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      <Notice type="error">{actionError}</Notice>
      <Notice type="success">{success}</Notice>

      <section className="card filter-card filter-card-single" aria-label="Filter support queries">
        <div className="field">
          <label htmlFor="admin-support-status">Query status</label>
          <select
            id="admin-support-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All queries</option>
            <option value="open">Open</option>
            <option value="answered">Answered</option>
          </select>
        </div>
      </section>

      {loading && <LoadingState label="Loading support queries…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && queries.length === 0 && (
        <EmptyState
          title="No support queries found"
          message={
            statusFilter
              ? 'No queries match this status. Try another filter.'
              : 'When a traveller sends a support query, it will appear here for a reply.'
          }
        />
      )}

      {!loading && !error && queries.length > 0 && (
        <div className="support-list">
          {queries.map((query) => {
            const replyValue = drafts[query.id] ?? query.reply?.message ?? '';
            const busy = savingId === query.id;
            return (
              <article className="card support-card" key={query.id}>
                <div className="support-head">
                  <div className="chip-row">
                    <span className={`pill ${query.status === 'answered' ? 'pill-green' : 'pill-orange'}`}>
                      {query.status === 'answered' ? 'Answered' : 'Open'}
                    </span>
                    <span className="pill pill-muted">{query.categoryLabel}</span>
                  </div>
                  <span className="muted-text small-text">Sent {formatDateTime(query.createdAt)}</span>
                </div>

                <h2>{query.subject}</h2>
                <p className="support-sender">
                  {query.user?.name || 'Unknown user'} · {query.user?.email || 'No email'}
                </p>
                <p className="support-message">{query.message}</p>

                {query.reply && (
                  <div className="reply-box">
                    <p className="eyebrow">Current reply</p>
                    <p>{query.reply.message}</p>
                    <span className="reply-meta">
                      {query.reply.repliedBy?.name || 'Administrator'} · {formatDateTime(query.reply.repliedAt)}
                    </span>
                  </div>
                )}

                <div className="field">
                  <label htmlFor={`reply-${query.id}`}>
                    {query.reply ? 'Update reply' : 'Write a reply'}
                  </label>
                  <textarea
                    id={`reply-${query.id}`}
                    rows="3"
                    placeholder="Write a clear, helpful answer for the traveller…"
                    value={replyValue}
                    onChange={(event) =>
                      setDrafts((previous) => ({ ...previous, [query.id]: event.target.value }))
                    }
                    maxLength={3000}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleReply(query)}
                    disabled={busy}
                  >
                    {busy ? 'Saving…' : query.reply ? 'Update reply' : 'Send reply'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
