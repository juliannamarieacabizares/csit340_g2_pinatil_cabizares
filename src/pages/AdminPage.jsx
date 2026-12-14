import AdminActionDialog from "../components/AdminActionDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getPendingCancellations,
  approveCancellation,
  rejectCancellation,
  getPendingPayments,
  getPendingRefunds,
  getRefundHistory,
  completeRefund,
  confirmPayment,
  rejectPayment,
} from "../adminApi";
import "./AdminPage.css";

import AdminReservations from "../components/AdminReservations";

export default function AdminPage() {
  const [tab, setTab] = useState("reservations");
  return (
    <div className="admin-page">
      <div className="reservation-tabs" aria-label="Booking management views">
        <button
          type="button"
          aria-pressed={tab === "reservations"}
          onClick={() => setTab("reservations")}
        >
          All reservations
        </button>
        <button
          type="button"
          aria-pressed={tab === "transactions"}
          onClick={() => setTab("transactions")}
        >
          Transaction review
        </button>
      </div>
      {tab === "reservations" ? <AdminReservations /> : <TransactionReview />}
    </div>
  );
}

function TransactionReview() {
  const [cancellations, setCancellations] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyPage, setHistoryPage] = useState(0);
  const [history, setHistory] = useState({ content: [], totalPages: 0 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyRevision, setHistoryRevision] = useState(0);
  useEffect(() => {
    if (!historyOpen) return;
    let current = true;
    setHistoryLoading(true);
    setHistoryError("");
    getRefundHistory(historyPage)
      .then((data) => {
        if (current) setHistory(data);
      })
      .catch((error) => {
        if (current) setHistoryError(error.message);
      })
      .finally(() => {
        if (current) setHistoryLoading(false);
      });
    return () => {
      current = false;
    };
  }, [historyOpen, historyPage, historyRevision]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState({
    refunds: true,
    payments: true,
    cancellations: true,
  });
  const [loadErrors, setLoadErrors] = useState({});
  const [processing, setProcessing] = useState({});
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState({});
  const versions = useRef({});
  const active = useRef(false);
  const busy = useRef({});

  const loadSection = useCallback(async (section) => {
    const version = (versions.current[section] || 0) + 1;
    versions.current[section] = version;
    const current = () =>
      active.current && versions.current[section] === version;
    const [fetchList, setList] = {
      refunds: [getPendingRefunds, setRefunds],
      payments: [getPendingPayments, setPayments],
      cancellations: [getPendingCancellations, setCancellations],
    }[section];
    setLoading((old) => ({ ...old, [section]: true }));
    setLoadErrors((old) => ({ ...old, [section]: "" }));
    try {
      const data = await fetchList();
      if (current()) setList(data);
    } catch (error) {
      if (current())
        setLoadErrors((old) => ({ ...old, [section]: error.message }));
    } finally {
      if (current()) setLoading((old) => ({ ...old, [section]: false }));
    }
  }, []);

  const loadAll = useCallback(
    () =>
      Promise.allSettled(
        ["refunds", "payments", "cancellations"].map(loadSection),
      ),
    [loadSection],
  );

  useEffect(() => {
    active.current = true;
    loadAll();
    return () => {
      active.current = false;
    };
  }, [loadAll]);

  const runAction = async (section, id, operation, message) => {
    if (busy.current[section]) return;
    busy.current[section] = true;
    setProcessing((old) => ({ ...old, [section]: id }));
    setErrors((old) => ({ ...old, [section]: {} }));
    setSuccess((old) => ({ ...old, [section]: "" }));
    try {
      await operation();
      if (active.current) {
        setSuccess((old) => ({ ...old, [section]: message }));
        if (section === "refunds") {
          setHistoryPage(0);
          setHistoryRevision((v) => v + 1);
        }
        await loadAll();
      }
    } catch (error) {
      if (active.current)
        setErrors((old) => ({ ...old, [section]: { [id]: error.message } }));
    } finally {
      busy.current[section] = false;
      if (active.current) setProcessing((old) => ({ ...old, [section]: null }));
    }
  };

  const sectionFeedback = (section) => (
    <>
      {success[section] && (
        <p className="admin-success" role="status">
          {success[section]}
        </p>
      )}
      {loadErrors[section] && (
        <div className="admin-inline-feedback" role="alert">
          Could not refresh this section: {loadErrors[section]}{" "}
          <button
            type="button"
            className="admin-reject-button"
            onClick={() => loadSection(section)}
          >
            Retry
          </button>
        </div>
      )}
    </>
  );
  const cardError = (section, id) =>
    errors[section]?.[id] && (
      <p className="admin-inline-feedback" role="alert">
        {errors[section][id]}
      </p>
    );

  const formatDate = (date) => {
    return new Date(date).toLocaleString("en-PH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatCurrency = (amount) => {
    return `₱${Number(amount).toFixed(2)}`;
  };

  const readableStatus = (value) =>
    String(value || "")
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/^./, (c) => c.toUpperCase());
  const formatTime = (value) => {
    const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
    if (!match) return value || "—";
    const h = Number(match[1]);
    return `${h % 12 || 12}:${match[2]} ${h >= 12 ? "PM" : "AM"}`;
  };
  const formatBookingDate = (date) => {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-PH", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const [decision, setDecision] = useState(null);
  const handleDecision = (id, action) =>
    setDecision({
      title: `${action} cancellation request`,
      message: `Are you sure you want to ${action} this cancellation request?`,
      run: () =>
        runAction(
          "cancellations",
          id,
          () =>
            action === "approve"
              ? approveCancellation(id)
              : rejectCancellation(id),
          `Cancellation request ${action === "approve" ? "approved" : "rejected"} successfully.`,
        ),
    });
  const handlePaymentDecision = (id, action) =>
    setDecision({
      title: `${action} payment`,
      message: `Are you sure you want to ${action} this payment?`,
      run: () =>
        runAction(
          "payments",
          id,
          () => (action === "confirm" ? confirmPayment(id) : rejectPayment(id)),
          action === "confirm"
            ? "Payment confirmed. The booking is now confirmed."
            : "Payment rejected. The player has 30 minutes to resubmit.",
        ),
    });
  const handleRefundDecision = (id, amount) =>
    setDecision({
      title: "Record completed refund",
      message: `Confirm that ${formatCurrency(amount)} has already been returned to the customer. This cannot be undone.`,
      run: () =>
        runAction(
          "refunds",
          id,
          () => completeRefund(id),
          "Refund recorded as completed.",
        ),
    });
  return (
    <div className="admin-page">
      {decision && (
        <AdminActionDialog
          title={decision.title}
          message={decision.message}
          onClose={() => setDecision(null)}
          onConfirm={() => {
            const run = decision.run;
            setDecision(null);
            run();
          }}
        />
      )}
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">ADMINISTRATION</span>
          <h1>Transaction Review</h1>
          <p>Manage pickleball bookings, payments and cancellation requests.</p>
        </div>
        <span className="admin-page-header-mark" aria-hidden="true" />
      </header>

      <section className="admin-cancellations">
        <div className="admin-section-heading">
          <div>
            <h2>Pending Refunds</h2>
            <p>
              Return the approved amount manually using the appropriate payment
              method, then record it as done here.
            </p>
          </div>

          <span
            className={`admin-pending-count${refunds.length === 0 ? " is-clear" : ""}`}
          >
            {refunds.length} Pending
          </span>
        </div>

        {sectionFeedback("refunds")}
        {loading.refunds ? (
          <p className="admin-loading">Loading refunds...</p>
        ) : loadErrors.refunds ? null : refunds.length === 0 ? (
          <div className="admin-empty">
            <span className="admin-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m6 12.5 4 4L18.5 8" />
              </svg>
            </span>
            <h3>No pending refunds</h3>
            <p>There are currently no refunds waiting to be completed.</p>
          </div>
        ) : (
          <div className="admin-cancellation-list">
            {refunds.map((refund) => (
              <article
                className="admin-cancellation-card"
                key={refund.paymentId}
              >
                <div className="admin-cancellation-header">
                  <div>
                    <span>BOOKING REFERENCE</span>
                    <h3>{refund.bookingReference}</h3>
                  </div>

                  <span className="admin-pending-status">
                    {readableStatus(refund.paymentStatus)}
                  </span>
                </div>

                <div className="admin-cancellation-details">
                  <div>
                    <span>Player</span>
                    <strong>
                      {refund.playerName}
                      {refund.isGuest && (
                        <span className="admin-guest-badge">Guest</span>
                      )}
                    </strong>
                    {refund.isGuest &&
                      (refund.guestEmail || refund.guestPhone) && (
                        <small className="admin-guest-contact">
                          {[refund.guestEmail, refund.guestPhone]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                  </div>

                  <div>
                    <span>Court &amp; schedule</span>
                    <strong>
                      {refund.courtName} &middot;{" "}
                      {formatBookingDate(refund.bookingDate)} (
                      {formatTime(refund.startTime)}&ndash;
                      {formatTime(refund.endTime)})
                    </strong>
                  </div>

                  <div>
                    <span>Refund amount</span>
                    <strong>{formatCurrency(refund.refundAmount)}</strong>
                  </div>
                </div>

                <div className="admin-cancellation-reason">
                  <span>Original payment reference (if applicable)</span>
                  <p>{refund.transactionReference || "Not applicable"}</p>
                </div>

                {cardError("refunds", refund.paymentId)}
                <div className="admin-cancellation-actions">
                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() =>
                      handleRefundDecision(
                        refund.paymentId,
                        refund.refundAmount,
                      )
                    }
                    disabled={processing.refunds != null}
                  >
                    {processing.refunds === refund.paymentId
                      ? "Processing..."
                      : "Mark as Refunded"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="admin-cancellations admin-refund-history">
        <div className="admin-section-heading">
          <div>
            <h2>Refund History</h2>
            <p>Review previously completed refunds.</p>
          </div>
          <button
            type="button"
            className="admin-approve-button"
            aria-expanded={historyOpen}
            aria-controls="refund-history-content"
            onClick={() => setHistoryOpen((v) => !v)}
          >
            {historyOpen ? "Hide history" : "View history"}
          </button>
        </div>
        {historyOpen && (
          <div id="refund-history-content">
            {historyLoading ? (
              <p className="admin-loading">Loading refund history...</p>
            ) : historyError ? (
              <div className="admin-inline-feedback" role="alert">
                {historyError}{" "}
                <button
                  type="button"
                  className="admin-reject-button"
                  onClick={() => setHistoryRevision((v) => v + 1)}
                >
                  Retry
                </button>
              </div>
            ) : history.content.length === 0 ? (
              <div className="admin-empty">
                <h3>No completed refunds</h3>
              </div>
            ) : (
              <>
                <div className="admin-cancellation-list">
                  {history.content.map((refund) => (
                    <article
                      className="admin-cancellation-card"
                      key={refund.paymentId}
                    >
                      <div className="admin-cancellation-header">
                        <div>
                          <span>BOOKING REFERENCE</span>
                          <h3>{refund.bookingReference}</h3>
                        </div>
                        <span className="admin-refunded-status">Refunded</span>
                      </div>
                      <div className="admin-cancellation-details">
                        <div>
                          <span>Customer</span>
                          <strong>
                            {refund.playerName}
                            {refund.isGuest && (
                              <span className="admin-guest-badge">Guest</span>
                            )}
                          </strong>
                        </div>
                        <div>
                          <span>Refund amount</span>
                          <strong>{formatCurrency(refund.refundAmount)}</strong>
                        </div>
                        <div>
                          <span>Refunded at</span>
                          <strong>
                            {refund.refundedAt
                              ? formatDate(refund.refundedAt)
                              : "Not recorded"}
                          </strong>
                        </div>
                        <div>
                          <span>Processed by</span>
                          <strong>{refund.refundedBy || "Not recorded"}</strong>
                        </div>
                        <div>
                          <span>Court &amp; schedule</span>
                          <strong>
                            {refund.courtName} &middot;{" "}
                            {formatBookingDate(refund.bookingDate)} (
                            {formatTime(refund.startTime)}&ndash;
                            {formatTime(refund.endTime)})
                          </strong>
                        </div>
                      </div>
                      <div className="admin-cancellation-reason">
                        <span>Original payment reference</span>
                        <p>{refund.transactionReference || "Not recorded"}</p>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="admin-history-pagination">
                  <button
                    type="button"
                    className="admin-approve-button"
                    disabled={historyPage === 0}
                    onClick={() => setHistoryPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {historyPage + 1} of {history.totalPages}
                  </span>
                  <button
                    type="button"
                    className="admin-approve-button"
                    disabled={historyPage + 1 >= history.totalPages}
                    onClick={() => setHistoryPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="admin-cancellations">
        <div className="admin-section-heading">
          <div>
            <h2>Payments to Verify</h2>
            <p>Confirm or reject GCash references submitted by players.</p>
          </div>

          <span
            className={`admin-pending-count${payments.length === 0 ? " is-clear" : ""}`}
          >
            {payments.length} Pending
          </span>
        </div>

        {sectionFeedback("payments")}
        {loading.payments ? (
          <p className="admin-loading">Loading payments...</p>
        ) : loadErrors.payments ? null : payments.length === 0 ? (
          <div className="admin-empty">
            <span className="admin-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m6 12.5 4 4L18.5 8" />
              </svg>
            </span>
            <h3>No payments to verify</h3>
            <p>There are currently no submitted payments awaiting review.</p>
          </div>
        ) : (
          <div className="admin-cancellation-list">
            {payments.map((payment) => (
              <article
                className="admin-cancellation-card"
                key={payment.paymentId}
                id={`payment-${payment.bookingId}`}
                tabIndex={-1}
              >
                <div className="admin-cancellation-header">
                  <div>
                    <span>BOOKING REFERENCE</span>
                    <h3>{payment.bookingReference}</h3>
                  </div>

                  <span className="admin-pending-status">
                    {readableStatus(payment.paymentStatus)}
                  </span>
                </div>

                <div className="admin-cancellation-details">
                  <div>
                    <span>Player</span>
                    <strong>
                      {payment.playerName}
                      {payment.isGuest && (
                        <span className="admin-guest-badge">Guest</span>
                      )}
                    </strong>
                    {payment.isGuest &&
                      (payment.guestEmail || payment.guestPhone) && (
                        <small className="admin-guest-contact">
                          {[payment.guestEmail, payment.guestPhone]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                  </div>

                  <div>
                    <span>Court &amp; schedule</span>
                    <strong>
                      {payment.courtName} &middot;{" "}
                      {formatBookingDate(payment.bookingDate)} (
                      {formatTime(payment.startTime)}&ndash;
                      {formatTime(payment.endTime)})
                    </strong>
                  </div>

                  <div>
                    <span>Amount</span>
                    <strong>{formatCurrency(payment.totalAmount)}</strong>
                  </div>

                  <div>
                    <span>Submitted</span>
                    <strong>{formatDate(payment.submittedAt)}</strong>
                  </div>
                </div>

                <div className="admin-cancellation-reason">
                  <span>GCash reference number</span>
                  <p>{payment.transactionReference}</p>
                </div>

                {cardError("payments", payment.paymentId)}
                <div className="admin-cancellation-actions">
                  <button
                    type="button"
                    className="admin-reject-button"
                    onClick={() =>
                      handlePaymentDecision(payment.paymentId, "reject")
                    }
                    disabled={processing.payments != null}
                  >
                    {processing.payments === payment.paymentId
                      ? "Processing..."
                      : "Reject"}
                  </button>

                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() =>
                      handlePaymentDecision(payment.paymentId, "confirm")
                    }
                    disabled={processing.payments != null}
                  >
                    {processing.payments === payment.paymentId
                      ? "Processing..."
                      : "Confirm"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="admin-cancellations">
        <div className="admin-section-heading">
          <div>
            <h2>Cancellation Requests</h2>
            <p>Review and process customer cancellation requests.</p>
          </div>

          <span
            className={`admin-pending-count${cancellations.length === 0 ? " is-clear" : ""}`}
          >
            {cancellations.length} Pending
          </span>
        </div>

        {sectionFeedback("cancellations")}
        {loading.cancellations ? (
          <p className="admin-loading">Loading cancellation requests...</p>
        ) : loadErrors.cancellations ? null : cancellations.length === 0 ? (
          <div className="admin-empty">
            <span className="admin-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="m6 12.5 4 4L18.5 8" />
              </svg>
            </span>
            <h3>No pending requests</h3>
            <p>There are currently no cancellation requests to review.</p>
          </div>
        ) : (
          <div className="admin-cancellation-list">
            {cancellations.map((cancellation) => (
              <article
                className="admin-cancellation-card"
                key={cancellation.cancellationId}
              >
                <div className="admin-cancellation-header">
                  <div>
                    <span>BOOKING REFERENCE</span>
                    <h3>{cancellation.bookingReference}</h3>
                  </div>

                  <span className="admin-pending-status">
                    {readableStatus(cancellation.cancellationStatus)}
                  </span>
                </div>

                <div className="admin-cancellation-details">
                  <div>
                    <span>Customer</span>
                    <strong>{cancellation.requestedBy}</strong>
                  </div>

                  <div>
                    <span>Request date</span>
                    <strong>{formatDate(cancellation.requestedAt)}</strong>
                  </div>

                  <div>
                    <span>
                      {cancellation.paymentVerificationPending
                        ? "Estimated refund (pending verification)"
                        : "Estimated refund"}
                    </span>
                    <strong>{formatCurrency(cancellation.refundAmount)}</strong>
                  </div>
                </div>

                <div className="admin-cancellation-reason">
                  <span>Reason for cancellation</span>
                  <p>{cancellation.reason}</p>
                </div>

                {cancellation.paymentVerificationPending && (
                  <div className="admin-inline-feedback">
                    Verify or reject the submitted payment before approving
                    cancellation. The estimate is conditional.{" "}
                    <button
                      type="button"
                      className="admin-reject-button"
                      onClick={() => {
                        const target = document.getElementById(
                          `payment-${cancellation.bookingId}`,
                        );
                        if (target) {
                          target.scrollIntoView({ block: "center" });
                          target.focus({ preventScroll: true });
                        } else loadSection("payments");
                      }}
                    >
                      Review payment
                    </button>
                  </div>
                )}
                {cardError("cancellations", cancellation.cancellationId)}
                <div className="admin-cancellation-actions">
                  <button
                    type="button"
                    className="admin-reject-button"
                    onClick={() =>
                      handleDecision(cancellation.cancellationId, "reject")
                    }
                    disabled={processing.cancellations != null}
                  >
                    {processing.cancellations === cancellation.cancellationId
                      ? "Processing..."
                      : "Reject"}
                  </button>

                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() =>
                      handleDecision(cancellation.cancellationId, "approve")
                    }
                    disabled={
                      processing.cancellations != null ||
                      cancellation.paymentVerificationPending
                    }
                  >
                    {processing.cancellations === cancellation.cancellationId
                      ? "Processing..."
                      : "Approve"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
