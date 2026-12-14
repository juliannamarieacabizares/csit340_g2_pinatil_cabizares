import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  getMyBookings,
  getMyCancellations,
  requestBookingCancellation,
} from "../playerApi";
import "./MyBookings.css";

// Screen 5: My Bookings (wireframe 05_Player_My_Bookings).
// A player can send a cancellation request until this many hours before the
// start time. After that the button is locked and only the admin can cancel.
const CUTOFF_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "history", label: "History" },
];

const toDateTime = (date, time) => new Date(`${date}T${time}`);

const formatClock = (time) =>
  new Date(`2000-01-01T${time}`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

// Whole pesos show as "₱740", anything with centavos as "₱740.50".
const formatPeso = (amount) => {
  const value = Number(amount) || 0;
  return `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const titleCase = (text) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase().replace(/_/g, " ");

function bookingPill(booking) {
  if (booking.expired) return { label: "Expired", tone: "cancelled" };

  switch (booking.bookingStatus) {
    case "PENDING":
      return { label: "Pending", tone: "pending" };
    case "CONFIRMED":
      return { label: "Confirmed", tone: "confirmed" };
    case "CANCELLED":
      return { label: "Cancelled", tone: "cancelled" };
    default:
      return { label: titleCase(booking.bookingStatus), tone: "cancelled" };
  }
}

function paymentPill(booking) {
  const status = (booking.paymentStatus || "").toUpperCase();

  if (status === "REFUND_NEEDED")
    return { label: "Refund Needed", tone: "refund" };
  if (status === "REFUNDED") return { label: "Refunded", tone: "refunded" };

  switch (status) {
    case "":
      return { label: "Not paid", tone: "none" };
    case "SUBMITTED":
      return { label: "Submitted", tone: "submitted" };
    case "PAID":
      return { label: "Paid", tone: "paid" };
    case "REJECTED":
      return { label: "Rejected", tone: "rejected" };
    default:
      return { label: titleCase(status), tone: "none" };
  }
}

function cancelState(booking, cancellation, start, now) {
  if (cancellation) {
    switch (cancellation.cancellationStatus) {
      case "PENDING":
        return { enabled: false, note: "Cancellation requested" };
      case "REJECTED":
        return { enabled: false, note: "Request declined" };
      default:
        return { enabled: false, note: "Cancelled by admin" };
    }
  }

  if (booking.bookingStatus === "CANCELLED") {
    return { enabled: false, note: "Cancelled by admin" };
  }

  if (booking.expired) return { enabled: false, note: "Hold expired" };

  if (!["PENDING", "CONFIRMED"].includes(booking.bookingStatus)) {
    return { enabled: false, note: "" };
  }

  const cutoff = new Date(start.getTime() - CUTOFF_HOURS * HOUR_MS);

  if (now >= start) return { enabled: false, note: "Already started" };
  if (now >= cutoff) return { enabled: false, note: "Within 24-hour cutoff" };

  return {
    enabled: true,
    note: `Request cancellation before ${cutoff.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })}`,
  };
}

function describeBooking(booking, cancellation, now) {
  const start = toDateTime(booking.bookingDate, booking.startTime);
  const end = toDateTime(booking.bookingDate, booking.endTime);
  const gear = booking.gear ?? [];
  const status = bookingPill(booking);

  return {
    booking,
    start,
    upcoming:
      end > now && !booking.expired && booking.bookingStatus !== "CANCELLED",
    barTone: status.tone === "cancelled" ? "muted" : status.tone,
    day: start.getDate(),
    month: start.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    weekday: start.toLocaleDateString("en-US", { weekday: "short" }),
    timeRange: `${formatClock(booking.startTime)}–${formatClock(booking.endTime)}`,
    gearText:
      gear.length === 0
        ? "No gear"
        : gear.map((item) => `${item.quantity} × ${item.name}`).join(", "),
    status,
    payment: paymentPill(booking),
    cancel: cancelState(booking, cancellation, start, now),
    // A live, unpaid-or-unreviewed hold: let the player go back to the payment page.
    canOpenPayment:
      booking.bookingStatus === "PENDING" && !booking.expired && !cancellation,
  };
}

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tab, setTab] = useState("upcoming");
  const [now, setNow] = useState(() => new Date());
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedBooking) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape" && !submitting) {
        setSelectedBooking(null);
        setReason("");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [selectedBooking, submitting]);

  // Pure fetch, no state-setting here: the effect and the cancellation
  // handler below each apply the result to state themselves.
  const loadBookings = useCallback(async () => {
    const [bookingData, cancellationData] = await Promise.all([
      getMyBookings(),
      getMyCancellations(),
    ]);

    return { bookingData, cancellationData };
  }, []);

  useEffect(() => {
    let active = true;

    loadBookings()
      .then(({ bookingData, cancellationData }) => {
        if (active) {
          setBookings(bookingData);
          setCancellations(cancellationData);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadBookings]);

  // Re-check once a minute so the 24-hour cutoff and the Upcoming / History
  // split stay correct while the page is left open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const rows = useMemo(() => {
    const cancellationByBooking = new Map(
      cancellations.map((cancellation) => [
        cancellation.bookingId,
        cancellation,
      ]),
    );

    return bookings.map((booking) =>
      describeBooking(
        booking,
        cancellationByBooking.get(booking.bookingId),
        now,
      ),
    );
  }, [bookings, cancellations, now]);

  const upcoming = useMemo(
    () => rows.filter((row) => row.upcoming).sort((a, b) => a.start - b.start),
    [rows],
  );
  const history = useMemo(
    () => rows.filter((row) => !row.upcoming).sort((a, b) => b.start - a.start),
    [rows],
  );

  const visibleRows = tab === "upcoming" ? upcoming : history;

  const openCancellation = (booking) => {
    setSelectedBooking(booking);
    setReason("");
    setError("");
    setSuccess("");
  };

  const closeCancellation = () => {
    setSelectedBooking(null);
    setReason("");
  };

  const handleCancellation = async (event) => {
    event.preventDefault();

    if (!selectedBooking || !reason.trim()) {
      setError("Please provide a cancellation reason.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      await requestBookingCancellation(
        selectedBooking.bookingId,
        reason.trim(),
      );

      const { bookingData, cancellationData } = await loadBookings();
      setBookings(bookingData);
      setCancellations(cancellationData);

      setSelectedBooking(null);
      setReason("");
      setSuccess("Your cancellation request has been submitted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="mb-hero">
        <div className="mb-hero-inner">
          <svg
            className="mb-hero-court"
            viewBox="0 0 400 96"
            aria-hidden="true"
          >
            <g fill="none" stroke="#002752" strokeOpacity="0.2" strokeWidth="3">
              <rect x="1.5" y="1.5" width="397" height="93" />
              <line x1="120" y1="0" x2="120" y2="96" />
              <line x1="200" y1="0" x2="200" y2="96" />
              <line x1="280" y1="0" x2="280" y2="96" />
              <line x1="120" y1="48" x2="280" y2="48" />
            </g>
          </svg>

          <div className="mb-hero-text">
            <h1>YOUR GAMES.</h1>
            <p>Every booking, its status, and its payment in one place.</p>
          </div>

          <div className="mb-tabs" role="tablist" aria-label="Show bookings">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? "active" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mb-body">
        <p className="mb-guest-link">
          Booked without an account?{" "}
          <Link to="/find-booking">Find your guest booking</Link>.
        </p>
        {error && (
          <div className="mb-message error" role="alert">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-message success" role="status">
            {success}
          </div>
        )}

        {loading ? (
          <p className="mb-loading">Loading your bookings...</p>
        ) : visibleRows.length === 0 ? (
          <div className="mb-empty">
            <h2>
              {tab === "upcoming"
                ? "No upcoming bookings"
                : "No past bookings yet"}
            </h2>
            <p>
              {tab === "upcoming"
                ? "Pick a court and time to get your next game on the calendar."
                : "Games you have played, and holds that ran out, will show up here."}
            </p>
            {tab === "upcoming" && (
              <Link className="mb-empty-link" to="/schedule">
                Book a court
              </Link>
            )}
          </div>
        ) : (
          <div className="mb-list" role="tabpanel">
            {visibleRows.map((row) => (
              <article
                key={row.booking.bookingId}
                className={`mb-row is-${row.barTone}`}
              >
                <span className="mb-bar" aria-hidden="true" />

                <time className="mb-date" dateTime={row.booking.bookingDate}>
                  <strong>{row.day}</strong>
                  <span>{row.month}</span>
                </time>

                <div className="mb-court">
                  <h3>{row.booking.courtName}</h3>
                  <p>
                    {row.weekday} · {row.timeRange}
                  </p>
                </div>

                <div className="mb-meta">
                  <div className="mb-cell mb-gear-cell">
                    <span className="mb-label">Gear</span>
                    <span className="mb-gear" title={row.gearText}>
                      {row.gearText}
                    </span>
                  </div>

                  <div className="mb-cell">
                    <span className="mb-label">Total</span>
                    <span className="mb-total">
                      {formatPeso(row.booking.totalAmount)}
                    </span>
                  </div>

                  <div className="mb-cell">
                    <span className="mb-label">ID</span>
                    <span
                      className="mb-id"
                      title={row.booking.bookingReference}
                    >
                      #{row.booking.bookingId}
                    </span>
                  </div>

                  <div className="mb-cell mb-pill-cell mb-booking-cell">
                    <span className="mb-label">Booking</span>
                    <span className={`mb-pill ${row.status.tone}`}>
                      {row.status.label}
                    </span>
                  </div>

                  <div className="mb-cell mb-pill-cell mb-payment-cell">
                    <span className="mb-label">Payment</span>
                    {row.canOpenPayment ? (
                      <Link
                        className={`mb-pill mb-pill-link ${row.payment.tone}`}
                        to={`/payment/${row.booking.bookingId}`}
                      >
                        {row.payment.label === "Submitted"
                          ? "Submitted"
                          : `${row.payment.label} →`}
                      </Link>
                    ) : (
                      <span className={`mb-pill ${row.payment.tone}`}>
                        {row.payment.label}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mb-cancel">
                  <button
                    type="button"
                    disabled={!row.cancel.enabled}
                    onClick={() => openCancellation(row.booking)}
                  >
                    Request cancellation
                  </button>
                  {row.cancel.note && <small>{row.cancel.note}</small>}
                </div>
              </article>
            ))}
          </div>
        )}

        <aside className="mb-rule">
          <strong>CANCELLATION RULE</strong>
          <p>
            Request cancellation more than 24 hours before start time. Your
            request does not cancel the reservation until approved. Refunds
            follow the cancellation policy.
          </p>
        </aside>

        <p className="mb-legend">
          Payment status: Submitted = waiting for admin check · Paid · Rejected
          · Refund Needed · Refunded
        </p>
      </div>

      {selectedBooking && (
        <div className="mb-modal">
          <form
            className="mb-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mb-modal-title"
            onSubmit={handleCancellation}
          >
            <h2 id="mb-modal-title">Request cancellation?</h2>

            <p>
              {selectedBooking.courtName} · booking{" "}
              <strong>{selectedBooking.bookingReference}</strong>. Your request
              will be reviewed by the administrator. Refunds follow the
              cancellation policy.
            </p>

            <label htmlFor="cancellationReason">Reason for cancellation</label>

            <textarea
              id="cancellationReason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Please explain why you want to cancel this booking."
              rows={4}
              maxLength={2000}
              autoFocus
              required
            />

            {error && (
              <p className="mb-message error" role="alert">
                {error}
              </p>
            )}
            <div className="mb-modal-actions">
              <button
                type="button"
                className="mb-modal-back"
                onClick={closeCancellation}
                disabled={submitting}
              >
                Back
              </button>

              <button
                type="submit"
                className="mb-modal-submit"
                disabled={submitting || !reason.trim()}
              >
                {submitting ? "Submitting..." : "Send request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
