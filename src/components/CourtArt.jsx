// A flat, generic illustration of a pickleball court, used in place of a
// real photograph. It uses the same color tokens as the rest of the app
// (var(--oxford), var(--marian), var(--pear), var(--coral)), so it matches
// the existing wireframe look instead of looking like a stock photo.
//
// `accent` picks which token colors the center "kitchen" zones, so courts
// look distinct from one another even though the shape is the same.
//
// The drawing is the same placeholder as before, only flatter (5:2) so the
// compact court cards stay short. Swap this file out for real <img> photos
// later without touching any other file: the cards only need a same-named
// default export that fills its box (width: 100%, aspect-ratio 5 / 2).

const ACCENTS = [
  "var(--marian)",
  "var(--coral)",
  "var(--pear)",
  "var(--oxford)",
];

export default function CourtArt({ index = 0, className }) {
  const accent = ACCENTS[index % ACCENTS.length];

  return (
    <svg
      className={className}
      viewBox="0 0 320 128"
      role="img"
      aria-label="Illustration of a pickleball court"
    >
      <rect width="320" height="128" rx="14" fill="var(--canvas)" />
      <rect
        x="14"
        y="14"
        width="292"
        height="100"
        rx="8"
        fill="#fff"
        stroke="var(--gray-300)"
        strokeWidth="2"
      />
      {/* Net */}
      <line
        x1="160"
        y1="14"
        x2="160"
        y2="114"
        stroke="var(--oxford)"
        strokeWidth="3"
      />
      {/* Kitchen (non-volley) zones */}
      <rect
        x="112"
        y="14"
        width="48"
        height="100"
        fill={accent}
        opacity="0.18"
      />
      <rect
        x="160"
        y="14"
        width="48"
        height="100"
        fill={accent}
        opacity="0.18"
      />
      {/* Service-box center lines */}
      <line
        x1="14"
        y1="64"
        x2="112"
        y2="64"
        stroke="var(--gray-300)"
        strokeWidth="2"
      />
      <line
        x1="208"
        y1="64"
        x2="306"
        y2="64"
        stroke="var(--gray-300)"
        strokeWidth="2"
      />
      {/* A little paddle + ball mark, just for character */}
      <circle cx="254" cy="38" r="6" fill={accent} />
      <rect
        x="34"
        y="90"
        width="30"
        height="12"
        rx="6"
        fill={accent}
        opacity="0.85"
      />
    </svg>
  );
}
