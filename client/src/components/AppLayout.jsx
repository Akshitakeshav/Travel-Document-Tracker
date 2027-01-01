import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../utils/format.js';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/documents', label: 'Documents' },
  { to: '/trips', label: 'Travel History' },
  { to: '/destinations', label: 'Destination Checklist' },
  { to: '/reminders', label: 'Reminder Settings' },
  { to: '/support', label: 'Support' },
  { to: '/profile', label: 'Profile' },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const homePath = isAdmin ? '/admin' : '/dashboard';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <aside id="app-sidebar" className={`sidebar${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <Link to={homePath} className="brand" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            SV
          </span>
          <span className="brand-copy">
            <span className="brand-name">Smart Visa</span>
            <span className="brand-sub">Travel Document Tracker</span>
          </span>
        </Link>

        <nav className="nav-list" aria-label="Pages">
          {isAdmin ? (
            <>
              <p className="nav-section-label">Administration</p>
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link nav-link-admin${isActive ? ' active' : ''}`}
              >
                <span className="nav-bullet" aria-hidden="true" />
                Admin Panel
              </NavLink>
              <p className="nav-section-label">Account</p>
              <NavLink
                to="/profile"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <span className="nav-bullet" aria-hidden="true" />
                Profile
              </NavLink>
            </>
          ) : (
            <>
              <p className="nav-section-label">Workspace</p>
              {NAV_ITEMS.slice(0, 5).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <span className="nav-bullet" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
              <p className="nav-section-label">Account</p>
              {NAV_ITEMS.slice(5).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <span className="nav-bullet" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-account">
          <div className="account-chip">
            <span className="avatar" aria-hidden="true">
              {getInitials(user?.name)}
            </span>
            <span className="account-chip-text">
              <strong>{user?.name}</strong>
              <span>{isAdmin ? 'Administrator' : 'Traveller'}</span>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sidebar-logout"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="app-column">
        <header className="mobile-bar">
          <Link to={homePath} className="brand brand-mobile">
            <span className="brand-mark" aria-hidden="true">
              SV
            </span>
            <span className="brand-name">Smart Visa</span>
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </header>

        <main id="main-content" className="app-main" tabIndex={-1}>
          <Outlet />
        </main>

        <footer className="app-footer">
          <div>
            <p className="footer-brand">Smart Visa &amp; Travel Document Tracker</p>
            <p>Your travel documents, safely organised.</p>
          </div>
          <p className="footer-note">Stored securely. Reminders sent only when you ask for them.</p>
        </footer>
      </div>
    </div>
  );
}
