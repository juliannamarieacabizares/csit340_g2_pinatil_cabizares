import { useEffect, useState } from "react";
import { getGuestCancellation, requestGuestCancellation } from "../playerApi";

const labels = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Declined",
};
export default function GuestCancellation({ id, token, eligible }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setData(null);
    setError("");
    setLoading(true);
    getGuestCancellation(id, token)
      .then((v) => {
        if (live) setData(v);
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [id, token, attempt]);
  async function submit(e) {
    e.preventDefault();
    if (busy || !reason.trim()) return;
    setBusy(true);
    setError("");
    try {
      setData(await requestGuestCancellation(id, token, reason.trim()));
      setReason("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!loading && !error && data?.status === "NONE" && !eligible) return null;
  return (
    <section
      className="pp-guest-cancellation"
      aria-label="Cancellation request"
    >
      <div className="pp-cancel-heading">
        <h3>Cancellation request</h3>
        {data && data.status !== "NONE" && (
          <span
            className={`pp-pill ${data.status === "APPROVED" ? "paid" : data.status === "REJECTED" ? "rejected" : "submitted"}`}
          >
            {labels[data.status] || "Request recorded"}
          </span>
        )}
      </div>
      {loading && <p role="status">Checking cancellation status…</p>}
      {error && (
        <p className="pp-error" role="alert">
          {error}
        </p>
      )}
      {!loading && !data && error && (
        <button
          type="button"
          className="pp-cancel-retry"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Retry
        </button>
      )}
      {data && data.status !== "NONE" ? (
        <div className="pp-cancel-summary" aria-live="polite">
          {data.status !== "REJECTED" && (
            <div className="pp-cancel-amount">
              <span>
                {data.status === "PENDING"
                  ? "Estimated refund"
                  : "Approved refund"}
              </span>
              <strong>
                {Number(data.refundAmount || 0).toLocaleString("en-PH", {
                  style: "currency",
                  currency: "PHP",
                })}
              </strong>
            </div>
          )}
          {data.reason && (
            <p className="pp-cancel-reason">
              <strong>Reason:</strong> {data.reason}
            </p>
          )}
          <p>
            {data.status === "PENDING"
              ? "Your request is awaiting review. It does not cancel the reservation by itself."
              : data.status === "APPROVED"
                ? "Your cancellation has been approved. Check the payment status for refund progress."
                : "Your cancellation request was declined."}
          </p>
        </div>
      ) : data && eligible ? (
        <form onSubmit={submit}>
          <p>
            Requests must be made more than 24 hours before play. Refunds follow
            the cancellation policy.
          </p>
          <label htmlFor="guest-cancel-reason">Reason for cancellation</label>
          <textarea
            id="guest-cancel-reason"
            required
            maxLength={2000}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Tell us why you need to cancel."
            disabled={busy}
          />
          <p className="pp-cancel-note">
            The facility administrator will review your request before
            cancellation is approved.
          </p>
          <button
            className="pp-cancel-submit"
            disabled={busy || !reason.trim()}
            type="submit"
          >
            {busy ? "Submitting…" : "Request cancellation"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
