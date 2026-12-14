import { useEffect, useState } from "react";
import { getWeeklyReport } from "../reportApi";
import "./WeeklyReportsPage.css";
const money = (n) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    n,
  );
const day = (s) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const shift = (s, n) => {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export default function WeeklyReportsPage() {
  const [date, setDate] = useState(""),
    [report, setReport] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setReport(null);
    getWeeklyReport(date)
      .then((r) => {
        if (active) setReport(r);
      })
      .catch((e) => {
        if (active) setError("Unable to load the weekly report. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, version]);
  return (
    <section className="weekly-report adm-content">
      <header className="admin-page-header">
        <div className="report-heading">
          <div>
            <span className="admin-page-eyebrow">ADMINISTRATION</span>
            <h1>Weekly Reports</h1>
            <p>Monitor reservations, collections and refunds.</p>
          </div>
        </div>
      </header>
      <div className="report-panel report-controls">
        <button
          className="adm-btn"
          disabled={!report || loading}
          onClick={() => setDate(shift(report.start, -7))}
        >
          Previous week
        </button>
        <label>
          Choose a date{" "}
          <input
            type="date"
            value={date || report?.start || ""}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button
          className="adm-btn"
          disabled={!report || loading}
          onClick={() => setDate(shift(report.start, 7))}
        >
          Next week
        </button>
        <button
          className="adm-btn"
          onClick={() => {
            setDate("");
            setVersion((v) => v + 1);
          }}
        >
          Current week
        </button>
        <button className="adm-btn" onClick={() => setVersion((v) => v + 1)}>
          Refresh
        </button>
      </div>
      {loading && <p role="status">Loading report…</p>}
      {error && (
        <div role="alert" className="report-panel report-error">
          {error}{" "}
          <button className="adm-btn" onClick={() => setVersion((v) => v + 1)}>
            Retry
          </button>
        </div>
      )}
      {!loading && report && (
        <>
          <h2>
            {day(report.start)} – {day(report.end)}
          </h2>
          <div className="report-metrics">
            {[
              ["Total reservations", report.totalReservations],
              ["Gross collections", money(report.gross)],
              ["Completed refunds", money(report.refunds)],
              ["Net collections", money(report.net)],
            ].map(([k, v]) => (
              <div className="report-panel" key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="report-columns">
            <div className="report-panel">
              <h3>Reservation breakdown</h3>
              <p>By scheduled booking date; current status.</p>
              {Object.entries(report.reservations).map(([k, v]) => (
                <div className="report-line" key={k}>
                  <span>{k.toLowerCase()}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <div className="report-panel">
              <h3>Financial breakdown</h3>
              <p>By payment and refund processing date (Philippine time).</p>
              {Object.entries(report.collections).map(([k, v]) => (
                <div className="report-line" key={k}>
                  <span>
                    {k === "GCASH" ? "GCash" : k === "CASH" ? "Cash" : k}{" "}
                    collections
                  </span>
                  <strong>{money(v)}</strong>
                </div>
              ))}
              {[
                ["Gross collections", report.gross],
                ["Completed refunds", -report.refunds],
                ["Net collections", report.net],
                ["Outstanding refunds (all dates)", report.outstanding],
              ].map(([k, v]) => (
                <div className="report-line" key={k}>
                  <span>{k}</span>
                  <strong>{money(v)}</strong>
                </div>
              ))}
            </div>
          </div>
          {(report.missingTimestamps > 0 ||
            report.missingRefundAmounts > 0) && (
            <div role="status" className="report-panel">
              Historical data warning (all dates): {report.missingTimestamps}{" "}
              payment records have missing financial timestamps;{" "}
              {report.missingRefundAmounts} refund records lack a valid refund
              amount. Affected figures may be incomplete.
            </div>
          )}
        </>
      )}
    </section>
  );
}
