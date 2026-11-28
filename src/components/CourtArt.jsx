// A flat, generic illustration of a pickleball court, used in place of a
// real photograph. It uses the same color tokens as the rest of the app
// (var(--oxford), var(--marian), var(--pear), var(--coral)), so it matches
// the existing wireframe look instead of looking like a stock photo.
//
// `accent` picks which token colors the center "kitchen" zones, so courts
// look distinct from one another even though the shape is the same.
// Swap this file out for real <img> photos later without touching any
// other file — CourtShowcaseCard only needs a same-named export.

const ACCENTS = ['var(--marian)', 'var(--coral)', 'var(--pear)', 'var(--oxford)'];

export default function CourtArt({ index = 0, className }) {
  const accent = ACCENTS[index % ACCENTS.length];

  return (
    <svg
      className={className}
      viewBox="0 0 320 200"
      role="img"
      aria-label="Illustration of a pickleball court"
    >
      <rect width="320" height="200" rx="16" fill="var(--canvas)" />
      <rect x="20" y="20" width="280" height="160" rx="10" fill="#fff" stroke="var(--gray-300)" strokeWidth="2" />
      {/* Net */}
      <line x1="160" y1="20" x2="160" y2="180" stroke="var(--oxford)" strokeWidth="3" />
      {/* Kitchen (non-volley) zones */}
      <rect x="112" y="20" width="48" height="160" fill={accent} opacity="0.18" />
      <rect x="160" y="20" width="48" height="160" fill={accent} opacity="0.18" />
      {/* Service-box center lines */}
      <line x1="20" y1="100" x2="112" y2="100" stroke="var(--gray-300)" strokeWidth="2" />
      <line x1="208" y1="100" x2="300" y2="100" stroke="var(--gray-300)" strokeWidth="2" />
      {/* A little paddle + ball mark, just for character */}
      <circle cx="252" cy="52" r="7" fill={accent} />
      <rect x="40" y="150" width="34" height="14" rx="7" fill={accent} opacity="0.85" />
    </svg>
  );
}