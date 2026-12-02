
import { Outlet } from 'react-router-dom';
import CampuDinksLogo from './CampuDinksLogo';

export default function PublicLayout() {
  return (
    <div className="auth-shell">
      <aside className="auth-visual">
        <div className="auth-visual-brand">
          <CampuDinksLogo
            subtitle="Pickleball Court Reservation & Rental"
            size={48}
            tone="light"
          />
        </div>

        <div className="auth-visual-content">
          <span className="auth-visual-tag">PLAY. BOOK. REPEAT.</span>

          <h1>
            Your next
            <br />
            game starts
            <br />
            <span>here.</span>
          </h1>

          <p>
            Find available courts, reserve your playing time,
            and enjoy every match with CampuDinks.
          </p>
        </div>

        <p className="auth-visual-footer">
          YOUR COURT. YOUR GAME. YOUR COMMUNITY.
        </p>
      </aside>

      <main className="auth-content">
        <div className="auth-content-inner">
          <div className="auth-mobile-brand">
            <CampuDinksLogo
              subtitle="Pickleball Court Reservation & Rental"
              size={42}
            />
          </div>

          <Outlet />
        </div>

        <footer className="auth-footer">
          © {new Date().getFullYear()} CampuDinks
        </footer>
      </main>
    </div>
  );
}
