
import { Link } from 'react-router-dom';
import './HomePage.css';

const steps = [
  {
    number: '01',
    title: 'Choose your court',
    description: 'Explore our pickleball courts and check the available playing hours.',
  },
  {
    number: '02',
    title: 'Pick your time',
    description: 'Select your preferred date, starting time, and playing duration.',
  },
  {
    number: '03',
    title: 'Book and play',
    description: 'Add rental equipment if needed, complete your booking, and get ready to play.',
  },
];

export default function HomePage() {
  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <span className="home-eyebrow">
              <span className="home-eyebrow-dot" />
              YOUR PICKLEBALL EXPERIENCE STARTS HERE
            </span>

            <h1>
              FIND YOUR COURT.
              <br />
              <span>OWN THE GAME.</span>
            </h1>

            <p>
              Your next match is just a few clicks away. Discover available
              courts, choose your playing time, and reserve your game with CampuDinks.
            </p>

            <div className="home-hero-actions">
              <Link to="/schedule" className="home-btn-primary">
                Book a Court <span aria-hidden="true">→</span>
              </Link>
              <a href="#how-it-works" className="home-btn-secondary">
                How it works
              </a>
            </div>

            <div className="home-hero-note">
              <span className="home-note-mark">✓</span>
              No account required to make a booking
            </div>
          </div>

          <aside className="home-hero-card" aria-label="Court booking summary">
            <div className="home-hero-card-top">
              <span>COURTS AVAILABLE</span>
              <span className="home-live-status"><i /> LIVE</span>
            </div>
            <div className="home-hero-card-main">
              <strong>Pick your</strong>
              <h2>Perfect court</h2>
            </div>
            <div className="home-hero-card-details">
              <div>
                <span>WHEN</span>
                <strong>Choose a date</strong>
              </div>
              <div>
                <span>DURATION</span>
                <strong>Flexible play time</strong>
              </div>
            </div>
            <Link to="/schedule" className="home-hero-card-link">
              Check availability <span aria-hidden="true">→</span>
            </Link>
          </aside>
        </div>

        <div className="home-hero-bottom">
          <span>PLAY.</span>
          <span>BOOK.</span>
          <span>REPEAT.</span>
        </div>
      </section>

      <section className="home-how" id="how-it-works">
        <div className="home-section-heading">
          <span className="home-section-tag">SIMPLE AS 1, 2, 3</span>
          <h2>YOUR GAME, YOUR WAY.</h2>
          <p>Getting your next pickleball session on the calendar is easy.</p>
        </div>

        <div className="home-steps">
          {steps.map((step) => (
            <article className="home-step" key={step.number}>
              <span className="home-step-number">{step.number}</span>
              <div className="home-step-line" />
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-about" id="about">
        <div className="home-about-mark" aria-hidden="true">
          <span>C</span>
        </div>

        <div className="home-about-copy">
          <span className="home-section-tag">WELCOME TO CAMPUDINKS</span>
          <h2>MORE THAN A COURT. IT'S YOUR NEXT GREAT GAME.</h2>
          <p>
            CampuDinks makes it easier to plan your pickleball sessions.
            Check court availability, reserve your preferred schedule,
            and rent the equipment you need—all in one place.
          </p>
          <Link to="/schedule" className="home-about-link">
            Explore available courts <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className="home-cta">
        <div>
          <span className="home-section-tag">YOUR NEXT MATCH IS WAITING</span>
          <h2>GOT A GAME IN MIND?</h2>
          <p>Find an available slot and make it happen.</p>
        </div>
        <Link to="/schedule" className="home-btn-primary">
          Find a Court <span aria-hidden="true">→</span>
        </Link>
      </section>
    </div>
  );
}
