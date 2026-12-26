/* A campfire for the study streak: cold logs at 0, then a flame that grows on days 1, 3 and 7. */
export function StreakFire({ streak }: { streak: number }) {
  const size = streak >= 7 ? 1 : streak >= 3 ? 0.84 : 0.66;
  return (
    <svg
      className="streak-fire"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      data-lit={streak > 0 || undefined}
    >
      <ellipse className="fire-ground" cx="60" cy="108" rx="50" ry="8" />
      {streak > 0 ? (
        <g transform={`translate(60 96) scale(${size})`}>
          <path
            className="fire-outer"
            d="M0 4C-32 4-44-16-36-38-31-52-22-54-24-72-10-66-6-56-7-46 2-54 6-72-2-92 22-82 36-60 32-42 38-44 40-50 40-56 50-26 34 4 0 4Z"
          />
          <path
            className="fire-inner"
            d="M0 4C-18 4-25-8-21-22-17-34-8-36-8-50 6-42 9-34 8-26 13-28 16-32 16-38 30-16 20 4 0 4Z"
          />
          <path className="fire-core" d="M0 4C-9 4-13-3-10-11-7-17-2-19-1-26 8-20 12-10 10-4 8 2 5 4 0 4Z" />
          <path className="fire-eyes" d="M-9-35v5M9-35v5" />
          <path className="fire-mouth" d="M-6-25Q0-22 6-25 5-17 0-17T-6-25Z" />
        </g>
      ) : (
        <path className="fire-smoke" d="M52 74q-10-10 0-20t0-22M70 70q8-9 0-17t2-18" />
      )}
      <path className="fire-log-edge" d="m24 104 70-20M96 104 26 84" />
      <path className="fire-log" d="m24 104 70-20M96 104 26 84" />
      <path className="fire-end" d="M95 84h.1M25 84h.1" />
    </svg>
  );
}
