import { useCallback, useEffect, useMemo, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { listAdminUsers, updateAdminUser } from '../../api/admin.js';
import ConfirmDialog from '../ConfirmDialog.jsx';
import { EmptyState, ErrorState, LoadingState, Notice } from '../StateBlock.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatDateTime } from '../../utils/format.js';

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setUsers(await listAdminUsers());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter && user.role !== roleFilter) return false;
      if (statusFilter === 'active' && !user.isActive) return false;
      if (statusFilter === 'inactive' && user.isActive) return false;
      if (!term) return true;
      return user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term);
    });
  }, [users, search, roleFilter, statusFilter]);

  const onlineCount = users.filter((user) => user.isOnline).length;
  const enabledCount = users.filter((user) => user.isActive).length;

  function replaceUser(updated) {
    setUsers((previous) =>
      previous.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
    );
  }

  async function changeRole(user, role) {
    if (role === user.role) return;
    setActionError('');
    setActionSuccess('');
    setPendingId(user.id);
    try {
      const updated = await updateAdminUser(user.id, { role });
      replaceUser(updated);
      setActionSuccess(`${updated.name} is now ${role === 'admin' ? 'an administrator' : 'a traveller'}.`);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Could not change the role.'));
    } finally {
      setPendingId(null);
    }
  }

  async function setActive(user, isActive) {
    setActionError('');
    setActionSuccess('');
    setPendingId(user.id);
    try {
      const updated = await updateAdminUser(user.id, { isActive });
      replaceUser(updated);
      setActionSuccess(`${updated.name} was ${isActive ? 'reactivated' : 'deactivated'}.`);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Could not update the account status.'));
    } finally {
      setPendingId(null);
      setConfirming(false);
      setDeactivateTarget(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="section-heading">
        <div>
          <p className="eyebrow">User management</p>
          <h2>Traveller and admin accounts</h2>
          <p className="muted-text small-text">
            See who is online now, when each user last signed in, roles and account status. Online means activity in the last 5 minutes (includes you). Press Refresh to update. Deactivated users cannot sign in and their existing sessions stop at once.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      <Notice type="error">{actionError}</Notice>
      <Notice type="success">{actionSuccess}</Notice>

      {!loading && !error && (
        <div className="chip-row" aria-label="User activity summary">
          <span className="pill pill-green">{onlineCount} online now</span>
          <span className="pill pill-muted">{users.length} total accounts</span>
          <span className="pill pill-muted">{enabledCount} enabled</span>
        </div>
      )}

      {!loading && !error && (
        <section className="card filter-card" aria-label="Filter users">
          <div className="field">
            <label htmlFor="admin-user-search">Search</label>
            <input
              id="admin-user-search"
              type="search"
              placeholder="Name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="admin-role-filter">Role</label>
            <select id="admin-role-filter" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="">All roles</option>
              <option value="traveller">Traveller</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="admin-status-filter">Status</label>
            <select id="admin-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </section>
      )}

      {loading && <LoadingState label="Loading users…" />}
      {!error && !loading && users.length > 0 && visibleUsers.length === 0 && (
        <EmptyState title="No users match these filters" message="Try a different search, role or status." />
      )}

      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && visibleUsers.length > 0 && (
        <section className="card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Documents</th>
                  <th scope="col">Trips</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => {
                  const isSelf = user.id === currentUser?.id;
                  const busy = pendingId === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="user-cell-title">
                          <strong>{user.name}</strong>
                          {isSelf && <span className="pill pill-muted">You</span>}
                          {user.isOnline && <span className="pill pill-green">Online now</span>}
                        </div>
                        <span className="table-sub">{user.email}</span>
                        <span className="table-sub">Joined {formatDate(user.createdAt)}</span>
                        <span className="table-sub">Last sign-in {formatDateTime(user.lastLoginAt, 'Never')}</span>
                      </td>
                      <td>
                        <select
                          className="table-select"
                          aria-label={`Role for ${user.name}`}
                          value={user.role}
                          onChange={(event) => changeRole(user, event.target.value)}
                          disabled={isSelf || busy}
                        >
                          <option value="traveller">Traveller</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        <span className={`pill ${user.isActive ? 'pill-green' : 'pill-danger'}`}>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>{user.documentCount}</td>
                      <td>{user.tripCount}</td>
                      <td>
                        {isSelf ? (
                          <span className="muted-text small-text">Managed from your profile</span>
                        ) : user.isActive ? (
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            disabled={busy}
                            onClick={() => setDeactivateTarget(user)}
                          >
                            {busy ? 'Working…' : 'Deactivate'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busy}
                            onClick={() => setActive(user, true)}
                          >
                            {busy ? 'Working…' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate this account?"
        message={
          deactivateTarget
            ? `${deactivateTarget.name} (${deactivateTarget.email}) will no longer be able to sign in. Existing sessions stop immediately. Their documents, trips and reminder records stay stored.`
            : ''
        }
        confirmLabel="Deactivate account"
        danger
        loading={confirming}
        onConfirm={async () => {
          if (!deactivateTarget) return;
          setConfirming(true);
          await setActive(deactivateTarget, false);
        }}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
