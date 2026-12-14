import "./AboutPage.css";

export default function AboutPage() {
  return (
    <div className="about-page">
      <section className="about-intro">
        <span>ABOUT CAMPUDINKS</span>
        <h1>More time on the court.</h1>
        <p>
          CampuDinks brings pickleball court reservations and equipment rentals
          into one convenient system.
        </p>
      </section>
      <div className="about-content">
        <section>
          <h2>What we do</h2>
          <p>
            We help players check court availability, choose a playing time and
            arrange equipment rentals before their visit.
          </p>
        </section>
        <section>
          <h2>Booking your game</h2>
          <p>
            Book as a guest or sign in to manage your reservations in one place.
            Guests can retrieve a reservation using their booking ID and access
            code.
          </p>
        </section>
        <section>
          <h2>Our purpose</h2>
          <p>
            Make court reservations easier to manage for players and facility
            staff, with clear availability and booking information.
          </p>
        </section>
      </div>
    </div>
  );
}
