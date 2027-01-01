import { useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import PageHeader from '../components/PageHeader.jsx';
import { Notice } from '../components/StateBlock.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate } from '../utils/format.js';

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export default function ProfilePage() {
  const { user, updateProfile, changePassword } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    if (name.trim().length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateProfile({ name: name.trim() });
      setName(updated.name);
      setProfileSuccess('Profile updated.');
    } catch (requestError) {
      setProfileError(getErrorMessage(requestError, 'Could not update your profile.'));
    } finally {
      setSavingProfile(false);
    }
  }

  function handlePasswordChange(event) {
    const { name: field, value } = event.target;
    setPasswords((previous) => ({ ...previous, [field]: value }));
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    if (!passwords.currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (!PASSWORD_PATTERN.test(passwords.newPassword)) {
      setPasswordError('New password must be 8–72 characters with at least one letter and one number.');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    if (passwords.newPassword === passwords.currentPassword) {
      setPasswordError('New password must be different from the current password.');
      return;
    }
    setSavingPassword(true);
    try {
      const result = await changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSuccess(result.message || 'Password updated.');
    } catch (requestError) {
      setPasswordError(getErrorMessage(requestError, 'Could not update your password.'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Profile"
        title="Your account"
        description="Update your name or password. Your email address is used for sign in and reminder emails."
      />

      <div className="profile-grid">
        <form className="card form-card" onSubmit={handleProfileSubmit} noValidate>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Personal details</p>
              <h2>Profile information</h2>
            </div>
            <span className="pill pill-green">{user?.role === 'admin' ? 'Administrator' : 'Traveller'}</span>
          </div>

          <Notice type="error">{profileError}</Notice>
          <Notice type="success">{profileSuccess}</Notice>

          <div className="field">
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              autoComplete="name"
              required
            />
          </div>

          <dl className="meta-list">
            <div>
              <dt>Email address</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd>{user?.role === 'admin' ? 'Administrator' : 'Traveller'}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{formatDate(user?.createdAt)}</dd>
            </div>
          </dl>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>

        <form className="card form-card" onSubmit={handlePasswordSubmit} noValidate>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Security</p>
              <h2>Change password</h2>
            </div>
          </div>

          <Notice type="error">{passwordError}</Notice>
          <Notice type="success">{passwordSuccess}</Notice>

          <div className="field">
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={handlePasswordChange}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={handlePasswordChange}
              aria-describedby="new-password-hint"
              required
            />
            <span id="new-password-hint" className="field-hint">
              8–72 characters with at least one letter and one number.
            </span>
          </div>
          <div className="field">
            <label htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={passwords.confirmPassword}
              onChange={handlePasswordChange}
              required
            />
          </div>
          <p className="field-hint">
            Changing your password signs out your other sessions. This session stays signed in.
          </p>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={savingPassword}>
              {savingPassword ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
