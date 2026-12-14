import { useEffect, useRef, useState } from "react";
import "./AdminReservations.css";
export default function AdminActionDialog({
  title,
  message,
  reasonRequired = false,
  confirmLabel = "Confirm",
  onConfirm,
  onClose,
  busy = false,
  error = "",
}) {
  const ref = useRef(null),
    [reason, setReason] = useState("");
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="admin-action-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && (!reasonRequired || reason.trim()))
            onConfirm(reason.trim());
        }}
      >
        <h2>{title}</h2>
        <p>{message}</p>
        {reasonRequired && (
          <label>
            Facility reason
            <textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="reservation-error">
            {error}
          </p>
        )}
        <div className="reservation-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Back
          </button>
          <button
            type="submit"
            disabled={busy || (reasonRequired && !reason.trim())}
          >
            {busy ? "Processing…" : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
