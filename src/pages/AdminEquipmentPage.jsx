import { useEffect, useState } from "react";
import {
  adminGetEquipment,
  adminCreateEquipment,
  adminUpdateEquipment,
  adminUpdateEquipmentStatus,
  adminDeleteEquipment,
} from "../adminApi";
import Modal from "../components/Modal";
import "./AdminEquipmentPage.css";

const EMPTY_FORM = {
  equipmentName: "",
  description: "",
  totalQuantity: "",
  rentalFee: "",
};

function peso(n) {
  return `₱${Number(n).toLocaleString("en-PH", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// Letter shown in the gear badge: "Pickleball Paddle" -> P, "Ball Machine" -> B
function gearLetter(name) {
  const short =
    (name || "").replace(/^pickleball\s+/i, "").trim() || name || "?";
  return short.charAt(0).toUpperCase();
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

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
      <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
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

export default function AdminEquipmentPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // null = creating
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Used only by handlers (after saving/toggling/deleting an item), never
  // called directly from inside the effect below.
  async function reloadEquipment() {
    try {
      const data = await adminGetEquipment();
      setItems(data);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  // The initial load. Sets its own state inline instead of delegating to
  // reloadEquipment(), so eslint's react-hooks rule doesn't see a
  // state-setting function being called synchronously inside an effect body.
  useEffect(() => {
    let active = true;
    adminGetEquipment()
      .then((data) => {
        if (active) {
          setItems(data);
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
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingItem(item);
    setForm({
      equipmentName: item.equipmentName,
      description: item.description || "",
      totalQuantity: String(item.totalQuantity),
      rentalFee: String(item.rentalFee),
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
      equipmentName: form.equipmentName.trim(),
      description: form.description.trim(),
      totalQuantity: Number(form.totalQuantity),
      rentalFee: Number(form.rentalFee),
    };

    // The server checks these too; checking here just gives a faster message.
    if (!payload.equipmentName) {
      setFormError("Equipment name is required.");
      return;
    }
    if (
      form.totalQuantity === "" ||
      !Number.isInteger(payload.totalQuantity) ||
      payload.totalQuantity < 0
    ) {
      setFormError("Quantity must be a whole number, 0 or more.");
      return;
    }
    if (
      form.rentalFee === "" ||
      Number.isNaN(payload.rentalFee) ||
      payload.rentalFee < 0
    ) {
      setFormError("Rental fee cannot be negative.");
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await adminUpdateEquipment(editingItem.equipmentId, payload);
        setSuccess(`${payload.equipmentName} was updated.`);
      } else {
        await adminCreateEquipment(payload);
        setSuccess(`${payload.equipmentName} was added.`);
      }
      setError("");
      setModalOpen(false);
      await reloadEquipment();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // Pause (ACTIVE -> INACTIVE) or turn back on (anything else -> ACTIVE).
  async function handleToggle(item) {
    const next = item.equipmentStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setBusyId(item.equipmentId);
    setError("");
    setSuccess("");
    try {
      await adminUpdateEquipmentStatus(item.equipmentId, next);
      setSuccess(`${item.equipmentName} is now ${next.toLowerCase()}.`);
      await reloadEquipment();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    if (
      !window.confirm(`Delete "${item.equipmentName}"? This cannot be undone.`)
    )
      return;

    setBusyId(item.equipmentId);
    setError("");
    setSuccess("");
    try {
      await adminDeleteEquipment(item.equipmentId);
      setSuccess(`${item.equipmentName} was deleted.`);
      await reloadEquipment();
    } catch (e) {
      // e.g. "has existing bookings and cannot be deleted. Deactivate it instead."
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="adm-equipment-page">
      <section className="adm-hero">
        <div className="adm-hero-inner">
          <div>
            <span className="adm-hero-eyebrow">EQUIPMENT</span>
            <h1>Rental management</h1>
            <p>
              Gear players can add to a booking: stock, fees and availability.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={openCreate}
          >
            + Add equipment
          </button>
        </div>
      </section>

      <div className="adm-content">
        <div className="adm-note">
          <InfoIcon />
          <p>
            Only active equipment can be rented. Pause an item to hide it from
            players. Equipment that already has bookings cannot be deleted, so
            pause it instead.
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

        <section className="adm-card" aria-label="Equipment list">
          {loading ? (
            <p className="adm-loading">Loading equipment…</p>
          ) : items.length === 0 ? (
            <div className="adm-empty">
              <h2>No equipment yet</h2>
              <p>
                Add paddles, balls or other gear so players can rent them with a
                booking.
              </p>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                onClick={openCreate}
              >
                + Add equipment
              </button>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Equipment</th>
                    <th>In stock</th>
                    <th>Rental fee</th>
                    <th>Status</th>
                    <th className="adm-actions-head">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const status = (
                      item.equipmentStatus || "ACTIVE"
                    ).toUpperCase();
                    const isActive = status === "ACTIVE";
                    const busy = busyId === item.equipmentId;

                    return (
                      <tr key={item.equipmentId}>
                        <td>
                          <div className="adm-name-cell">
                            <span
                              className={`adm-gear-badge c${index % 3}`}
                              aria-hidden="true"
                            >
                              {gearLetter(item.equipmentName)}
                            </span>
                            <div>
                              <strong>{item.equipmentName}</strong>
                              {item.description && (
                                <div className="adm-muted">
                                  {item.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="qty-cell">{item.totalQuantity}</td>
                        <td>{peso(item.rentalFee)}</td>
                        <td>
                          <span className={`adm-pill ${status.toLowerCase()}`}>
                            {status.charAt(0) + status.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td>
                          <div className="adm-actions">
                            <button
                              type="button"
                              className="adm-icon-btn"
                              aria-label={`Edit ${item.equipmentName}`}
                              title="Edit"
                              disabled={busy}
                              onClick={() => openEdit(item)}
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="adm-icon-btn"
                              aria-label={`${isActive ? "Pause" : "Activate"} ${item.equipmentName}`}
                              title={isActive ? "Pause" : "Activate"}
                              disabled={busy}
                              onClick={() => handleToggle(item)}
                            >
                              {isActive ? <PauseIcon /> : <PlayIcon />}
                            </button>
                            <button
                              type="button"
                              className="adm-icon-btn danger"
                              aria-label={`Delete ${item.equipmentName}`}
                              title="Delete"
                              disabled={busy}
                              onClick={() => handleDelete(item)}
                            >
                              <TrashIcon />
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
      </div>

      {modalOpen && (
        <Modal
          title={editingItem ? "Edit equipment" : "Add equipment"}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} noValidate>
            {formError && (
              <p className="adm-form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="adm-field">
              <label htmlFor="equipmentName">Name</label>
              <input
                id="equipmentName"
                type="text"
                maxLength={120}
                value={form.equipmentName}
                onChange={updateField("equipmentName")}
                required
              />
            </div>

            <div className="adm-field">
              <label htmlFor="equipmentDescription">Description</label>
              <textarea
                id="equipmentDescription"
                rows={3}
                value={form.description}
                onChange={updateField("description")}
              />
            </div>

            <div className="adm-field-row">
              <div className="adm-field">
                <label htmlFor="equipmentQuantity">Quantity in stock</label>
                <input
                  id="equipmentQuantity"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.totalQuantity}
                  onChange={updateField("totalQuantity")}
                  required
                />
              </div>
              <div className="adm-field">
                <label htmlFor="equipmentFee">Rental fee (₱)</label>
                <input
                  id="equipmentFee"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.rentalFee}
                  onChange={updateField("rentalFee")}
                  required
                />
              </div>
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
