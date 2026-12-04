import { useCallback, useEffect, useState } from 'react';
import {
  getPendingCancellations,
  approveCancellation,
  rejectCancellation,
  getPendingPayments,
  confirmPayment,
  rejectPayment,
} from '../authApi';
import './AdminPage.css';

export default function AdminPage() {
  const [error, setError] = useState('');
  const [cancellations, setCancellations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [success, setSuccess] = useState('');

  const loadCancellations = useCallback(async () => {
    const data = await getPendingCancellations();
    setCancellations(data);
  }, []);

  const loadPayments = useCallback(async () => {
    const data = await getPendingPayments();
    setPayments(data);
  }, []);

  // Both lists depend on each other (an approved cancellation removes a payment
  // from the list), so every action reloads both.
  const loadAll = useCallback(
    () => Promise.all([loadCancellations(), loadPayments()]),
    [loadCancellations, loadPayments]
  );

  useEffect(() => {
    let active = true;

    Promise.all([
      getPendingCancellations(),
      getPendingPayments(),
    ])
      .then(([cancellationData, paymentData]) => {
        if (active) {
          setCancellations(cancellationData);
          setPayments(paymentData);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount) => {
    return `₱${Number(amount).toFixed(2)}`;
  };

  const formatBookingDate = (date) => {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const handleDecision = async (cancellationId, action) => {
    const actionLabel = action === 'approve' ? 'approve' : 'reject';

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel} this cancellation request?`
    );

    if (!confirmed) return;

    setProcessingId(cancellationId);
    setError('');
    setSuccess('');

    try {
      if (action === 'approve') {
        await approveCancellation(cancellationId);
        setSuccess('Cancellation request approved successfully.');
      } else {
        await rejectCancellation(cancellationId);
        setSuccess('Cancellation request rejected successfully.');
      }

      await loadAll();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handlePaymentDecision = async (paymentId, action) => {
    const actionLabel = action === 'confirm' ? 'confirm' : 'reject';

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel} this payment?`
    );

    if (!confirmed) return;

    setProcessingId(paymentId);
    setError('');
    setSuccess('');

    try {
      if (action === 'confirm') {
        await confirmPayment(paymentId);
        setSuccess('Payment confirmed. The booking is now confirmed.');
      } else {
        await rejectPayment(paymentId);
        setSuccess('Payment rejected. The player has 30 minutes to resubmit.');
      }

      await loadAll();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">ADMINISTRATION</span>
          <h1>Admin Dashboard</h1>
          <p>Manage pickleball bookings, payments and cancellation requests.</p>
        </div>
        <span className="admin-page-header-mark" aria-hidden="true" />
      </header>

      {error && (
        <p className="app-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="admin-success" role="status">
          {success}
        </p>
      )}

      <section className="admin-cancellations">
        <div className="admin-section-heading">
          <div>
            <h2>Payments to Verify</h2>
            <p>Confirm or reject GCash references submitted by players.</p>
          </div>

          <span className={`admin-pending-count${payments.length === 0 ? ' is-clear' : ''}`}>
            {payments.length} Pending
          </span>
        </div>

        {loading ? (
          <p className="admin-loading">Loading payments...</p>
        ) : payments.length === 0 ? (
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
              >
                <div className="admin-cancellation-header">
                  <div>
                    <span>BOOKING REFERENCE</span>
                    <h3>{payment.bookingReference}</h3>
                  </div>

                  <span className="admin-pending-status">
                    {payment.paymentStatus}
                  </span>
                </div>

                <div className="admin-cancellation-details">
                  <div>
                    <span>Customer</span>
                    <strong>
                      {payment.playerName}
                      {payment.isGuest && (
                        <span className="admin-guest-badge">Guest</span>
                      )}
                    </strong>
                    {payment.isGuest && (payment.guestEmail || payment.guestPhone) && (
                      <small className="admin-guest-contact">
                        {[payment.guestEmail, payment.guestPhone].filter(Boolean).join(' | ')}
                      </small>
                    )}
                  </div>

                  <div>
                    <span>Court &amp; schedule</span>
                    <strong>
                      {payment.courtName} &middot; {formatBookingDate(payment.bookingDate)}
                      {' '}
                      ({payment.startTime}&ndash;{payment.endTime})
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

                <div className="admin-cancellation-actions">
                  <button
                    type="button"
                    className="admin-reject-button"
                    onClick={() =>
                      handlePaymentDecision(payment.paymentId, 'reject')
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === payment.paymentId
                      ? 'Processing...'
                      : 'Reject'}
                  </button>

                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() =>
                      handlePaymentDecision(payment.paymentId, 'confirm')
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === payment.paymentId
                      ? 'Processing...'
                      : 'Confirm'}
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

          <span className={`admin-pending-count${cancellations.length === 0 ? ' is-clear' : ''}`}>
            {cancellations.length} Pending
          </span>
        </div>

        {loading ? (
          <p className="admin-loading">Loading cancellation requests...</p>
        ) : cancellations.length === 0 ? (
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
                    {cancellation.cancellationStatus}
                  </span>
                </div>

                <div className="admin-cancellation-details">
                  <div>
                    <span>Customer</span>
                    <strong>{cancellation.requestedBy}</strong>
                  </div>

                  <div>
                    <span>Request date</span>
                    <strong>
                      {formatDate(cancellation.requestedAt)}
                    </strong>
                  </div>

                  <div>
                    <span>Estimated refund</span>
                    <strong>
                      {formatCurrency(cancellation.refundAmount)}
                    </strong>
                  </div>
                </div>

                <div className="admin-cancellation-reason">
                  <span>Reason for cancellation</span>
                  <p>{cancellation.reason}</p>
                </div>

                <div className="admin-cancellation-actions">
                  <button
                    type="button"
                    className="admin-reject-button"
                    onClick={() =>
                      handleDecision(
                        cancellation.cancellationId,
                        'reject'
                      )
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === cancellation.cancellationId
                      ? 'Processing...'
                      : 'Reject'}
                  </button>

                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() =>
                      handleDecision(
                        cancellation.cancellationId,
                        'approve'
                      )
                    }
                    disabled={processingId !== null}
                  >
                    {processingId === cancellation.cancellationId
                      ? 'Processing...'
                      : 'Approve'}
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