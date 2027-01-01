import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import { createQuery, listMyQueries } from '../api/support.js';
import PageHeader from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../components/StateBlock.jsx';
import { SUPPORT_CATEGORY_OPTIONS, formatDateTime } from '../utils/format.js';

const EMPTY_QUERY = { subject: '', category: 'documents', message: '' };

export default function SupportPage() {
  const [queries, setQueries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_QUERY);
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQueries(await listMyQueries());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your support queries.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openForm() {
    setShowForm(true);
    setFormError('');
    setSuccess('');
  }

  function closeForm() {
    setShowForm(false);
    setForm(EMPTY_QUERY);
    setFormError('');
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccess('');
    if (form.subject.trim().length < 3) {
      setFormError('Enter a subject of at least 3 characters.');
      return;
    }
    if (form.message.trim().length < 5) {
      setFormError('Enter a message of at least 5 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createQuery({
        subject: form.subject.trim(),
        category: form.category,
        message: form.message.trim(),
      });
      setQueries((previous) => [created, ...previous]);
      setForm(EMPTY_QUERY);
      setShowForm(false);
      setSuccess('Your support query was sent. An administrator will reply here.');
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Could not send your support query.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Support"
        title="Help and support queries"
        description="Ask a question about your account, documents or reminders. Replies from an administrator appear on this page."
        actions={
          <button type="button" className="btn btn-primary" onClick={openForm}>
            New query
          </button>
        }
      />

      <Notice type="success">{success}</Notice>

      {showForm && (
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <div className="section-heading">
            <div>
              <p className="eyebrow">New query</p>
              <h2>How can we help?</h2>
            </div>
          </div>
          <Notice type="error">{formError}</Notice>

          <div className="form-grid two">
            <div className="field">
              <label htmlFor="support-subject">Subject</label>
              <input
                id="support-subject"
                name="subject"
                type="text"
                placeholder="A short summary of your question"
                value={form.subject}
                onChange={handleChange}
                maxLength={120}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="support-category">Category</label>
              <select id="support-category" name="category" value={form.category} onChange={handleChange}>
                {SUPPORT_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="support-message">Message</label>
            <textarea
              id="support-message"
              name="message"
              rows="5"
              placeholder="Describe the issue. Do not include your full passport or document number."
              value={form.message}
              onChange={handleChange}
              maxLength={3000}
              required
            />
            <span className="field-hint">Up to 3000 characters. Never share full document numbers.</span>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send query'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={submitting}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <LoadingState label="Loading your support queries…" />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && queries.length === 0 && (
        <EmptyState
          title="No support queries yet"
          message="When you send a question, it will appear here together with the administrator's reply."
          action={
            <button type="button" className="btn btn-primary" onClick={openForm}>
              Send a support query
            </button>
          }
        />
      )}

      {!loading && !error && queries.length > 0 && (
        <div className="support-list">
          {queries.map((query) => (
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
              <p className="support-message">{query.message}</p>
              {query.reply ? (
                <div className="reply-box">
                  <p className="eyebrow">Reply from support</p>
                  <p>{query.reply.message}</p>
                  <span className="reply-meta">
                    {query.reply.repliedBy?.name ? `${query.reply.repliedBy.name} · ` : ''}
                    {formatDateTime(query.reply.repliedAt)}
                  </span>
                </div>
              ) : (
                <p className="muted-text small-text">
                  No reply yet. An administrator will answer your query here.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
