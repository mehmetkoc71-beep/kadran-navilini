import React from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface HudMinimalGaugeProps {
  speedKmh: number;
  maxScaleKmh: number;
  speedLimitKmh: number;
  unit: SpeedUnit;
  accent: AccentId;
  onCycleLimit: () => void;
  statusText: string;
  expanded?: boolean;
  isAutoLimit?: boolean;
  roadLabel?: string | null;
}

export const HudMinimalGauge: React.FC<HudMinimalGaugeProps> = ({
  speedKmh,
  maxScaleKmh,
  speedLimitKmh,
  unit,
  accent,
  onCycleLimit,
  statusText,
  expanded = false,
  isAutoLimit = false,
  roadLabel = null,
}) => {
  const smoothSpeedKmh = useAnimatedNumber(speedKmh, 0.2);
  const displaySpeed = Math.round(convertSpeed(smoothSpeedKmh, unit));
  const isOverLimit = speedLimitKmh > 0 && speedKmh > speedLimitKmh;
  const preset = ACCENT_PRESETS[accent];
  const progress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleKmh));

  return (
    <div
      className={`flex w-full flex-col items-center justify-center px-4 select-none ${
        expanded ? 'max-w-3xl' : 'max-w-3xl landscape-md:px-1.5 landscape-sm:px-1'
      }`}
    >
      <div className="flex items-center gap-4">
        <span
          className={`font-mono text-xs font-semibold tracking-wider landscape-sm:text-[11px] ${
            isOverLimit ? 'text-red-500' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {isOverLimit ? 'HIZ LİMİTİ AŞILDI' : statusText}
        </span>
      </div>

      <div className="mt-2 flex items-baseline justify-center gap-4 landscape-sm:mt-1 landscape-sm:gap-3">
        <div
          className={`font-display font-bold leading-none tracking-[-0.05em] tabular-nums ${
            expanded
              ? 'text-[clamp(6rem,min(26vw,54dvh),15rem)]'
              : 'text-[clamp(5rem,min(24vw,42dvh),13.5rem)]'
          } ${isOverLimit ? 'text-red-500' : 'speed-neon-green'}`}
        >
          {displaySpeed}
        </div>
        <div className="flex flex-col items-center gap-3 pb-4 landscape-sm:gap-2 landscape-sm:pb-2">
          <span
            className={`font-mono font-semibold ${
              expanded ? 'text-2xl landscape-sm:text-xl' : 'text-xl landscape-sm:text-base'
            } ${isOverLimit ? 'text-red-500' : 'speed-neon-green-subtle'}`}
          >
            {unitLabel(unit)}
          </span>
          <div className="flex flex-col items-center gap-3">
            <SpeedLimitSign
              limitKmh={speedLimitKmh}
              unit={unit}
              isOverLimit={isOverLimit}
              onCycle={onCycleLimit}
              size={expanded ? 'md' : 'sm'}
              isAuto={isAutoLimit}
              roadLabel={roadLabel}
            />
            {roadLabel && (
              <span className="max-w-[190px] truncate font-mono text-xs font-semibold text-slate-600 landscape-sm:text-[11px] dark:text-slate-200">
                {roadLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Minimal horizon progress bar */}
      <div
        className={`mt-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-300/80 landscape-sm:mt-3 dark:bg-slate-800 ${
          expanded ? 'h-2' : ''
        }`}
      >
        <div
          className="h-full rounded-full transition-transform duration-100 ease-out"
          style={{
            backgroundColor: isOverLimit ? '#ef4444' : preset.primary,
            transform: `scaleX(${progress})`,
            transformOrigin: 'left center',
          }}
        />
      </div>
    </div>
  );
};
