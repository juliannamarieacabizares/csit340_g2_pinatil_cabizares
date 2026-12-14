import { useState } from "react";
import { changePassword, updateProfile } from "../authApi";
import CourtArt from "../components/CourtArt";
import { useAuth } from "../hooks/useAuth";
import "./ProfilePage.css";

function initials(name) {
  return (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });
  const [profileStatus, setProfileStatus] = useState({ type: "", text: "" });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordStatus, setPasswordStatus] = useState({ type: "", text: "" });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileStatus({ type: "", text: "" });
    setIsSavingProfile(true);
    try {
      const updated = await updateProfile({
        name: profileForm.name,
        email: profileForm.email,
      });
      setUser(updated);
      setProfileForm({ name: updated.name || "", email: updated.email || "" });
      setProfileStatus({ type: "success", text: "Profile details updated." });
    } catch (err) {
      setProfileStatus({ type: "error", text: err.message });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordStatus({ type: "", text: "" });

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordStatus({ type: "error", text: "New passwords do not match." });
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordStatus({
        type: "success",
        text: res.message || "Your password has been updated.",
      });
    } catch (err) {
      setPasswordStatus({ type: "error", text: err.message });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const roleLabel = user?.role === "ADMIN" ? "Administrator" : "Player";

  return (
    <div className="pf-page">
      <section className="pf-hero">
        <div className="pf-hero-inner">
          <CourtArt index={0} className="pf-hero-court" />
          <div className="pf-hero-text">
            <h1>My Profile</h1>
            <p>Manage your account details and security settings.</p>
          </div>
        </div>
      </section>

      <div className="pf-body">
        <section className="pf-summary" aria-label="Account summary">
          <div className="pf-avatar" aria-hidden="true">
            {initials(user?.name)}
          </div>
          <div className="pf-summary-info">
            <h2>{user?.name}</h2>
            <p>{user?.email}</p>
          </div>
          <span
            className={`pf-role-pill ${user?.role === "ADMIN" ? "admin" : "player"}`}
          >
            {roleLabel}
          </span>
        </section>

        <div className="pf-grid">
          <section className="pf-card">
            <div className="pf-card-head">
              <h3>Account Details</h3>
              <p>Update your display name and contact email.</p>
            </div>

            {profileStatus.text && (
              <p
                className={`pf-message ${profileStatus.type}`}
                role={profileStatus.type === "error" ? "alert" : "status"}
              >
                {profileStatus.text}
              </p>
            )}

            <form className="pf-form" onSubmit={handleProfileSubmit}>
              <div className="pf-field">
                <label htmlFor="profile-name">Full name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  placeholder="Your full name"
                  required
                />
              </div>

              <div className="pf-field">
                <label htmlFor="profile-email">Email address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  placeholder="name@example.com"
                  required
                />
              </div>

              <div className="pf-field">
                <label htmlFor="profile-role">Account role</label>
                <input
                  id="profile-role"
                  type="text"
                  value={roleLabel}
                  disabled
                  readOnly
                />
              </div>

              <div className="pf-actions">
                <button
                  type="submit"
                  className="pf-btn pf-btn-save"
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>

          <section className="pf-card">
            <div className="pf-card-head">
              <h3>Change Password</h3>
              <p>Use at least 8 characters for a strong password.</p>
            </div>

            {passwordStatus.text && (
              <p
                className={`pf-message ${passwordStatus.type}`}
                role={passwordStatus.type === "error" ? "alert" : "status"}
              >
                {passwordStatus.text}
              </p>
            )}

            <form className="pf-form" onSubmit={handlePasswordSubmit}>
              <div className="pf-field">
                <label htmlFor="profile-current-password">
                  Current password
                </label>
                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      currentPassword: e.target.value,
                    })
                  }
                  placeholder="Enter current password"
                  required
                />
              </div>

              <div className="pf-field">
                <label htmlFor="profile-new-password">New password</label>
                <input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      newPassword: e.target.value,
                    })
                  }
                  placeholder="At least 8 characters"
                  required
                />
              </div>

              <div className="pf-field">
                <label htmlFor="profile-confirm-password">
                  Confirm new password
                </label>
                <input
                  id="profile-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirmPassword: e.target.value,
                    })
                  }
                  placeholder="Re-enter new password"
                  required
                />
              </div>

              <div className="pf-actions">
                <button
                  type="submit"
                  className="pf-btn pf-btn-primary"
                  disabled={isSavingPassword}
                >
                  {isSavingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
