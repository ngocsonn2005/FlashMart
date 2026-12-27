import { getCountdownParts } from '@/shared/utils/format';

interface CountdownClockProps {
  targetIso: string;
  nowMs: number;
  label?: string;
  tone?: 'dark' | 'danger';
  size?: 'sm' | 'md';
}

export function CountdownClock({
  targetIso,
  nowMs,
  label,
  tone = 'dark',
  size = 'sm',
}: CountdownClockProps) {
  const parts = getCountdownParts(targetIso, nowMs);
  const boxStyle =
    tone === 'danger'
      ? 'bg-[#D70018] text-white'
      : 'bg-[#1D1D1F] text-white';

  const sizeClass =
    size === 'md'
      ? 'min-w-[34px] px-2 py-1.5 text-sm'
      : 'min-w-[28px] px-1.5 py-1 text-xs';

  return (
    <div className="inline-flex items-center gap-2">
      {label && <span className="text-xs font-semibold text-neutral-600">{label}</span>}
      <div className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
        <span className={`inline-flex items-center justify-center rounded ${sizeClass} ${boxStyle}`}>
          {parts.hours}
        </span>
        <span className="font-bold text-neutral-400">:</span>
        <span className={`inline-flex items-center justify-center rounded ${sizeClass} ${boxStyle}`}>
          {parts.minutes}
        </span>
        <span className="font-bold text-neutral-400">:</span>
        <span className={`inline-flex items-center justify-center rounded ${sizeClass} ${boxStyle}`}>
          {parts.seconds}
        </span>
      </div>
    </div>
  );
}
