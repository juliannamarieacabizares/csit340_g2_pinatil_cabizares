import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import CampuDinksLogo from "./CampuDinksLogo";
import "./AdminLayout.css";

function initials(name) {
  return (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

// Simple line icons, drawn inline so the sidebar needs no icon library.
function CourtsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="3" y1="12" x2="21" y2="12" />
    </svg>
  );
}

function RentalIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="8" cy="8" r="5" />
      <line x1="11.5" y1="11.5" x2="19" y2="19" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

function BookingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="16" y1="2" x2="16" y2="6" />
    </svg>
  );
}

// Nav items the sidebar always shows (matching your three priorities, plus
// the existing cancellations/payments review that used to be "/admin").
// Facility Management is shown but marked "Soon" until that screen is
// built in a later phase.
function ReportsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M4 3v17h17M8 16v-5M13 16V7M18 16V4" />
    </svg>
  );
}
const NAV_ITEMS = [
  { to: "/admin/reports", label: "Weekly Reports", Icon: ReportsIcon },
  { to: "/admin/courts", label: "Court Management", Icon: CourtsIcon },
  { to: "/admin/equipment", label: "Rental Management", Icon: RentalIcon },
  { to: "/admin/bookings", label: "Booking Management", Icon: BookingsIcon },
];

export default function AdminLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const handleSignOut = async () => {
    setError("");
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <CampuDinksLogo subtitle="Court Reservation" size={34} tone="light" />
        </div>
        <span className="adm-badge">Admin</span>

        <nav className="adm-nav" aria-label="Admin sections">
          {NAV_ITEMS.map(({ to, label, Icon, comingSoon }) =>
            comingSoon ? (
              <span
                key={to}
                className="adm-nav-link adm-nav-soon"
                aria-disabled="true"
                aria-label={`${label}, coming soon`}
                title={`${label}, coming soon`}
              >
                <Icon />
                <span className="adm-nav-label">{label}</span>
                <small>Soon</small>
              </span>
            ) : (
              <NavLink
                key={to}
                to={to}
                className="adm-nav-link"
                aria-label={label}
                title={label}
              >
                <Icon />
                <span className="adm-nav-label">{label}</span>
              </NavLink>
            ),
          )}
        </nav>

        <div className="adm-sidebar-foot">
          {error && (
            <p className="adm-sidebar-error" role="alert">
              {error}
            </p>
          )}
          <NavLink
            to="/admin/profile"
            className="adm-profile adm-profile-link"
            title="My Profile"
          >
            <div className="adm-avatar" aria-hidden="true">
              {initials(user.name)}
            </div>
            <div className="adm-profile-info">
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
          </NavLink>
          <button
            type="button"
            className="adm-signout"
            aria-label="Log out"
            onClick={handleSignOut}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <main className="adm-main">
        <Outlet />
      </main>
    </div>
  );
}
