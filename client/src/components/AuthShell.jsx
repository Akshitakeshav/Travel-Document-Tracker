import { Link } from 'react-router-dom';

const HIGHLIGHTS = [
  'Passport numbers and uploaded files are encrypted before storage.',
  'Email reminders at 90, 60 and 30 days — or your own schedule.',
  'Overstay checks from entry date, permitted stay and visa expiry.',
];

export default function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="auth-page">
      <aside className="auth-hero" aria-label="About the app">
        <Link to="/login" className="brand brand-light">
          <span className="brand-mark" aria-hidden="true">
            SV
          </span>
          <span className="brand-copy">
            <span className="brand-name">Smart Visa</span>
            <span className="brand-sub">Travel Document Tracker</span>
          </span>
        </Link>
        <div className="auth-hero-copy">
          <p className="eyebrow eyebrow-light">Calm travel planning</p>
          <h2>Every document. Every deadline. One calm place.</h2>
          <p>
            Keep passports, visas, insurance and vaccination records together. Know what expires
            next before it becomes a problem.
          </p>
          <ul className="auth-highlights">
            {HIGHLIGHTS.map((item) => (
              <li key={item}>
                <span className="highlight-dot" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="auth-hero-foot">Made for careful travellers.</p>
      </aside>

      <section className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {description && <p className="auth-description">{description}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </section>
    </div>
  );
}
