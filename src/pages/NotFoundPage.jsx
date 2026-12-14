import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="auth-panel">
      <div className="auth-panel-accent" aria-hidden="true" />
      <h1 className="auth-heading">Page not found</h1>
      <p className="auth-description">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link className="auth-submit auth-link-btn" to="/">
        Go to the home page
      </Link>
    </main>
  );
}
