
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import CampuDinksLogo from './CampuDinksLogo';
import './SiteLayout.css';

export default function SiteLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState('');

  const handleSignOut = async () => {
    setSignOutError('');
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setSignOutError(requestError.message);
    }
  };

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-brand" aria-label="CampuDinks home">
            <CampuDinksLogo
              subtitle="Pickleball Court Reservation & Rental"
              size={38}
            />
          </Link>

          <nav className="site-nav" aria-label="Main navigation">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/schedule">Court Schedule</NavLink>
            <NavLink to="/find-booking">Find Booking</NavLink>
            <a href="/#about">About</a>
          </nav>

          <div className="site-actions">
            {user ? (
              <>
                <Link
                  to={user.role === 'ADMIN' ? '/admin/bookings' : '/my-bookings'}
                  className="site-login-link"
                >
                  {user.role === 'ADMIN' ? 'Admin Dashboard' : 'My Bookings'}
                </Link>
                <Link to="/schedule" className="site-primary-btn">
                  Book a Court
                </Link>
                {user.role !== 'ADMIN' && (
                  <button
                    type="button"
                    className="site-logout-btn"
                    onClick={handleSignOut}
                  >
                    Log out
                  </button>
                )}
              </>
            ) : (
              <>
                <Link to="/login" className="site-login-link">Log In</Link>
                <Link to="/schedule" className="site-primary-btn">
                  Book a Court
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {signOutError && (
        <p className="site-header-error" role="alert">
          {signOutError}
        </p>
      )}

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div>
            <CampuDinksLogo
              subtitle="Your court. Your game. Your community."
              size={32}
            />
          </div>
          <p>© {new Date().getFullYear()} CampuDinks. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
