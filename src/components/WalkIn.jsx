import { useEffect, useState, useRef } from "react";
import { getPublicScheduleAll, getGuestBookingOptions } from "../playerApi";
import { createWalkIn } from "../adminApi";
export default function WalkIn({ onClose, onSaved }) {
  const [f, F] = useState({
    guestName: "",
    guestEmail: "",
    guestPhone: "",
    date: "",
    courtId: "",
    startTime: "",
    hours: 1,
  });
  const [schedule, S] = useState(null),
    [options, O] = useState(null),
    [gear, G] = useState({}),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [paid, P] = useState(false),
    [receipt, R] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    const d = dialog.current;
    const old = document.body.style.overflow;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, []);
  const change = (key, value) => {
    F((x) => ({
      ...x,
      [key]: value,
      ...(key === "date"
        ? { courtId: "", startTime: "" }
        : key === "courtId"
          ? { startTime: "" }
          : {}),
    }));
    if (!key.startsWith("guest")) {
      O(null);
      G({});
      P(false);
    }
    E("");
  };
  useEffect(() => {
    let live = true;
    S(null);
    if (f.date)
      getPublicScheduleAll(f.date)
        .then((x) => {
          if (live) S(x);
        })
        .catch((e) => {
          if (live) E(e.message);
        });
    return () => {
      live = false;
    };
  }, [f.date]);
  useEffect(() => {
    let live = true;
    O(null);
    G({});
    P(false);
    if (f.date && f.courtId && f.startTime)
      getGuestBookingOptions({ ...f })
        .then((x) => {
          if (live) O(x);
        })
        .catch((e) => {
          if (live) E(e.message);
        });
    return () => {
      live = false;
    };
  }, [f.date, f.courtId, f.startTime, f.hours]);
  const total = options
    ? Number(options.courtFee) +
      options.equipment.reduce(
        (a, e) => a + Number(e.rentalFee) * (gear[e.equipmentId] || 0),
        0,
      )
    : 0;
  const idx = schedule?.courts.findIndex(
    (c) => String(c.courtId) === f.courtId,
  );
  const submit = async (e) => {
    e.preventDefault();
    if (!paid || !options || busy) return;
    B(true);
    E("");
    try {
      const result = await createWalkIn(
        {
          ...f,
          courtId: Number(f.courtId),
          hours: options.hours,
          equipment: Object.entries(gear)
            .filter(([, q]) => q > 0)
            .map(([id, quantity]) => ({ equipmentId: Number(id), quantity })),
        },
        total.toFixed(2),
      );
      R(result);
      onSaved();
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  return (
    <dialog
      ref={dialog}
      className="reservation-panel walk-modal"
      aria-label="Walk-in reservation"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 className="walk-title">New walk-in reservation</h2>
      {receipt ? (
        <>
          <p>Confirmed · Cash paid · {receipt.bookingReference}</p>
          <p>Guest access code (give privately to customer):</p>
          <input readOnly value={receipt.guestAccessToken || ""} />
          <p>Booking ID: {receipt.bookingId}</p>
          <button onClick={onClose}>Done</button>
        </>
      ) : (
        <form onSubmit={submit} className="reservation-filters">
          <div className="walk-body">
            <fieldset disabled={busy} className="walk-fields">
              <h3 className="walk-section">Customer information</h3>
              {[
                ["guestName", "Full name", "text"],
                ["guestEmail", "Email", "email"],
                ["guestPhone", "Contact number", "tel"],
              ].map(([k, l, t]) => (
                <label key={k}>
                  {l}
                  <input
                    required
                    type={t}
                    value={f[k]}
                    onChange={(e) => change(k, e.target.value)}
                  />
                </label>
              ))}
              <h3 className="walk-section">Reservation details</h3>
              <label>
                Booking date
                <input
                  required
                  type="date"
                  value={f.date}
                  onChange={(e) => change("date", e.target.value)}
                />
              </label>
              <label>
                Court
                <select
                  required
                  value={f.courtId}
                  onChange={(e) => change("courtId", e.target.value)}
                >
                  <option value="">Select court</option>
                  {schedule?.courts.map((c) => (
                    <option key={c.courtId} value={c.courtId}>
                      {c.courtName}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start time
                <select
                  required
                  value={f.startTime}
                  onChange={(e) => change("startTime", e.target.value)}
                >
                  <option value="">Select time</option>
                  {schedule?.slots
                    .filter((s) => s.statuses[idx] === "AVAILABLE")
                    .map((s) => (
                      <option key={s.slotId} value={s.startTime}>
                        {s.startTime}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Hours
                <select
                  value={f.hours}
                  onChange={(e) => change("hours", Number(e.target.value))}
                >
                  {[1, 2, 3].map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
              {options && (
                <>
                  <p className="walk-duration">
                    Available duration: {options.hours} hour(s)
                  </p>
                  <h3 className="walk-section">Optional equipment</h3>
                  {options.equipment.map((e) => (
                    <label key={e.equipmentId}>
                      {e.name} (₱{e.rentalFee}; {e.available} available)
                      <span className="walk-stepper">
                        <button
                          type="button"
                          aria-label={`Decrease ${e.name}`}
                          disabled={!(gear[e.equipmentId] > 0)}
                          onClick={() => {
                            G((x) => ({
                              ...x,
                              [e.equipmentId]: Math.max(
                                0,
                                (x[e.equipmentId] || 0) - 1,
                              ),
                            }));
                            P(false);
                          }}
                        >
                          −
                        </button>
                        <output>{gear[e.equipmentId] || 0}</output>
                        <button
                          type="button"
                          aria-label={`Increase ${e.name}`}
                          disabled={(gear[e.equipmentId] || 0) >= e.available}
                          onClick={() => {
                            G((x) => ({
                              ...x,
                              [e.equipmentId]: Math.min(
                                e.available,
                                (x[e.equipmentId] || 0) + 1,
                              ),
                            }));
                            P(false);
                          }}
                        >
                          +
                        </button>
                      </span>
                    </label>
                  ))}
                  <div className="walk-total">
                    <span>
                      Court fee: ₱{Number(options.courtFee).toFixed(2)}
                    </span>
                    <span>
                      Equipment fee: ₱
                      {(total - Number(options.courtFee)).toFixed(2)}
                    </span>
                    <strong>Total: ₱{total.toFixed(2)}</strong>
                  </div>
                  <label className="walk-paid">
                    <input
                      type="checkbox"
                      checked={paid}
                      onChange={(e) => P(e.target.checked)}
                    />{" "}
                    Cash received in full
                  </label>
                </>
              )}
            </fieldset>
            {error && <p role="alert">{error}</p>}
          </div>
          <div className="reservation-actions">
            <button type="button" disabled={busy} onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !paid || !options || options.hours !== f.hours}
            >
              Confirm reservation
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
