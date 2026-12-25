export type Mood = "calm" | "thinking" | "ready" | "alarm" | "away";

const FUR = "#f6b73c";
const FUR_DARK = "#d9942a";
const BELLY = "#ffe3a6";
const PATCH = "#4a2f2a";

/** Tally the meerkat. The words beside her always say the same thing. */
export function Tally({ mood }: { mood: Mood }) {
  const stretch = mood === "alarm" ? -16 : 0;
  const look = mood === "thinking" ? "translate(2px,-3px)" : mood === "alarm" ? "translate(-3px,1px)" : "none";
  const eyesClosed = mood === "calm" || mood === "away";

  return (
    <svg viewBox="0 0 120 150" className="tally h-36 w-28 shrink-0" aria-hidden>
      {/* tail */}
      <path d="M78 140 Q112 138 106 104" fill="none" stroke={FUR_DARK} strokeWidth="7" strokeLinecap="round" />
      {/* body */}
      <path d="M36 150 Q30 82 60 74 Q90 82 84 150 Z" fill={FUR} />
      <path d="M46 150 Q42 96 60 90 Q78 96 74 150 Z" fill={BELLY} />
      {/* right arm rests */}
      <path d="M80 98 Q84 114 70 118" fill="none" stroke={FUR_DARK} strokeWidth="8" strokeLinecap="round" />
      {/* left arm rests, or points at the document */}
      <path
        d={mood === "alarm" ? "M42 96 Q26 92 8 82" : "M40 98 Q36 114 50 118"}
        fill="none"
        stroke={FUR_DARK}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <g style={{ transform: `translateY(${stretch}px)` }}>
        {/* neck, seen when she stretches */}
        <rect x="47" y="58" width="26" height="40" rx="12" fill={FUR} />
        {/* ears and head */}
        <circle cx="33" cy="42" r="7" fill={FUR_DARK} />
        <circle cx="87" cy="42" r="7" fill={FUR_DARK} />
        <path d="M32 46 Q32 20 60 20 Q88 20 88 46 Q88 62 60 74 Q32 62 32 46 Z" fill={FUR} />
        <path d="M46 56 Q60 46 74 56 Q72 68 60 73 Q48 68 46 56 Z" fill={BELLY} />
        {/* eyes */}
        <ellipse cx="47" cy="43" rx="9" ry="10" fill={PATCH} transform="rotate(18 47 43)" />
        <ellipse cx="73" cy="43" rx="9" ry="10" fill={PATCH} transform="rotate(-18 73 43)" />
        {eyesClosed ? (
          <g fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
            <path d={mood === "calm" ? "M42 45 Q47 40 52 45" : "M42 43 Q47 47 52 43"} />
            <path d={mood === "calm" ? "M68 45 Q73 40 78 45" : "M68 43 Q73 47 78 43"} />
          </g>
        ) : (
          <g>
            <circle cx="47" cy="43" r={mood === "alarm" ? 7 : 5.5} fill="#fff" />
            <circle cx="73" cy="43" r={mood === "alarm" ? 7 : 5.5} fill="#fff" />
            <g style={{ transform: look }}>
              <circle cx="47" cy="43" r="3" fill="#1d1b3a" />
              <circle cx="73" cy="43" r="3" fill="#1d1b3a" />
            </g>
          </g>
        )}
        {/* nose and mouth */}
        <ellipse cx="60" cy="56" rx="4.5" ry="3.2" fill={PATCH} />
        {mood === "alarm" ? (
          <ellipse cx="60" cy="65" rx="3" ry="4" fill={PATCH} />
        ) : (
          <path
            d={mood === "ready" ? "M52 62 Q60 71 68 62" : "M55 63 Q60 67 65 63"}
            fill="none"
            stroke={PATCH}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
}
