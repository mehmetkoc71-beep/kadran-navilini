import React from 'react';
import { convertSpeed, SpeedUnit } from '../types';

interface SpeedLimitSignProps {
  limitKmh: number;
  unit: SpeedUnit;
  isOverLimit: boolean;
  onCycle: () => void;
  size?: 'sm' | 'md' | 'lg';
  isAuto?: boolean;
  roadLabel?: string | null;
}

export const SpeedLimitSign: React.FC<SpeedLimitSignProps> = ({
  limitKmh,
  unit,
  isOverLimit,
  onCycle,
  size = 'md',
  isAuto = false,
  roadLabel = null,
}) => {
  const displayVal = limitKmh > 0 ? Math.round(convertSpeed(limitKmh, unit)) : null;

  const sizeClasses = {
    sm: 'h-14 w-14 border-[4px] text-base landscape-sm:h-12 landscape-sm:w-12 landscape-sm:border-[4px] landscape-sm:text-sm',
    md: 'h-[66px] w-[66px] border-[5px] text-xl landscape-sm:h-[58px] landscape-sm:w-[58px] landscape-sm:border-[5px] landscape-sm:text-lg',
    lg: 'h-[78px] w-[78px] border-[6px] text-[26px] landscape-sm:h-[64px] landscape-sm:w-[64px] landscape-sm:border-[5px] landscape-sm:text-[21px]',
  }[size];

  if (!displayVal) {
    return (
      <button
        type="button"
        onClick={onCycle}
        title="Hız limiti ayarla"
        aria-label="Hız limiti kapalı. Ayarlamak için dokunun."
        className={`flex items-center justify-center rounded-full border-2 border-dashed border-slate-400/70 bg-transparent font-mono text-xs font-semibold text-slate-500 transition-transform active:scale-95 hover:border-slate-300 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${sizeClasses}`}
      >
        LİMİT
      </button>
    );
  }

  const tooltip = isAuto
    ? roadLabel
      ? `Otomatik (${roadLabel}) — Manuel değiştirmek için dokunun`
      : 'Otomatik yol hız limiti — Manuel değiştirmek için dokunun'
    : 'Hız limitini değiştirmek için dokunun';

  const ariaLabel = isAuto
    ? roadLabel
      ? `Otomatik hız limiti ${displayVal}, ${roadLabel}. Manuel değiştirmek için dokunun.`
      : `Otomatik hız limiti ${displayVal}. Manuel değiştirmek için dokunun.`
    : `Hız limiti ${displayVal}. Değiştirmek için dokunun.`;

  return (
    <button
      type="button"
      onClick={onCycle}
      title={tooltip}
      aria-label={ariaLabel}
      data-testid="speed-limit-sign"
      data-auto={isAuto ? 'true' : 'false'}
      className={`speed-limit-sign-3d relative flex items-center justify-center rounded-full bg-gradient-to-b from-white via-slate-50 to-slate-200 font-mono font-extrabold tracking-tight text-slate-950 transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
        isOverLimit ? 'border-red-600 ring-[5px] ring-red-500/45' : 'border-red-600'
      } ${sizeClasses}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 top-1 h-[38%] rounded-full bg-gradient-to-b from-white/90 to-transparent"
      />
      <span className="relative z-10 tabular-nums leading-none">{displayVal}</span>
      {isAuto && (
        <span className="pointer-events-none absolute -bottom-2.5 left-1/2 z-20 -translate-x-1/2 rounded bg-slate-950 px-1.5 py-[2px] font-mono text-[9px] font-bold leading-none tracking-wider text-sky-400 shadow-md ring-1 ring-slate-600/90 dark:bg-slate-900 dark:text-sky-300">
          OTO
        </span>
      )}
    </button>
  );
};
