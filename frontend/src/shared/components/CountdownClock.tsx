import { getCountdownParts } from '@/shared/utils/format';

export interface CountdownClockProps {
  targetIso: string;
  nowMs: number;
  label?: string;
  tone?: 'dark' | 'danger' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function CountdownClock({
  targetIso,
  nowMs,
  label,
  tone = 'dark',
  size = 'sm',
  className = '',
}: CountdownClockProps) {
  const parts = getCountdownParts(targetIso, nowMs);

  const boxStyle =
    tone === 'danger'
      ? 'border border-[#B80014] bg-[#D70018] text-white shadow-2xs'
      : tone === 'light'
        ? 'border border-neutral-300 bg-white text-[#1D1D1F] shadow-2xs'
        : 'border border-neutral-800 bg-[#1D1D1F] text-white shadow-2xs';

  const separatorColor =
    tone === 'danger' ? 'text-[#D70018]' : 'text-neutral-400';

  const sizeClass =
    size === 'lg'
      ? 'h-10 min-w-[42px] rounded-lg px-2.5 text-base'
      : size === 'md'
        ? 'h-8 min-w-[36px] rounded-lg px-2 text-sm'
        : 'h-7 min-w-[30px] rounded-md px-1.5 text-xs';

  const ariaSummary = `${label ? `${label}: ` : ''}${parts.hours} giờ ${parts.minutes} phút ${parts.seconds} giây`;

  return (
    <div
      role="timer"
      aria-label={ariaSummary}
      className={`inline-flex flex-wrap items-center gap-2 ${className}`}
    >
      {label && (
        <span className="text-xs font-semibold tracking-tight text-neutral-600">
          {label}
        </span>
      )}
      <div className="inline-flex items-center gap-1 font-mono font-bold tabular-nums tracking-tight">
        <span
          className={`inline-flex items-center justify-center ${sizeClass} ${boxStyle}`}
        >
          {parts.hours}
        </span>
        <span aria-hidden="true" className={`font-bold ${separatorColor}`}>
          :
        </span>
        <span
          className={`inline-flex items-center justify-center ${sizeClass} ${boxStyle}`}
        >
          {parts.minutes}
        </span>
        <span aria-hidden="true" className={`font-bold ${separatorColor}`}>
          :
        </span>
        <span
          className={`inline-flex items-center justify-center ${sizeClass} ${boxStyle}`}
        >
          {parts.seconds}
        </span>
      </div>
    </div>
  );
}
