import React from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface ApexVisorGaugeProps {
  speedKmh: number;
  maxScaleKmh: number;
  speedLimitKmh: number;
  unit: SpeedUnit;
  accent: AccentId;
  maxSpeedKmh: number;
  onCycleLimit: () => void;
  statusText: string;
  isAutoLimit?: boolean;
  roadLabel?: string | null;
  engineRunning?: boolean;
}

const SEGMENTS = 28;
const ARC_CX = 300;
const ARC_CY = 520;
const ARC_START = -32; // degrees relative to top center (12 o'clock)
const ARC_END = 32;

function polarFromTop(cx: number, cy: number, r: number, degFromTop: number) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export const ApexVisorGauge: React.FC<ApexVisorGaugeProps> = ({
  speedKmh,
  maxScaleKmh,
  speedLimitKmh,
  unit,
  accent,
  maxSpeedKmh,
  onCycleLimit,
  statusText,
  isAutoLimit = false,
  roadLabel = null,
  engineRunning = true,
}) => {
  const smoothSpeedKmh = useAnimatedNumber(speedKmh, 0.16);
  const displaySpeed = Math.round(convertSpeed(smoothSpeedKmh, unit));
  const maxScaleDisplay = unit === 'mph' ? Math.round((maxScaleKmh * 0.62) / 20) * 20 : maxScaleKmh;
  const maxScaleEffectiveKmh = unit === 'mph' ? maxScaleDisplay / 0.621371 : maxScaleDisplay;
  const isOverLimit = speedLimitKmh > 0 && speedKmh > speedLimitKmh;
  const preset = ACCENT_PRESETS[accent];

  const { rpm, rpmProgress, rpmScale, inRedline, isIdle, gearLabel } = useTachometer(
    speedKmh,
    smoothSpeedKmh,
    maxScaleKmh,
    engineRunning,
  );

  const litCount = engineRunning ? Math.round(rpmProgress * SEGMENTS) : 0;
  const speedPct = Math.max(0, Math.min(100, (smoothSpeedKmh / maxScaleEffectiveKmh) * 100));
  const peakPct = Math.max(0, Math.min(100, (maxSpeedKmh / maxScaleEffectiveKmh) * 100));

  const majorMarks = [0, 10, 20, 30, 40, 50];

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(760px,100%)] flex-col items-center justify-center select-none">
      {/* 3D Floating Hypercar Visor Housing */}
      <div className="gauge-3d-plane relative flex w-full flex-col items-center rounded-3xl border border-slate-300/80 bg-gradient-to-b from-white via-slate-100 to-slate-200/90 px-3 pt-2.5 pb-3 shadow-[0_18px_36px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] landscape-lg:px-6 landscape-lg:pt-3 landscape-lg:pb-3.5 landscape-sm:px-3 landscape-sm:pt-1.5 landscape-sm:pb-2 dark:border-cyan-400/25 dark:from-[#0e1726]/98 dark:via-[#070d18]/98 dark:to-[#03050a]/99 dark:shadow-[0_20px_42px_rgba(0,0,0,0.82),0_0_24px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(226,232,240,0.18)]">
        {/* Panoramic Curved 3D Segmented RPM Arc */}
        <svg
          viewBox="16 18 568 164"
          className="cockpit-svg w-full max-w-[540px] overflow-visible landscape-sm:max-h-[108px]"
          role="img"
          aria-label={`Apex F1 devir çubuğu ${Math.round(rpm)} devir dakika`}
        >
          <defs>
            <filter id="apex-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle visor backing arc */}
          <path
            d={`M ${polarFromTop(ARC_CX, ARC_CY, 468, ARC_START).x.toFixed(1)} ${polarFromTop(ARC_CX, ARC_CY, 468, ARC_START).y.toFixed(1)} A 468 468 0 0 1 ${polarFromTop(ARC_CX, ARC_CY, 468, ARC_END).x.toFixed(1)} ${polarFromTop(ARC_CX, ARC_CY, 468, ARC_END).y.toFixed(1)}`}
            fill="none"
            className="stroke-slate-300/60 dark:stroke-slate-800/80"
            strokeWidth="42"
            strokeLinecap="round"
          />

          {/* 28 beveled 3D LED RPM segments */}
          {Array.from({ length: SEGMENTS }).map((_, i) => {
            const ratio = i / (SEGMENTS - 1);
            const deg = ARC_START + ratio * (ARC_END - ARC_START);
            const lit = i < litCount;
            const inner = polarFromTop(ARC_CX, ARC_CY, 450, deg);
            const outer = polarFromTop(ARC_CX, ARC_CY, i >= 22 ? 492 : 486, deg);
            const segColor =
              ratio < 0.42
                ? preset.primary
                : ratio < 0.68
                  ? '#22c55e'
                  : ratio < 0.84
                    ? '#f59e0b'
                    : '#ef4444';
            return (
              <line
                key={i}
                x1={inner.x.toFixed(1)}
                y1={inner.y.toFixed(1)}
                x2={outer.x.toFixed(1)}
                y2={outer.y.toFixed(1)}
                stroke={lit ? segColor : undefined}
                className={!lit ? 'stroke-slate-400/35 dark:stroke-slate-700/65' : undefined}
                strokeWidth="12"
                strokeLinecap="butt"
                filter={lit && (ratio >= 0.8 || inRedline) ? 'url(#apex-glow)' : undefined}
                opacity={lit ? 1 : 0.72}
              />
            );
          })}

          {/* Curved major RPM labels (0..50 ×100) */}
          {majorMarks.map((val) => {
            const ratio = Math.min(1, (val * 100) / rpmScale.maxRpm);
            const deg = ARC_START + ratio * (ARC_END - ARC_START);
            const pt = polarFromTop(ARC_CX, ARC_CY, 424, deg);
            return (
              <text
                key={val}
                x={pt.x.toFixed(1)}
                y={pt.y.toFixed(1)}
                textAnchor="middle"
                dominantBaseline="central"
                className={`font-mono text-[16px] font-bold tabular-nums ${
                  val * 100 >= rpmScale.redlineStartRpm
                    ? 'fill-red-500'
                    : 'fill-slate-600 dark:fill-slate-300'
                }`}
              >
                {val}
              </text>
            );
          })}
        </svg>

        {/* Center 3D Extruded Readout flanked by Gear & Mode Wing Chips */}
        <div className="gauge-3d-readout mt-0.5 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-1 landscape-lg:mt-1 landscape-sm:mt-0">
          {/* Left Chip: Gear */}
          <div className="wing-3d-well flex flex-col items-center justify-center justify-self-end rounded-2xl px-3.5 py-2 text-center landscape-lg:px-5 landscape-lg:py-2.5 landscape-sm:px-3 landscape-sm:py-1">
            <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase dark:text-cyan-300/80">
              Vites
            </span>
            <span
              data-testid="apex-gear-value"
              className={`mt-0.5 font-mono text-2xl font-black leading-none tabular-nums landscape-lg:text-3xl landscape-sm:text-xl ${
                !engineRunning
                  ? 'text-slate-500'
                  : inRedline
                    ? 'text-red-500'
                    : 'text-slate-900 dark:text-cyan-200'
              }`}
            >
              {gearLabel}
            </span>
          </div>

          {/* Center Giant Floating Speed */}
          <div className="flex flex-col items-center px-2 text-center">
            <div
              data-testid="apex-speed-value"
              className={`font-display text-[clamp(3.1rem,16cqw,5.4rem)] font-black leading-none tracking-[-0.04em] tabular-nums landscape-sm:text-[3.3rem] ${
                isOverLimit ? 'speed-limit-over-3d text-red-500' : 'speed-neon-green-3d'
              }`}
            >
              {displaySpeed}
            </div>
            <span
              className={`mt-0.5 font-mono text-xs font-bold tracking-widest ${
                isOverLimit ? 'text-red-500' : 'speed-neon-green-subtle'
              }`}
            >
              {unitLabel(unit)}
            </span>
          </div>

          {/* Right Chip: Mode / Status */}
          <div className="wing-3d-well flex flex-col items-center justify-center justify-self-start rounded-2xl px-3 py-2 text-center landscape-lg:px-4 landscape-lg:py-2.5 landscape-sm:px-2.5 landscape-sm:py-1">
            <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase dark:text-slate-400">
              Durum
            </span>
            <span className="mt-1 font-mono text-[10px] font-bold leading-tight whitespace-nowrap text-slate-800 landscape-lg:text-xs landscape-sm:text-[9px] dark:text-slate-200">
              {!engineRunning ? 'KAPALI' : isIdle ? 'RÖLANTİ' : '20× RPM'}
            </span>
            <span className="mt-0.5 max-w-[92px] truncate font-mono text-[9px] font-medium text-slate-500 dark:text-slate-400">
              {statusText}
            </span>
          </div>
        </div>

        {/* Lower Linear Speed Progress Track */}
        <div className="mt-2.5 w-full max-w-[460px] landscape-sm:mt-1.5">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-300/80 shadow-inner dark:bg-slate-800/95">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${speedPct.toFixed(1)}%`,
                background: isOverLimit
                  ? '#ef4444'
                  : `linear-gradient(90deg, ${preset.primary} 0%, #39ff14 100%)`,
                boxShadow: isOverLimit
                  ? '0 0 10px rgba(239,68,68,0.65)'
                  : `0 0 10px ${preset.primary}90`,
              }}
            />
            {maxSpeedKmh >= 5 && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 w-1 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]"
                style={{ left: `calc(${peakPct.toFixed(1)}% - 2px)` }}
              />
            )}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
            <span>0</span>
            <span>{Math.round(maxScaleDisplay / 4)}</span>
            <span>{Math.round(maxScaleDisplay / 2)}</span>
            <span>{Math.round((maxScaleDisplay * 3) / 4)}</span>
            <span>{maxScaleDisplay} {unitLabel(unit)}</span>
          </div>
        </div>
      </div>

      {/* Shared Speed Limit Sign & active road label */}
      <div className="mt-2 flex items-center justify-center gap-3 pb-2.5 landscape-sm:mt-1.5 landscape-sm:pb-2">
        <SpeedLimitSign
          limitKmh={speedLimitKmh}
          unit={unit}
          isOverLimit={isOverLimit}
          onCycle={onCycleLimit}
          size="md"
          isAuto={isAutoLimit}
          roadLabel={roadLabel}
        />
        {roadLabel && (
          <span
            data-testid="active-road-label"
            className="pointer-events-none max-w-[230px] truncate rounded-md bg-white/85 px-3 py-1.5 font-mono text-sm font-semibold leading-none text-slate-700 shadow-md backdrop-blur-sm landscape-sm:max-w-[190px] landscape-sm:px-2.5 landscape-sm:py-1 landscape-sm:text-xs dark:bg-slate-900/90 dark:text-slate-100 dark:ring-1 dark:ring-slate-700/70"
          >
            {roadLabel}
          </span>
        )}
      </div>
    </div>
  );
};
