import { useEffect, useState } from "react";
import {
  adminGetCourts,
  getAdminReservations,
  recordCash,
  cancelByFacility,
} from "../adminApi";
import "./AdminReservations.css";
import AdminActionDialog from "./AdminActionDialog";
import WalkIn from "./WalkIn";
const empty = {
  search: "",
  from: "",
  to: "",
  courtId: "",
  status: "",
  payment: "",
};
const label = (value) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const money = (value) =>
  Number(value).toLocaleString("en-PH", { style: "currency", currency: "PHP" });
const dateLabel = (value) =>
  new Date(value + "T00:00:00").toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const timeLabel = (value) =>
  value
    ? new Date("2000-01-01T" + value).toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
export default function AdminReservations() {
  const [walk, setWalk] = useState(false);
  const [cashBusy, setCashBusy] = useState(false);
  const [cashError, setCashError] = useState("");
  const [action, setAction] = useState(null);
  const execute = async (reason) => {
    if (cashBusy || !action) return;
    setCashBusy(true);
    setCashError("");
    try {
      const b = action.booking;
      if (action.type === "cash") await recordCash(b.bookingId, b.totalAmount);
      else await cancelByFacility(b.bookingId, reason);
      setAction(null);
      setRevision((r) => r + 1);
    } catch (e) {
      setCashError(e.message);
    } finally {
      setCashBusy(false);
    }
  };
  const openAction = (type, booking) => {
    setCashError("");
    setAction({ type, booking });
  };
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [courts, setCourts] = useState([]);
  const [courtError, setCourtError] = useState("");
  useEffect(() => {
    let live = true;
    adminGetCourts()
      .then((v) => {
        if (live) setCourts(v);
      })
      .catch((e) => {
        if (live) setCourtError(e.message);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    setData(null);
    getAdminReservations(filters, page)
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
  }, [filters, page, revision]);
  const field = (key) => ({
    value: draft[key],
    onChange: (e) => setDraft((d) => ({ ...d, [key]: e.target.value })),
  });
  const select = (key, title, values) => (
    <label>
      {title}
      <select {...field(key)}>
        <option value="">All</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {label(v)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">ADMINISTRATION</span>
          <h1>Booking Management</h1>
          <p>View registered and guest reservations.</p>
        </div>
      </header>
      <section className="reservation-panel">
        <div className="reservation-heading">
          <div>
            <h2>All reservations</h2>
            <p>Registered and guest bookings</p>
          </div>
          <button className="walk-primary" onClick={() => setWalk(true)}>
            + New walk-in
          </button>
        </div>
        {walk && (
          <WalkIn
            onClose={() => setWalk(false)}
            onSaved={() => setRevision((r) => r + 1)}
          />
        )}
        {action && (
          <AdminActionDialog
            title={
              action.type === "cash"
                ? "Record cash payment"
                : "Cancel reservation"
            }
            message={
              action.type === "cash"
                ? `Confirm cash received in full: ${money(action.booking.totalAmount)}.`
                : `Cancel ${action.booking.bookingReference}? Verified payments will require a full refund.`
            }
            reasonRequired={action.type === "cancel"}
            confirmLabel={
              action.type === "cash" ? "Record cash" : "Cancel reservation"
            }
            busy={cashBusy}
            error={cashError}
            onConfirm={execute}
            onClose={() => setAction(null)}
          />
        )}
        <form
          className="reservation-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setFilters({ ...draft });
          }}
        >
          <label>
            Search
            <input
              {...field("search")}
              maxLength={200}
              placeholder="Customer name or reference"
            />
          </label>
          <label>
            From date
            <input type="date" {...field("from")} max={draft.to || undefined} />
          </label>
          <label>
            To date
            <input type="date" {...field("to")} min={draft.from || undefined} />
          </label>
          <label>
            Court
            <select {...field("courtId")}>
              <option value="">All courts</option>
              {courts.map((c) => (
                <option key={c.courtId} value={c.courtId}>
                  {c.courtName}
                </option>
              ))}
            </select>
          </label>
          {select("status", "Booking status", [
            "PENDING",
            "CONFIRMED",
            "CANCELLED",
            "EXPIRED",
          ])}
          {select("payment", "Payment status", [
            "UNPAID",
            "PENDING",
            "SUBMITTED",
            "PAID",
            "REJECTED",
            "REFUND_NEEDED",
            "REFUNDED",
          ])}
          <div className="reservation-actions">
            <button type="submit">Apply filters</button>
            <button
              type="button"
              onClick={() => {
                setDraft(empty);
                setFilters({ ...empty });
                setPage(0);
              }}
            >
              Reset
            </button>
            <button type="button" onClick={() => setRevision((r) => r + 1)}>
              Refresh
            </button>
          </div>
        </form>
        {courtError && (
          <p role="alert">Court filter unavailable: {courtError}</p>
        )}
        {loading && <p role="status">Loading reservations…</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button onClick={() => setRevision((r) => r + 1)}>Retry</button>
          </p>
        )}
        {data && (
          <>
            <div className="reservation-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Reservation</th>
                    <th>Customer</th>
                    <th>Court / Schedule</th>
                    <th>Total</th>
                    <th>Booking</th>
                    <th>Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((b) => (
                    <tr key={b.bookingId}>
                      <td>{b.bookingReference}</td>
                      <td>
                        {b.customerName || "—"}
                        <small>{b.guest ? "Guest" : "Registered"}</small>
                        <small>{b.email}</small>
                        {b.guestPhone && <small>{b.guestPhone}</small>}
                      </td>
                      <td>
                        {b.courtName}
                        <small>{dateLabel(b.bookingDate)}</small>
                        <small>
                          {timeLabel(b.startTime)} – {timeLabel(b.endTime)}
                        </small>
                      </td>
                      <td>{money(b.totalAmount)}</td>
                      <td>
                        <span
                          className={`reservation-status status-${b.bookingStatus.toLowerCase()}`}
                        >
                          {label(b.bookingStatus)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`reservation-status status-${b.paymentStatus.toLowerCase()}`}
                        >
                          {label(b.paymentStatus)}
                        </span>
                      </td>
                      <td>
                        <div className="reservation-row-actions">
                          {b.bookingStatus === "PENDING" &&
                            ["UNPAID", "REJECTED"].includes(
                              b.paymentStatus,
                            ) && (
                              <button
                                disabled={cashBusy}
                                onClick={() => openAction("cash", b)}
                              >
                                Record cash
                              </button>
                            )}
                          {["PENDING", "CONFIRMED"].includes(
                            b.bookingStatus,
                          ) && (
                            <button
                              className="reservation-danger"
                              disabled={cashBusy}
                              onClick={() => openAction("cancel", b)}
                            >
                              Cancel reservation
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.content.length && <p>No matching reservations.</p>}
            <div className="reservation-pagination">
              <span>
                {data.totalElements} reservations · Page{" "}
                {data.totalPages ? page + 1 : 0} of {data.totalPages}
              </span>
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                disabled={page + 1 >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
