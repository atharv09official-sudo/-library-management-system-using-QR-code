import { useState } from "react";

interface LampProps {
  side: "left" | "right";
  isOn: boolean;
  onToggle: () => void;
}

function PendantLamp({ side, isOn, onToggle }: LampProps) {
  return (
    <button
      type="button"
      className={`hanging-lamp hanging-lamp-${side} ${isOn ? "is-on" : "is-off"}`}
      onClick={onToggle}
      aria-pressed={isOn}
      aria-label={`Toggle ${side} library lamp ${isOn ? "off" : "on"}`}
      title={isOn ? "Click lamp to turn off" : "Click lamp to turn on"}
    >
      {/* Cord attached to bottom of header */}
      <span className="lamp-cord" aria-hidden="true" />

      {/* Warm light cone when ON */}
      <span className="lamp-cone" aria-hidden="true" />

      {/* Brass & Dusk Dome Shade + Bulb + Pull Chain */}
      <svg
        className="lamp-fixture-svg"
        viewBox="0 0 68 58"
        width="68"
        height="58"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`shade-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isOn ? "#2a4768" : "#334155"} />
            <stop offset="100%" stopColor={isOn ? "#132438" : "#1e293b"} />
          </linearGradient>
          <radialGradient id={`bulb-${side}`} cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor={isOn ? "#fffbeb" : "#cbd5e1"} />
            <stop offset="65%" stopColor={isOn ? "#fcd34d" : "#94a3b8"} />
            <stop offset="100%" stopColor={isOn ? "#f59e0b" : "#64748b"} />
          </radialGradient>
        </defs>

        {/* Top socket cap */}
        <rect
          x="29"
          y="0"
          width="10"
          height="9"
          rx="2.5"
          fill={isOn ? "#d97706" : "#64748b"}
        />

        {/* Bulb peaking under shade */}
        <circle
          cx="34"
          cy="34"
          r="8.5"
          fill={`url(#bulb-${side})`}
          opacity={isOn ? 1 : 0.6}
        />

        {/* Dome shade */}
        <path
          d="M27 8 C27 8, 12 16, 8 33 L60 33 C56 16, 41 8, 41 8 Z"
          fill={`url(#shade-${side})`}
          stroke={isOn ? "#d97706" : "#475569"}
          strokeWidth="1.6"
        />

        {/* Warm inner rim */}
        <line
          x1="9"
          y1="33"
          x2="59"
          y2="33"
          stroke={isOn ? "#fde68a" : "#64748b"}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Pull chain + brass knob */}
        <line
          x1="46"
          y1="33"
          x2="46"
          y2="50"
          stroke={isOn ? "#b45309" : "#64748b"}
          strokeWidth="1.3"
          strokeDasharray="2 1.5"
        />
        <circle
          cx="46"
          cy="52"
          r="3"
          fill={isOn ? "#f59e0b" : "#94a3b8"}
          stroke="#132438"
          strokeWidth="1"
        />
      </svg>
    </button>
  );
}

interface HangingLampsProps {
  leftOn?: boolean;
  rightOn?: boolean;
  onToggleLeft?: () => void;
  onToggleRight?: () => void;
}

export function HangingLamps({
  leftOn: leftOnProp,
  rightOn: rightOnProp,
  onToggleLeft,
  onToggleRight,
}: HangingLampsProps) {
  const [internalLeft, setInternalLeft] = useState(true);
  const [internalRight, setInternalRight] = useState(true);

  const leftOn = leftOnProp ?? internalLeft;
  const rightOn = rightOnProp ?? internalRight;

  return (
    <div className="header-lamps-layer" aria-label="Decorative library lamps">
      <PendantLamp
        side="left"
        isOn={leftOn}
        onToggle={onToggleLeft ?? (() => setInternalLeft((v) => !v))}
      />
      <PendantLamp
        side="right"
        isOn={rightOn}
        onToggle={onToggleRight ?? (() => setInternalRight((v) => !v))}
      />
    </div>
  );
}
