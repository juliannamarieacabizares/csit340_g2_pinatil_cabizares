import { useEffect, useState } from "react";
import {
  adminGetCourts,
  adminCreateCourt,
  adminUpdateCourt,
  adminUpdateCourtStatus,
} from "../adminApi";
import Modal from "../components/Modal";
import CourtClosures from "../components/CourtClosures";
import "./AdminCourtsPage.css";

const EMPTY_FORM = {
  courtName: "",
  description: "",
  hourlyRate: "",
  courtStatus: "ACTIVE",
};
const STATUSES = ["ACTIVE", "INACTIVE", "MAINTENANCE"];

function peso(n) {
  return `₱${Number(n).toLocaleString("en-PH", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

function statusLabel(status) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="9" />
      <line x1="10" y1="9" x2="10" y2="15" />
      <line x1="14" y1="9" x2="14" y2="15" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="11" x2="12" y2="16" />
      <circle
        cx="12"
        cy="8"
        r="0.1"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export default function AdminCourtsPage() {
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState(null); // null = creating
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Used only by handlers (after saving or toggling a court), never called
  // directly from inside the effect below.
  async function reloadCourts() {
    try {
      const data = await adminGetCourts();
      setCourts(data);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  // The initial load. Sets its own state inline instead of delegating to
  // reloadCourts(), so eslint's react-hooks rule doesn't see a state-setting
  // function being called synchronously inside an effect body.
  useEffect(() => {
    let active = true;
    adminGetCourts()
      .then((data) => {
        if (active) {
          setCourts(data);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setEditingCourt(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(court) {
    setEditingCourt(court);
    setForm({
      courtName: court.courtName,
      description: court.description || "",
      hourlyRate: String(court.hourlyRate),
      courtStatus: (court.courtStatus || "ACTIVE").toUpperCase(),
    });
    setFormError("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
  }

  function updateField(field) {
    return (event) =>
      setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError("");

    const payload = {
      courtName: form.courtName.trim(),
      description: form.description.trim(),
      hourlyRate: Number(form.hourlyRate),
    };

    // The server checks these too; checking here just gives a faster message.
    if (!payload.courtName) {
      setFormError("Court name is required.");
      return;
    }
    if (
      form.hourlyRate === "" ||
      Number.isNaN(payload.hourlyRate) ||
      payload.hourlyRate <= 0
    ) {
      setFormError("Hourly rate must be greater than zero.");
      return;
    }

    setSaving(true);
    try {
      if (editingCourt) {
        await adminUpdateCourt(editingCourt.courtId, payload);

        // Details and status are saved by two separate endpoints.
        const currentStatus = (
          editingCourt.courtStatus || "ACTIVE"
        ).toUpperCase();
        if (form.courtStatus !== currentStatus) {
          await adminUpdateCourtStatus(editingCourt.courtId, form.courtStatus);
        }
        setSuccess(`${payload.courtName} was updated.`);
      } else {
        await adminCreateCourt(payload);
        setSuccess(`${payload.courtName} was added.`);
      }
      setError("");
      setModalOpen(false);
      await reloadCourts();
    } catch (e) {
      setFormError(e.message);
      await reloadCourts(); // part of the save may have gone through
    } finally {
      setSaving(false);
    }
  }

  // Pause (ACTIVE -> INACTIVE) or turn back on (anything else -> ACTIVE).
  async function handleToggle(court) {
    const next =
      (court.courtStatus || "ACTIVE").toUpperCase() === "ACTIVE"
        ? "INACTIVE"
        : "ACTIVE";
    setBusyId(court.courtId);
    setError("");
    setSuccess("");
    try {
      await adminUpdateCourtStatus(court.courtId, next);
      setSuccess(`${court.courtName} is now ${next.toLowerCase()}.`);
      await reloadCourts();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const orderedCourts = [...courts].sort((a, b) =>
    a.courtName.localeCompare(b.courtName, "en", {
      numeric: true,
      sensitivity: "base",
    }),
  );
  return (
    <div className="adm-courts-page">
      <section className="adm-hero">
        <div className="adm-hero-inner">
          <div>
            <span className="adm-hero-eyebrow">FACILITIES</span>
            <h1>Court management</h1>
            <p>
              Add courts, set hourly rates, and choose which courts players can
              book.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={openCreate}
          >
            + Add court
          </button>
        </div>
      </section>

      <div className="adm-content">
        <div className="adm-note">
          <InfoIcon />
          <p>
            Only active courts appear for players. Set a court to inactive or
            maintenance to take it off the schedule; bookings already made are
            not cancelled automatically.
          </p>
        </div>

        {error && (
          <p className="adm-message error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="adm-message success" role="status">
            {success}
          </p>
        )}

        <section className="adm-card" aria-label="Court list">
          {loading ? (
            <p className="adm-loading">Loading courts…</p>
          ) : courts.length === 0 ? (
            <div className="adm-empty">
              <h2>No courts yet</h2>
              <p>Add your first court so players can start booking.</p>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                onClick={openCreate}
              >
                + Add court
              </button>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Court</th>
                    <th>Description</th>
                    <th>Hourly rate</th>
                    <th>Status</th>
                    <th className="adm-actions-head">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedCourts.map((court) => {
                    const status = (
                      court.courtStatus || "ACTIVE"
                    ).toUpperCase();
                    const isActive = status === "ACTIVE";
                    const busy = busyId === court.courtId;

                    return (
                      <tr key={court.courtId}>
                        <td>
                          <div className="adm-court-cell">
                            <img
                              className="adm-court-art"
                              src="/pickleball-court.jpg"
                              alt={`${court.courtName} pickleball court`}
                              loading="lazy"
                            />
                            <strong>{court.courtName}</strong>
                          </div>
                        </td>
                        <td className="adm-muted adm-court-desc">
                          {court.description || "—"}
                        </td>
                        <td className="rate-cell">
                          {peso(court.hourlyRate)}/hr
                        </td>
                        <td>
                          <span className={`adm-pill ${status.toLowerCase()}`}>
                            {statusLabel(status)}
                          </span>
                        </td>
                        <td>
                          <div className="adm-actions">
                            <button
                              type="button"
                              className="adm-icon-btn"
                              aria-label={`Edit ${court.courtName}`}
                              title="Edit"
                              disabled={busy}
                              onClick={() => openEdit(court)}
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="adm-icon-btn"
                              aria-label={`${isActive ? "Pause" : "Activate"} ${court.courtName}`}
                              title={isActive ? "Pause" : "Activate"}
                              disabled={busy}
                              onClick={() => handleToggle(court)}
                            >
                              {isActive ? <PauseIcon /> : <PlayIcon />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <CourtClosures courts={orderedCourts} />
      </div>

      {modalOpen && (
        <Modal
          title={editingCourt ? "Edit court" : "Add court"}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} noValidate>
            {formError && (
              <p className="adm-form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="adm-field">
              <label htmlFor="courtName">Court name</label>
              <input
                id="courtName"
                type="text"
                maxLength={100}
                value={form.courtName}
                onChange={updateField("courtName")}
                required
              />
            </div>

            <div className="adm-field">
              <label htmlFor="courtDescription">Description</label>
              <textarea
                id="courtDescription"
                rows={3}
                placeholder="e.g. Indoor hard court"
                value={form.description}
                onChange={updateField("description")}
              />
            </div>

            <div className="adm-field-row">
              <div className="adm-field">
                <label htmlFor="courtRate">Hourly rate (₱)</label>
                <input
                  id="courtRate"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.hourlyRate}
                  onChange={updateField("hourlyRate")}
                  required
                />
              </div>

              {editingCourt && (
                <div className="adm-field">
                  <label htmlFor="courtStatus">Status</label>
                  <select
                    id="courtStatus"
                    value={form.courtStatus}
                    onChange={updateField("courtStatus")}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="adm-modal-actions">
              <button
                type="button"
                className="adm-btn"
                onClick={closeModal}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="adm-btn adm-btn-save"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
