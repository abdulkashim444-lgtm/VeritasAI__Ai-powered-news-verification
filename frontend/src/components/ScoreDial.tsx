import { pct, scoreColor } from '../utils/format';

/** Animated circular credibility-score dial (0–100). */
export function ScoreDial({
  score,
  size = 168,
  label = 'Credibility Score',
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const value = pct(score);
  const stroke = 11;
  const radius = (size - stroke) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const filled = (value / 100) * circumference;
  const color = scoreColor(value);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${value} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          style={{ transition: 'stroke-dasharray 1s cubic-bezier(.22,1,.36,1), stroke .4s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-4xl font-black tracking-tight" style={{ color }}>
          {value}
        </span>
        <span className="muted text-[11px] font-semibold uppercase tracking-widest">/ 100</span>
        <span className="muted mt-1 px-4 text-[11px] font-medium leading-tight">{label}</span>
      </div>
    </div>
  );
}

export function BreakdownBar({ label, value }: { label: string; value: number }) {
  const v = pct(value);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="muted font-semibold">{v}%</span>
      </div>
      <div
        className="bar-track"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="bar-fill"
          style={{ width: `${v}%`, background: `linear-gradient(90deg,#2563eb,${scoreColor(v)})` }}
        />
      </div>
    </div>
  );
}
