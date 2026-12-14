import { useLayoutEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import CampuDinksLogo from "./CampuDinksLogo";
import "./SiteLayout.css";

export default function SiteLayout() {
  const { user, signOut, isLoading } = useAuth();
  const navigate = useNavigate();
  const { pathname, hash, key } = useLocation();
  const account = useRef(null);
  const [signOutError, setSignOutError] = useState("");
  useLayoutEffect(() => {
    if (account.current) account.current.open = false;
    const frame = requestAnimationFrame(() => {
      if (hash)
        document
          .getElementById(hash.slice(1))
          ?.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, key]);

  async function handleSignOut() {
    setSignOutError("");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      setSignOutError(error.message);
    }
  }
  const scheduleActive =
    ["/schedule", "/booking"].includes(pathname) ||
    pathname.startsWith("/payment/");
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
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/schedule" className={scheduleActive ? "active" : ""}>
              Court Schedule
            </NavLink>
            {(!user || user.role === "ADMIN") && (
              <NavLink to="/find-booking">Find Booking</NavLink>
            )}
            {user && user.role !== "ADMIN" && (
              <NavLink to="/my-bookings">My Bookings</NavLink>
            )}
            <NavLink to="/about">About</NavLink>
          </nav>
          <div className="site-actions">
            {isLoading ? (
              <span
                className="site-session-placeholder"
                aria-label="Checking session"
              />
            ) : user ? (
              <details
                className="site-account"
                ref={account}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    e.currentTarget.open = false;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.currentTarget.open = false;
                    e.currentTarget.querySelector("summary")?.focus();
                  }
                }}
              >
                <summary>Account</summary>
                <div className="site-account-menu">
                  {user.role === "ADMIN" && (
                    <Link to="/admin/bookings">Admin Dashboard</Link>
                  )}
                  <Link
                    to={user.role === "ADMIN" ? "/admin/profile" : "/profile"}
                  >
                    Account Settings
                  </Link>
                  <button type="button" onClick={handleSignOut}>
                    Log out
                  </button>
                </div>
              </details>
            ) : (
              <Link to="/login" className="site-primary-btn">
                Log in
              </Link>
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
          <CampuDinksLogo
            subtitle="Your court. Your game. Your community."
            size={32}
          />
          <p>© {new Date().getFullYear()} CampuDinks. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
