// Hand-drawn marks on Home's maker cards (HomeTools.tsx): one stroke weight, round caps, in the
// card's colours (currentColor or the card's --tool-* custom properties, homeTools.css).

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// Three short dashes bursting from a corner (beside a title).
export function SparkLines({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <path {...STROKE} d="M8 4 L10 16 M22 8 L16 18 M30 22 L19 24" />
    </svg>
  );
}

// A crown, tipped a little.
export function Crown({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 56 44" aria-hidden="true">
      <path {...STROKE} d="M8 34 L4 12 L18 22 L27 6 L35 22 L50 13 L44 35 Z M10 40 L44 41" />
    </svg>
  );
}

// A play triangle with rounded corners, filled, a white edge round it.
export function PlayMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 52" aria-hidden="true">
      <path d="M10 8 C10 4 14 2 17 4 L42 22 C45 24 45 28 42 30 L17 48 C14 50 10 48 10 44 Z" fill="var(--tool-color)" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

// Two curved motion marks, as round something that moves.
export function MotionMarks({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 30 40" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path {...STROKE} d="M8 6 C16 14 16 26 8 34 M18 10 C23 16 23 24 18 30" />
    </svg>
  );
}

// Four-point sparkles: one big, one small.
export function Sparkles({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 44 44" aria-hidden="true">
      <path fill="currentColor" d="M17 4 C18.5 13 21 15.5 30 17 C21 18.5 18.5 21 17 30 C15.5 21 13 18.5 4 17 C13 15.5 15.5 13 17 4 Z" />
      <path fill="currentColor" d="M34 24 C34.8 28.6 36.2 30 40.6 30.8 C36.2 31.6 34.8 33 34 37.6 C33.2 33 31.8 31.6 27.4 30.8 C31.8 30 33.2 28.6 34 24 Z" />
    </svg>
  );
}

// "GIF" in a rounded box, as a file badge.
export function GifBadge({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 52 32" aria-hidden="true">
      <rect x="2" y="2" width="48" height="28" rx="8" fill="none" stroke="currentColor" strokeWidth="3" />
      <text x="26" y="22.5" textAnchor="middle" fill="currentColor" fontFamily="'Plus Jakarta Sans', sans-serif" fontSize="16" fontWeight="800" letterSpacing="0.5">GIF</text>
    </svg>
  );
}

// A face in scan corners.
export function FaceScan({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path {...STROKE} d="M5 15 V10 C5 7 7 5 10 5 H15 M33 5 H38 C41 5 43 7 43 10 V15 M43 33 V38 C43 41 41 43 38 43 H33 M15 43 H10 C7 43 5 41 5 38 V33" />
      <circle cx="24" cy="24" r="11" fill="currentColor" />
      <circle cx="20" cy="22" r="1.6" fill="#1a0f0c" />
      <circle cx="28" cy="22" r="1.6" fill="#1a0f0c" />
      <path d="M19.5 27 C22 29.5 26 29.5 28.5 27" fill="none" stroke="#1a0f0c" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Scissors cutting along a dashed line.
export function ScissorsCut({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 40" aria-hidden="true">
      <circle {...STROKE} cx="9" cy="10" r="6" />
      <circle {...STROKE} cx="9" cy="30" r="6" />
      <path {...STROKE} d="M14 13 L32 24 M14 27 L32 16" />
      <path {...STROKE} strokeWidth={2.5} strokeDasharray="1 7" d="M38 20 H62" />
    </svg>
  );
}

// A soft blob behind a cut-out.
export function Blob({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 160" aria-hidden="true" preserveAspectRatio="none">
      <path fill="currentColor" d="M62 18 C98 -6 160 6 186 46 C208 82 194 132 150 150 C106 168 40 160 16 124 C-6 92 24 44 62 18 Z" />
    </svg>
  );
}
