
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getGuestBooking } from '../playerApi';
import './FindBookingPage.css';

export default function FindBookingPage() {
  const navigate = useNavigate();
  const [bookingId, setBookingId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const id = bookingId.trim();
    const token = accessToken.trim();

    if (!/^\d+$/.test(id)) {
      setError('Please enter a valid booking ID.');
      return;
    }

    if (!token) {
      setError('Please enter your guest access token.');
      return;
    }

    setLoading(true);

    try {
      await getGuestBooking(id, token);

      sessionStorage.setItem(`campudinks_guest_token_${id}`, token);

      navigate(`/payment/${id}`);
    } catch (requestError) {
      setError(
        'We could not find your booking using those details. Please check your booking ID and access token.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="fb-page">
      <div className="fb-container">
        <div className="fb-heading">
          <span className="fb-eyebrow">GUEST BOOKING</span>
          <h1>Find your booking.</h1>
          <p>
            Enter your booking ID and secure access token to view your
            reservation and payment status.
          </p>
        </div>

        <form className="fb-card" onSubmit={handleSubmit}>
          <div className="fb-field">
            <label htmlFor="fb-booking-id">BOOKING ID</label>
            <input
              id="fb-booking-id"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Enter your booking ID"
              value={bookingId}
              onChange={(event) => setBookingId(event.target.value)}
              required
            />
          </div>

          <div className="fb-field">
            <label htmlFor="fb-access-token">GUEST ACCESS TOKEN</label>
            <input
              id="fb-access-token"
              type="password"
              autoComplete="off"
              placeholder="Paste your secure access token"
              value={accessToken}
              onChange={(event) => setAccessToken(event.target.value)}
              required
            />
            <span className="fb-hint">
              Your access token was provided when you created your booking.
            </span>
          </div>

          {error && (
            <p className="fb-error" role="alert">
              {error}
            </p>
          )}

          <button className="fb-submit" type="submit" disabled={loading}>
            {loading ? 'CHECKING BOOKING...' : 'FIND MY BOOKING'}
          </button>

          <p className="fb-security">
            Your access token is sent securely and is never added to the URL.
          </p>
        </form>

        <div className="fb-back">
          <Link to="/schedule">← Back to Court Schedule</Link>
        </div>
      </div>
    </section>
  );
}
