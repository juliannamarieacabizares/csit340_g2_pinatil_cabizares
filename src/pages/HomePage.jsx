import { Link } from "react-router-dom";
import "./HomePage.css";

const steps = [
  {
    number: "01",
    title: "Choose your court",
    description:
      "Explore our pickleball courts and check the available playing hours.",
  },
  {
    number: "02",
    title: "Pick your time",
    description:
      "Select your preferred date, starting time, and playing duration.",
  },
  {
    number: "03",
    title: "Book and play",
    description:
      "Add rental equipment if needed, complete your booking, and get ready to play.",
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
              courts, choose your playing time, and reserve your game with
              CampuDinks.
            </p>

            <div className="home-hero-actions">
              <Link to="/schedule" className="home-btn-primary">
                Book a Court <span aria-hidden="true">→</span>
              </Link>
              <Link to="/#how-it-works" className="home-btn-secondary">
                How it works
              </Link>
            </div>

            <div className="home-hero-note">
              <span className="home-note-mark">✓</span>
              No account required to make a booking
            </div>
          </div>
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
    </div>
  );
}
