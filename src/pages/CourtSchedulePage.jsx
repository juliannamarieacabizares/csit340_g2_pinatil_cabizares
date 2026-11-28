
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getScheduleAll, getCourts } from '../playerApi';
import CourtArt from '../components/CourtArt';
import './CourtSchedulePage.css';

const MAX_HOURS = 3;

function toDateString(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + n);
  return toDateString(d);
}

function label(t) {
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${ampm}`;
}

// Short label for a time-slot chip.
function slotRange(startTime, endTime) {
  const parse = (t) => {
    const [h, m] = t.split(':').map(Number);
    return { h, m, ampm: h % 24 >= 12 ? 'PM' : 'AM' };
  };

  const clock = ({ h, m }) => {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return m ? `${h12}:${String(m).padStart(2, '0')}` : `${h12}`;
  };

  const a = parse(startTime);
  const b = parse(endTime);

  return a.ampm === b.ampm
    ? `${clock(a)}–${clock(b)} ${b.ampm}`
    : `${clock(a)} ${a.ampm}–${clock(b)} ${b.ampm}`;
}

function fullDate(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function shortDate(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function peso(n) {
  return `₱${Number(n).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function rate(n) {
  return `${peso(n).replace('.00', '')}/hr`;
}

const STATUS_TEXT = {
  AVAILABLE: 'Available',
  PENDING_HOLD: 'Pending',
  RESERVED: 'Reserved',
  PAST: 'Unavailable',
  CLOSED: 'Unavailable',
};

export default function CourtSchedulePage() {
  const navigate = useNavigate();
  const dateInputRef = useRef(null);
  const availabilityRef = useRef(null);
  const today = toDateString(new Date());

  // Explore-courts data.
  const [courtsList, setCourtsList] = useState([]);
  const [courtsLoading, setCourtsLoading] = useState(true);
  const [courtsError, setCourtsError] = useState('');

  // Court showcase and selection.
  const [exploreView, setExploreView] = useState('gallery');
  const [selectedCourtId, setSelectedCourtId] = useState(null);

  // Availability data for the selected date.
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hidePast, setHidePast] = useState(true);
  const [scheduleView, setScheduleView] = useState('single');

  const [pick, setPick] = useState(null);
  const [hours, setHours] = useState(1);

  // Load the court showcase once.
  useEffect(() => {
    let active = true;

    getCourts()
      .then((result) => {
        if (active) setCourtsList(result);
      })
      .catch((e) => {
        if (active) setCourtsError(e.message);
      })
      .finally(() => {
        if (active) setCourtsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load the schedule for the selected date.
  useEffect(() => {
    let active = true;

    getScheduleAll(date)
      .then((result) => {
        if (active) setData(result);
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
  }, [date]);

  // Scroll to availability when a court is selected.
  useEffect(() => {
    if (selectedCourtId && availabilityRef.current) {
      availabilityRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedCourtId]);

  function changeDate(newDate) {
    if (newDate === date) return;

    setPick(null);
    setHours(1);
    setError('');
    setLoading(true);
    setDate(newDate);
  }

  function selectCourt(courtId) {
    setSelectedCourtId(courtId);
    setScheduleView('single');
    setPick(null);
    setHours(1);
  }

  function changeCourt() {
    setSelectedCourtId(null);
    setPick(null);
    setHours(1);
  }

  const courts = data?.courts ?? [];
  const slots = data?.slots ?? [];

  const allClosed =
    slots.length > 0 &&
    slots.every((s) =>
      s.statuses.every((st) => st === 'CLOSED')
    );

  const rows = slots
    .map((slot, idx) => ({ slot, idx }))
    .filter(
      ({ slot }) =>
        !hidePast || slot.statuses[0] !== 'PAST'
    );

  const selectedCourtIndex = courts.findIndex(
    (c) => c.courtId === selectedCourtId
  );

  const selectedCourt =
    selectedCourtIndex >= 0
      ? courts[selectedCourtIndex]
      : null;

  const selectedInfo =
    courtsList.find(
      (c) => c.courtId === selectedCourtId
    ) ?? selectedCourt;

  let availabilityTitle = 'Availability';
  let availabilitySub = 'Compare every court for this day.';

  if (scheduleView === 'all') {
    availabilityTitle = 'All courts — Availability';
  } else if (selectedInfo) {
    availabilityTitle =
      `${selectedInfo.courtName} — Availability`;

    availabilitySub = [
      selectedInfo.description,
      rate(selectedInfo.hourlyRate),
    ]
      .filter(Boolean)
      .join(' · ');
  } else {
    availabilitySub = 'Loading…';
  }

  // Determine consecutive available hours.
  let maxHours = 0;

  if (pick) {
    for (let i = 0; i < MAX_HOURS; i += 1) {
      const s = slots[pick.slotIndex + i];

      if (
        s &&
        s.statuses[pick.courtIndex] === 'AVAILABLE'
      ) {
        maxHours += 1;
      } else {
        break;
      }
    }
  }

  const effectiveHours = Math.min(
    hours,
    maxHours || 1
  );

  function isPicked(courtIndex, slotIndex) {
    return Boolean(
      pick &&
        pick.courtIndex === courtIndex &&
        slotIndex >= pick.slotIndex &&
        slotIndex < pick.slotIndex + effectiveHours
    );
  }

  function clearPick() {
    setPick(null);
    setHours(1);
  }

  function handleCellClick(courtIndex, slotIndex) {
    if (isPicked(courtIndex, slotIndex)) {
      clearPick();
      return;
    }

    setPick({ courtIndex, slotIndex });
    setHours(1);

    const clickedCourt = courts[courtIndex];

    if (
      clickedCourt &&
      clickedCourt.courtId !== selectedCourtId
    ) {
      setSelectedCourtId(clickedCourt.courtId);
    }
  }

  function openDatePicker() {
    const input = dateInputRef.current;

    if (!input) return;

    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  // Pass the booking selection through the URL.
  function handleBook() {
    const court = courts[pick.courtIndex];
    const start = slots[pick.slotIndex];

    const params = new URLSearchParams({
      courtId: court.courtId,
      date,
      startTime: start.startTime,
      hours: effectiveHours,
    });

    navigate(`/booking?${params}`);
  }

  const pickedCourt = pick
    ? courts[pick.courtIndex]
    : null;

  const startSlot = pick
    ? slots[pick.slotIndex]
    : null;

  const endSlot = pick
    ? slots[pick.slotIndex + effectiveHours - 1]
    : null;

  const fee = pickedCourt
    ? effectiveHours * Number(pickedCourt.hourlyRate)
    : 0;

  const hasCourts =
    !courtsLoading &&
    !courtsError &&
    courtsList.length > 0;

  return (
    <>
      {/* Lime banner — no date picker */}
      <section className="cs-hero">
        <div className="cs-hero-inner">
          <svg
            className="cs-hero-court"
            viewBox="0 0 400 96"
            aria-hidden="true"
          >
            <g
              fill="none"
              stroke="#002752"
              strokeOpacity="0.2"
              strokeWidth="3"
            >
              <rect
                x="1.5"
                y="1.5"
                width="397"
                height="93"
              />
              <line
                x1="120"
                y1="0"
                x2="120"
                y2="96"
              />
              <line
                x1="200"
                y1="0"
                x2="200"
                y2="96"
              />
              <line
                x1="280"
                y1="0"
                x2="280"
                y2="96"
              />
              <line
                x1="120"
                y1="48"
                x2="280"
                y2="48"
              />
            </g>
          </svg>

          <div className="cs-hero-text">
            <h1>PICK YOUR HOUR.</h1>
            <p>Open slots are white. Tap one to grab it!</p>
          </div>
        </div>
      </section>

      <div
        className={`pl-container cs-page${pick ? ' has-bar' : ''}`}
      >
        {/* Explore courts */}
        <section
          className="cs-showcase"
          aria-label="Explore courts"
        >
          <div className="cs-showcase-head">
            <h2>Explore courts</h2>

            <div
              className="cs-view-toggle"
              role="group"
              aria-label="Showcase view"
            >
              <button
                type="button"
                className={
                  exploreView === 'gallery' ? 'on' : ''
                }
                aria-pressed={exploreView === 'gallery'}
                onClick={() => setExploreView('gallery')}
              >
                Gallery
              </button>

              <button
                type="button"
                className={
                  exploreView === 'map' ? 'on' : ''
                }
                aria-pressed={exploreView === 'map'}
                onClick={() => setExploreView('map')}
              >
                Facility map
              </button>
            </div>
          </div>

          {courtsLoading && (
            <p className="cs-empty">Loading courts…</p>
          )}

          {courtsError && (
            <p className="cs-error" role="alert">
              {courtsError}
            </p>
          )}

          {!courtsLoading &&
            !courtsError &&
            courtsList.length === 0 && (
              <p className="cs-empty">
                No courts are available right now.
              </p>
            )}

          {/* Court gallery */}
          {hasCourts && exploreView === 'gallery' && (
            <div className="cs-gallery">
              {courtsList.map((c, i) => {
                const isSelected =
                  selectedCourtId === c.courtId;

                return (
                  <article
                    key={c.courtId}
                    className={`cs-card${isSelected ? ' picked' : ''}`}
                  >
                    <CourtArt
                      index={i}
                      className="cs-card-art"
                    />

                    <div className="cs-card-row">
                      <h3>{c.courtName}</h3>

                      <span className="rate">
                        {rate(c.hourlyRate)}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="cs-card-cta"
                      aria-pressed={isSelected}
                      onClick={() => selectCourt(c.courtId)}
                    >
                      {isSelected
                        ? 'Selected ✓'
                        : 'View availability'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Facility map */}
          {hasCourts && exploreView === 'map' && (
            <div className="cs-map">
              <div className="cs-map-floor">
                {courtsList.map((c) => {
                  const isSelected =
                    selectedCourtId === c.courtId;

                  return (
                    <button
                      type="button"
                      key={c.courtId}
                      className={`cs-map-court${isSelected ? ' picked' : ''}`}
                      onClick={() => selectCourt(c.courtId)}
                      aria-pressed={isSelected}
                    >
                      <span
                        className="cs-map-net"
                        aria-hidden="true"
                      />

                      <span className="cs-map-info">
                        <strong>{c.courtName}</strong>
                        <small>{rate(c.hourlyRate)}</small>
                      </span>

                      {isSelected && (
                        <em className="cs-map-tag">
                          Selected ✓
                        </em>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="cs-map-hint">
                Tap a court on the map to check its availability.
              </p>
            </div>
          )}
        </section>

        {/* Prompt before selecting a court */}
        {hasCourts && !selectedCourtId && (
          <p className="cs-prompt">
            Select a court above to see its availability.
          </p>
        )}

        {/* Court availability */}
        {selectedCourtId && (
          <section
            className="cs-availability"
            aria-label="Court availability"
            ref={availabilityRef}
          >
            <div className="cs-availability-head">
              <div>
                <h2>{availabilityTitle}</h2>
                <p>{availabilitySub}</p>
              </div>

              <button
                type="button"
                className="cs-change-court"
                onClick={changeCourt}
              >
                ← Change court
              </button>
            </div>

            <div className="cs-controls">
              {/* Date picker relocated from the banner */}
              <div className="cs-date">
                <button
                  type="button"
                  className="cs-date-arrow"
                  aria-label="Previous day"
                  disabled={date <= today}
                  onClick={() =>
                    changeDate(addDays(date, -1))
                  }
                >
                  ‹
                </button>

                <button
                  type="button"
                  className="cs-date-label"
                  onClick={openDatePicker}
                >
                  {fullDate(date)}
                </button>

                <input
                  ref={dateInputRef}
                  className="cs-date-input"
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={date}
                  min={today}
                  onChange={(e) =>
                    e.target.value &&
                    changeDate(e.target.value)
                  }
                />

                <button
                  type="button"
                  className="cs-date-arrow"
                  aria-label="Next day"
                  onClick={() =>
                    changeDate(addDays(date, 1))
                  }
                >
                  ›
                </button>
              </div>

              <label className="cs-hide-past">
                <input
                  type="checkbox"
                  checked={hidePast}
                  onChange={(e) =>
                    setHidePast(e.target.checked)
                  }
                />
                Hide past slots
              </label>

              <div
                className="cs-view-toggle"
                role="group"
                aria-label="Availability view"
              >
                <button
                  type="button"
                  className={
                    scheduleView === 'single' ? 'on' : ''
                  }
                  aria-pressed={scheduleView === 'single'}
                  onClick={() => setScheduleView('single')}
                >
                  This court
                </button>

                <button
                  type="button"
                  className={
                    scheduleView === 'all' ? 'on' : ''
                  }
                  aria-pressed={scheduleView === 'all'}
                  onClick={() => setScheduleView('all')}
                >
                  All courts
                </button>
              </div>
            </div>

            {/* Legend */}
            <ul className="cs-legend" aria-label="Legend">
              <li>
                <span className="sw available" />
                Available
              </li>
              <li>
                <span className="sw pending" />
                Pending
              </li>
              <li>
                <span className="sw reserved" />
                Reserved
              </li>
              <li>
                <span className="sw unavailable" />
                Unavailable
              </li>
              <li>
                <span className="sw selected" />
                Selected
              </li>
            </ul>

            {error && (
              <p className="cs-error" role="alert">
                {error}
              </p>
            )}

            {allClosed && (
              <p className="cs-notice">
                The facility is closed on this day.
              </p>
            )}

            {scheduleView === 'single' ? (
              <section
                className="cs-board cs-single"
                aria-label="Selected court schedule"
              >
                {loading && (
                  <p className="cs-empty">
                    Loading schedule…
                  </p>
                )}

                {!loading &&
                  rows.length === 0 &&
                  !error && (
                    <p className="cs-empty">
                      No hours to show for this day.
                    </p>
                  )}

                {!loading &&
                  rows.length > 0 &&
                  selectedCourtIndex >= 0 && (
                    <div className="cs-slots">
                      {rows.map(({ slot: s, idx: si }) => {
                        const st =
                          s.statuses[selectedCourtIndex];

                        const picked = isPicked(
                          selectedCourtIndex,
                          si
                        );

                        const text = slotRange(
                          s.startTime,
                          s.endTime
                        );

                        if (picked) {
                          return (
                            <button
                              key={s.slotId}
                              type="button"
                              className="cs-slot selected"
                              aria-pressed="true"
                              onClick={() =>
                                handleCellClick(
                                  selectedCourtIndex,
                                  si
                                )
                              }
                            >
                              {text}
                              <span className="cs-sr">
                                , selected
                              </span>
                            </button>
                          );
                        }

                        if (st === 'AVAILABLE') {
                          return (
                            <button
                              key={s.slotId}
                              type="button"
                              className="cs-slot available"
                              aria-pressed="false"
                              onClick={() =>
                                handleCellClick(
                                  selectedCourtIndex,
                                  si
                                )
                              }
                            >
                              {text}
                              <span className="cs-sr">
                                , available
                              </span>
                            </button>
                          );
                        }

                        const cls =
                          st === 'PENDING_HOLD'
                            ? 'pending'
                            : st === 'RESERVED'
                              ? 'reserved'
                              : 'unavailable';

                        return (
                          <div
                            key={s.slotId}
                            className={`cs-slot ${cls}`}
                            title={
                              st === 'PENDING_HOLD'
                                ? 'Held while payment is pending'
                                : undefined
                            }
                          >
                            {text}

                            <span className="cs-sr">
                              ,{' '}
                              {(
                                STATUS_TEXT[st] ??
                                'Unavailable'
                              ).toLowerCase()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </section>
            ) : (
              <section
                className="cs-board"
                aria-label="Court schedule"
              >
                {loading && (
                  <p className="cs-empty">
                    Loading schedule…
                  </p>
                )}

                {!loading &&
                  courts.length === 0 &&
                  !error && (
                    <p className="cs-empty">
                      No courts are available right now.
                    </p>
                  )}

                {!loading && courts.length > 0 && (
                  <div
                    className="cs-grid"
                    style={{ '--courts': courts.length }}
                  >
                    <div className="cs-row cs-head">
                      <div className="cs-timehead">
                        Time
                      </div>

                      {courts.map((c) => (
                        <div
                          key={c.courtId}
                          className="cs-courthead"
                        >
                          <strong>{c.courtName}</strong>

                          {c.description && (
                            <span className="desc">
                              {c.description}
                            </span>
                          )}

                          <span className="rate">
                            {rate(c.hourlyRate)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {rows.map(({ slot: s, idx: si }) => (
                      <div
                        key={s.slotId}
                        className="cs-row"
                      >
                        <div className="cs-time">
                          {label(s.startTime)}
                        </div>

                        {courts.map((c, ci) => {
                          const st = s.statuses[ci];
                          const picked = isPicked(ci, si);

                          const joinUp =
                            picked && isPicked(ci, si - 1);

                          const joinDown =
                            picked && isPicked(ci, si + 1);

                          const wrapClass =
                            `cs-cell-wrap${joinUp ? ' join-up' : ''}${joinDown ? ' join-down' : ''}`;

                          if (picked) {
                            return (
                              <div
                                key={c.courtId}
                                className={wrapClass}
                              >
                                <button
                                  type="button"
                                  className="cs-cell selected"
                                  aria-pressed="true"
                                  onClick={() =>
                                    handleCellClick(ci, si)
                                  }
                                >
                                  Selected
                                </button>
                              </div>
                            );
                          }

                          if (st === 'AVAILABLE') {
                            return (
                              <div
                                key={c.courtId}
                                className={wrapClass}
                              >
                                <button
                                  type="button"
                                  className="cs-cell available"
                                  aria-pressed="false"
                                  onClick={() =>
                                    handleCellClick(ci, si)
                                  }
                                >
                                  Available
                                </button>
                              </div>
                            );
                          }

                          const cls =
                            st === 'PENDING_HOLD'
                              ? 'pending'
                              : st === 'RESERVED'
                                ? 'reserved'
                                : 'unavailable';

                          const tip =
                            st === 'PENDING_HOLD'
                              ? 'Held while payment is pending'
                              : undefined;

                          return (
                            <div
                              key={c.courtId}
                              className={wrapClass}
                            >
                              <div
                                className={`cs-cell ${cls}`}
                                title={tip}
                              >
                                {STATUS_TEXT[st] ??
                                  'Unavailable'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </section>
        )}
      </div>

      {/* Compact booking summary */}
      {pick && (
        <section
          className="cs-bar"
          aria-label="Your selection"
        >
          <div className="cs-bar-inner">
            <div className="cs-bar-info">
              <strong>{pickedCourt.courtName}</strong>

              <span>
                {shortDate(date)} ·{' '}
                {label(startSlot.startTime)} –{' '}
                {label(endSlot.endTime)}
              </span>
            </div>

            <div
              className="cs-bar-dur"
              role="group"
              aria-label="Duration"
            >
              {[1, 2, 3].map((h) => (
                <button
                  key={h}
                  type="button"
                  disabled={h > maxHours}
                  className={
                    effectiveHours === h ? 'on' : ''
                  }
                  title={
                    h > maxHours
                      ? 'The next hour is not available'
                      : undefined
                  }
                  onClick={() => setHours(h)}
                >
                  {h} {h === 1 ? 'hr' : 'hrs'}
                </button>
              ))}
            </div>

            <div className="cs-bar-fee">
              <small>Court fee</small>
              <strong>{peso(fee)}</strong>
            </div>

            <div className="cs-bar-actions">
              <button
                type="button"
                className="cs-clear"
                onClick={clearPick}
              >
                Clear
              </button>

              <button
                type="button"
                className="cs-continue"
                onClick={handleBook}
              >
                Continue to booking →
              </button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
