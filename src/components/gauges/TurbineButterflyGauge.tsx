import React from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface TurbineButterflyGaugeProps {
  speedKmh: number;
  maxScaleKmh: number;
  speedLimitKmh: number;
  unit: SpeedUnit;
  maxSpeedKmh: number;
  onCycleLimit: () => void;
  statusText: string;
  isAutoLimit?: boolean;
  roadLabel?: string | null;
  engineRunning?: boolean;
}

const CX = 340;
const CY = 172;
const VANE_COUNT = 18;
const WING_SPAN = 78; // degrees from bottom edge to top edge of each turbine wing
const LEFT_START = 180 - WING_SPAN / 2; // 138° (bottom-left)
const LEFT_END = 180 + WING_SPAN / 2; // 222° (top-left)
const RIGHT_START = WING_SPAN / 2; // 42° (bottom-right)
const RIGHT_END = -WING_SPAN / 2; // -42° (top-right)
const OCT_R = 114;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildOctagonPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 8 })
    .map((_, i) => {
      const p = polar(cx, cy, r, i * 45 + 22.5);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

function vaneColor(ratio: number, inRedline: boolean): string {
  if (inRedline && ratio >= 0.78) return '#ef4444';
  if (ratio < 0.35) return '#38bdf8';
  if (ratio < 0.62) return '#22d3ee';
  if (ratio < 0.8) return '#f59e0b';
  return '#f97316';
}

export const TurbineButterflyGauge: React.FC<TurbineButterflyGaugeProps> = ({
  speedKmh,
  maxScaleKmh,
  speedLimitKmh,
  unit,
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

  const { rpm, rpmProgress, rpmScale, inRedline, isIdle, gearLabel } = useTachometer(
    speedKmh,
    smoothSpeedKmh,
    maxScaleKmh,
    engineRunning,
  );

  const litVanes = engineRunning ? Math.round(rpmProgress * VANE_COUNT) : 0;
  const speedPct = Math.max(0, Math.min(100, (smoothSpeedKmh / maxScaleEffectiveKmh) * 100));
  const peakPct = Math.max(0, Math.min(100, (maxSpeedKmh / maxScaleEffectiveKmh) * 100));
  const outerOctagon = buildOctagonPoints(CX, CY, OCT_R + 10);
  const innerOctagon = buildOctagonPoints(CX, CY, OCT_R);
  const marks = [0, 10, 20, 30, 40, 50];

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(780px,100%)] flex-col items-center justify-center select-none">
      {/* Symmetrical Dual-Wing Butterfly Turbine Tachometer */}
      <div className="gauge-3d-plane relative flex w-full flex-col items-center">
        <svg
          viewBox="12 10 656 342"
          className="cockpit-svg w-full max-w-[660px] overflow-visible landscape-sm:max-h-[224px]"
          role="img"
          aria-label={`Türbin Jet çift kanat devir ${Math.round(rpm)} devir dakika, hız ${displaySpeed} ${unitLabel(unit)}`}
        >
          <defs>
            <linearGradient id="turb-oct-bezel" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
              <stop offset="28%" stopColor="#e2e8f0" stopOpacity="0.88" />
              <stop offset="56%" stopColor="#0f172a" stopOpacity="0.96" />
              <stop offset="82%" stopColor="#f97316" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id="turb-core-face" cx="50%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#132238" />
              <stop offset="60%" stopColor="#070c14" />
              <stop offset="100%" stopColor="#020306" />
            </radialGradient>
            <filter id="turb-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="turb-shadow" x="-25%" y="-25%" width="150%" height="155%" colorInterpolationFilters="sRGB">
              <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.7" />
            </filter>
          </defs>

          {/* Left & Right Symmetrical Butterfly Turbine Wings */}
          {Array.from({ length: VANE_COUNT }).map((_, i) => {
            const ratio = i / (VANE_COUNT - 1);
            const lit = i < litVanes;
            const color = vaneColor(ratio, inRedline);
            const rInner = 148;
            const rOuter = 216 + ratio * 22;

            const leftAngle = LEFT_START + ratio * (LEFT_END - LEFT_START);
            const l1 = polar(CX, CY, rInner, leftAngle);
            const l2 = polar(CX, CY, rOuter, leftAngle);

            const rightAngle = RIGHT_START + ratio * (RIGHT_END - RIGHT_START);
            const r1 = polar(CX, CY, rInner, rightAngle);
            const r2 = polar(CX, CY, rOuter, rightAngle);

            return (
              <g key={i} filter={lit && (ratio >= 0.78 || inRedline) ? 'url(#turb-glow)' : undefined}>
                {/* Left Turbine Vane */}
                <line
                  x1={l1.x.toFixed(1)}
                  y1={l1.y.toFixed(1)}
                  x2={l2.x.toFixed(1)}
                  y2={l2.y.toFixed(1)}
                  stroke={lit ? color : undefined}
                  className={!lit ? 'stroke-slate-300/65 dark:stroke-slate-700/65' : undefined}
                  strokeWidth={lit ? 9 : 7}
                  strokeLinecap="round"
                  opacity={lit ? 1 : 0.72}
                />
                {/* Right Turbine Vane */}
                <line
                  x1={r1.x.toFixed(1)}
                  y1={r1.y.toFixed(1)}
                  x2={r2.x.toFixed(1)}
                  y2={r2.y.toFixed(1)}
                  stroke={lit ? color : undefined}
                  className={!lit ? 'stroke-slate-300/65 dark:stroke-slate-700/65' : undefined}
                  strokeWidth={lit ? 9 : 7}
                  strokeLinecap="round"
                  opacity={lit ? 1 : 0.72}
                />
              </g>
            );
          })}

          {/* Mirrored Outer RPM Scale Labels (0..50 ×100) */}
          {marks.map((val) => {
            const ratio = Math.min(1, (val * 100) / rpmScale.maxRpm);
            const labelRadius = 248 + ratio * 22;
            const leftPt = polar(CX, CY, labelRadius, LEFT_START + ratio * (LEFT_END - LEFT_START));
            const rightPt = polar(CX, CY, labelRadius, RIGHT_START + ratio * (RIGHT_END - RIGHT_START));
            const isRed = val * 100 >= rpmScale.redlineStartRpm;
            const labelClass = `font-mono text-[14px] font-bold tabular-nums ${
              isRed ? 'fill-red-500' : 'fill-slate-600 dark:fill-cyan-100/80'
            }`;
            return (
              <g key={val}>
                <text x={leftPt.x.toFixed(1)} y={leftPt.y.toFixed(1)} textAnchor="middle" dominantBaseline="central" className={labelClass}>
                  {val}
                </text>
                <text x={rightPt.x.toFixed(1)} y={rightPt.y.toFixed(1)} textAnchor="middle" dominantBaseline="central" className={labelClass}>
                  {val}
                </text>
              </g>
            );
          })}

          {/* Center Octagonal Sapphire Crystal Housing */}
          <g filter="url(#turb-shadow)">
            <polygon points={outerOctagon} fill="url(#turb-oct-bezel)" />
            <polygon
              points={innerOctagon}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#turb-core-face)] dark:stroke-black"
              strokeWidth="2.5"
            />
          </g>

          {/* Subtle upper RPM numeric pill-free readout inside octagon */}
          <text
            x={CX}
            y={CY - 66}
            textAnchor="middle"
            className="fill-sky-600 font-mono text-[11px] font-bold tracking-[0.2em] dark:fill-cyan-300/90"
          >
            TÜRBİN · ×100
          </text>
          <text
            data-testid="turbine-rpm-value"
            x={CX}
            y={CY - 46}
            textAnchor="middle"
            className={`font-mono text-[15px] font-black tabular-nums ${
              !engineRunning ? 'fill-slate-500' : inRedline ? 'fill-red-500' : 'fill-amber-600 dark:fill-orange-300'
            }`}
          >
            {engineRunning ? `${Math.round(rpm)} dev/dk` : '0 dev/dk'}
          </text>

          {/* Giant Center Floating Speed */}
          <text
            data-testid="turbine-speed-value"
            x={CX}
            y={CY + 24}
            textAnchor="middle"
            className={`font-display text-[88px] font-black tracking-[-0.04em] tabular-nums ${
              isOverLimit ? 'fill-red-500' : 'fill-slate-900 dark:fill-white'
            }`}
          >
            {displaySpeed}
          </text>
          <text
            x={CX}
            y={CY + 48}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[11px] font-bold tracking-[0.18em] uppercase dark:fill-cyan-200/80"
          >
            {!engineRunning
              ? 'motor kapalı'
              : isIdle
                ? `${unitLabel(unit)} · rölanti`
                : `${unitLabel(unit)} · ${statusText}`}
          </text>

          {/* Live Gear Diamond at Bottom of Octagon */}
          <polygon
            points={`${CX},${CY + 60} ${CX + 24},${CY + 78} ${CX},${CY + 96} ${CX - 24},${CY + 78}`}
            className="fill-slate-200 stroke-sky-500/60 dark:fill-slate-900 dark:stroke-cyan-400/70"
            strokeWidth="1.8"
          />
          <text
            data-testid="turbine-gear-value"
            x={CX}
            y={CY + 84}
            textAnchor="middle"
            className={`font-mono text-[18px] font-black tabular-nums ${
              !engineRunning ? 'fill-slate-500' : inRedline ? 'fill-red-500' : 'fill-amber-600 dark:fill-orange-300'
            }`}
          >
            {gearLabel}
          </text>
        </svg>

        {/* Sleek Linear Speed Track Below Turbine Wings */}
        <div className="mt-2 w-full max-w-[420px] px-4 landscape-sm:mt-1.5">
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-300/80 shadow-inner dark:bg-slate-800/95">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${speedPct.toFixed(1)}%`,
                background: isOverLimit
                  ? '#ef4444'
                  : 'linear-gradient(90deg, #38bdf8 0%, #22d3ee 55%, #f97316 100%)',
                boxShadow: isOverLimit ? '0 0 10px rgba(239,68,68,0.65)' : '0 0 10px rgba(56,189,248,0.55)',
              }}
            />
            {maxSpeedKmh >= 5 && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 w-1 rounded-full bg-amber-400"
                style={{ left: `calc(${peakPct.toFixed(1)}% - 2px)` }}
              />
            )}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
            <span>0</span>
            <span>{Math.round(maxScaleDisplay / 2)}</span>
            <span>{maxScaleDisplay} {unitLabel(unit)}</span>
          </div>
        </div>
      </div>

      {/* Shared Speed Limit Sign & active road label */}
      <div className="mt-1.5 flex items-center justify-center gap-3 pb-2.5 landscape-sm:mt-0.5 landscape-sm:pb-2">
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
