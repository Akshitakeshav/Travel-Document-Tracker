import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="not-found-page" id="main-content">
      <div className="not-found-card">
        <p className="eyebrow">404</p>
        <h1>This page does not exist</h1>
        <p>The link may be old, or the address may have a small mistake.</p>
        <div className="form-actions">
          <Link to="/dashboard" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link to="/login" className="btn btn-secondary">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
