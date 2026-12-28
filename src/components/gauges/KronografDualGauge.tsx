import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface KronografDualGaugeProps {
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

const CX = 250;
const CY = 250;
const RADIUS = 192;
const START_ANGLE = 135;
const SWEEP = 270;
const SHIFT_BAR_STEPS = 8;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const large = Math.max(0, endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

/**
 * Kronograf 3D: Swiss titanium twin-cannon cockpit gauge placing a sculpted
 * speedometer (left) and tachometer (right) side by side with a center gear bridge.
 */
export const KronografDualGauge: React.FC<KronografDualGaugeProps> = ({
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

  const { rpm, rpmMultiplier, rpmProgress, rpmScale, rpmTicks, inRedline, isIdle, gearLabel } =
    useTachometer(speedKmh, smoothSpeedKmh, maxScaleKmh, engineRunning);

  const speedProgress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const speedAngle = START_ANGLE + speedProgress * SWEEP;
  const rpmAngle = START_ANGLE + rpmProgress * SWEEP;
  const redlineStartAngle = START_ANGLE + (rpmScale.redlineStartRpm / rpmScale.maxRpm) * SWEEP;
  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));
  const peakAngle = START_ANGLE + peakProgress * SWEEP;
  const limitStartAngle =
    speedLimitKmh > 0 && speedLimitKmh < maxScaleEffectiveKmh
      ? START_ANGLE + (speedLimitKmh / maxScaleEffectiveKmh) * SWEEP
      : null;

  const trackPath = useMemo(() => describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP), []);
  const speedArcPath =
    speedProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, speedAngle) : '';
  const speedLimitPath =
    limitStartAngle !== null
      ? describeArc(CX, CY, RADIUS + 15, limitStartAngle, START_ANGLE + SWEEP)
      : '';
  const rpmArcPath =
    rpmProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, rpmAngle) : '';
  const rpmRedlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 15, redlineStartAngle, START_ANGLE + SWEEP),
    [redlineStartAngle],
  );

  // Knife-edge 3D mechanical needles with counterweight tails
  const spdTip = polar(CX, CY, RADIUS - 18, speedAngle);
  const spdL = polar(CX, CY, 11, speedAngle - 90);
  const spdR = polar(CX, CY, 11, speedAngle + 90);
  const spdTail = polar(CX, CY, 38, speedAngle + 180);

  const rpmTip = polar(CX, CY, RADIUS - 18, rpmAngle);
  const rpmL = polar(CX, CY, 11, rpmAngle - 90);
  const rpmR = polar(CX, CY, 11, rpmAngle + 90);
  const rpmTail = polar(CX, CY, 38, rpmAngle + 180);

  const peakIn = polar(CX, CY, RADIUS - 14, peakAngle);
  const peakOut = polar(CX, CY, RADIUS + 10, peakAngle);

  const speedStep = unit === 'mph' ? 20 : maxScaleDisplay > 220 ? 40 : 20;
  const speedTicks = useMemo(() => {
    const items: Array<{ val: number; angle: number; major: boolean; label: string | null }> = [];
    const minor = speedStep / 2;
    for (let v = 0; v <= maxScaleDisplay; v += minor) {
      const major = v % speedStep === 0;
      const showLabel = major && v % 40 === 0;
      items.push({
        val: v,
        angle: START_ANGLE + (v / maxScaleDisplay) * SWEEP,
        major,
        label: showLabel ? String(v) : null,
      });
    }
    return items;
  }, [maxScaleDisplay, speedStep]);

  const activeBars = engineRunning ? Math.round(rpmProgress * SHIFT_BAR_STEPS) : 0;

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(820px,100%)] flex-col items-center justify-center select-none">
      {/* Shared brushed titanium deck holding side-by-side speedometer & tachometer */}
      <div className="gauge-3d-plane relative flex w-full items-center justify-center rounded-[2rem] border border-slate-300/80 bg-gradient-to-b from-slate-100 via-slate-200/90 to-slate-300/85 px-2.5 py-2.5 shadow-[0_18px_36px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] landscape-sm:px-2 landscape-sm:py-1.5 dark:border-slate-500/35 dark:from-[#1b2029] dark:via-[#0f131a] dark:to-[#07090d] dark:shadow-[0_24px_48px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(226,232,240,0.22),inset_0_-6px_14px_rgba(0,0,0,0.75)]">
        {/* Top subtle titanium bezel seam highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-slate-300/35"
        />

        <div className="flex w-full items-center justify-center gap-1.5 @min-[420px]:gap-2.5 landscape-lg:gap-3">
          {/* LEFT 3D POD: SPEEDOMETER */}
          <div className="@container relative aspect-square w-[45%] max-w-[min(360px,calc(100dvh-205px))] shrink-0 landscape-sm:max-w-[calc(100dvh-165px)]">
            <svg
              viewBox="12 12 476 476"
              className="cockpit-svg h-full w-full overflow-visible"
              role="img"
              aria-label={`Anlık hız ${displaySpeed} ${unitLabel(unit)}`}
            >
              <defs>
                <linearGradient id="krono-titanium-rim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f1f5f9" />
                  <stop offset="28%" stopColor="#64748b" />
                  <stop offset="52%" stopColor="#e2e8f0" />
                  <stop offset="78%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
                <linearGradient id="krono-inner-chamfer" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#0f172a" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#475569" stopOpacity="0.85" />
                </linearGradient>
                <radialGradient id="krono-face-dark" cx="50%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#252c38" />
                  <stop offset="48%" stopColor="#11151d" />
                  <stop offset="86%" stopColor="#07090d" />
                  <stop offset="100%" stopColor="#020306" />
                </radialGradient>
                <radialGradient id="krono-face-light" cx="50%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="58%" stopColor="#f1f5f9" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </radialGradient>
                <radialGradient id="krono-sapphire" cx="50%" cy="18%" r="55%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
                  <stop offset="55%" stopColor="#ffffff" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="krono-needle-spd" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="50%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#64748b" />
                </linearGradient>
                <linearGradient id="krono-needle-red" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#fca5a5" />
                  <stop offset="45%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
                <radialGradient id="krono-brass-cap" cx="35%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#fef3c7" />
                  <stop offset="42%" stopColor="#d97706" />
                  <stop offset="80%" stopColor="#78350f" />
                  <stop offset="100%" stopColor="#291205" />
                </radialGradient>
                <filter id="krono-shadow" x="-25%" y="-25%" width="150%" height="150%">
                  <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.6" />
                </filter>
                <filter id="krono-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer drop shadow + brushed titanium stepped bezel */}
              <circle cx={CX} cy={CY + 7} r={RADIUS + 40} className="fill-slate-900/20 dark:fill-black/85" />
              <circle cx={CX} cy={CY} r={RADIUS + 40} fill="url(#krono-titanium-rim)" />
              <circle cx={CX} cy={CY} r={RADIUS + 31} fill="url(#krono-inner-chamfer)" />
              <circle
                cx={CX}
                cy={CY}
                r={RADIUS + 25}
                className="fill-[url(#krono-face-light)] dark:fill-[url(#krono-face-dark)]"
              />

              {/* Concentric guilloché engraving rings */}
              {[154, 124, 96].map((r) => (
                <circle
                  key={r}
                  cx={CX}
                  cy={CY}
                  r={r}
                  fill="none"
                  className="stroke-slate-400/20 dark:stroke-slate-500/18"
                  strokeWidth="1.2"
                />
              ))}

              {/* Subtle bezel screw markers (4-point mechanical anchor) */}
              {[45, 135, 225, 315].map((deg) => {
                const pt = polar(CX, CY, RADIUS + 35, deg);
                return (
                  <circle
                    key={deg}
                    cx={pt.x.toFixed(1)}
                    cy={pt.y.toFixed(1)}
                    r="2.8"
                    className="fill-slate-700/70 stroke-slate-200/60 dark:fill-slate-950/90 dark:stroke-slate-300/45"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Speed limit outer warning arc */}
              {speedLimitPath && (
                <path
                  d={speedLimitPath}
                  fill="none"
                  stroke="#ef4444"
                  strokeOpacity={isOverLimit ? 0.95 : 0.45}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  filter={isOverLimit ? 'url(#krono-glow)' : undefined}
                />
              )}

              {/* Recessed track channel */}
              <path
                d={trackPath}
                fill="none"
                className="stroke-slate-300/85 dark:stroke-slate-900"
                strokeWidth="16"
                strokeLinecap="round"
              />
              {speedArcPath && (
                <path
                  d={speedArcPath}
                  fill="none"
                  stroke={isOverLimit ? '#ef4444' : '#38bdf8'}
                  strokeOpacity="0.92"
                  strokeWidth="11"
                  strokeLinecap="round"
                  filter="url(#krono-glow)"
                />
              )}

              {/* Precision radial ticks & numerals */}
              {speedTicks.map((tick) => {
                const p1 = polar(CX, CY, tick.major ? RADIUS - 36 : RADIUS - 26, tick.angle);
                const p2 = polar(CX, CY, RADIUS - 15, tick.angle);
                const lp = polar(CX, CY, RADIUS - 62, tick.angle);
                const isActive = tick.angle <= speedAngle + 0.5;
                const isLim = limitStartAngle !== null && tick.angle >= limitStartAngle - 0.5;
                return (
                  <g key={tick.val}>
                    <line
                      x1={p1.x.toFixed(1)}
                      y1={p1.y.toFixed(1)}
                      x2={p2.x.toFixed(1)}
                      y2={p2.y.toFixed(1)}
                      stroke={isLim && isOverLimit ? '#ef4444' : isActive ? '#38bdf8' : undefined}
                      className={
                        !isActive && !(isLim && isOverLimit)
                          ? 'stroke-slate-500/80 dark:stroke-slate-400/75'
                          : undefined
                      }
                      strokeWidth={tick.major ? 3.4 : 1.8}
                      strokeLinecap="round"
                    />
                    {tick.label && (
                      <text
                        x={lp.x.toFixed(1)}
                        y={lp.y.toFixed(1)}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className={`font-mono text-[23px] font-bold tabular-nums ${
                          isLim && isOverLimit
                            ? 'fill-red-500'
                            : isActive
                              ? 'fill-slate-900 dark:fill-white'
                              : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        {tick.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Peak recorded speed gold index pin */}
              {maxSpeedKmh >= 5 && (
                <line
                  x1={peakIn.x.toFixed(1)}
                  y1={peakIn.y.toFixed(1)}
                  x2={peakOut.x.toFixed(1)}
                  y2={peakOut.y.toFixed(1)}
                  stroke="#d97706"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              )}

              {/* Sapphire glass dome reflection */}
              <ellipse
                cx={CX}
                cy={CY - 78}
                rx={RADIUS - 24}
                ry={92}
                fill="url(#krono-sapphire)"
              />

              {/* Knife-edge 3D mechanical needle */}
              <g filter="url(#krono-shadow)">
                <polygon
                  points={`${spdTip.x.toFixed(1)},${spdTip.y.toFixed(1)} ${spdL.x.toFixed(1)},${spdL.y.toFixed(1)} ${spdTail.x.toFixed(1)},${spdTail.y.toFixed(1)} ${spdR.x.toFixed(1)},${spdR.y.toFixed(1)}`}
                  fill={isOverLimit ? 'url(#krono-needle-red)' : 'url(#krono-needle-spd)'}
                />
              </g>
              <circle cx={CX} cy={CY} r="20" fill="url(#krono-brass-cap)" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx={CX} cy={CY} r="7" className="fill-slate-900/90" />
            </svg>

            {/* Lower aperture digital speed readout (keeps needle fully visible above) */}
            <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[13.5%] flex flex-col items-center">
              <div
                data-testid="chronograph-speed-value"
                className={`font-display text-[clamp(1.25rem,17.5cqw,3.4rem)] font-bold leading-none tracking-[-0.04em] tabular-nums ${
                  isOverLimit ? 'speed-limit-over-3d text-red-500' : 'text-slate-900 dark:text-white'
                }`}
              >
                {displaySpeed}
              </div>
              <span className="mt-0.5 font-mono text-[clamp(0.45rem,4cqw,0.72rem)] font-semibold tracking-wider text-slate-600 dark:text-slate-300">
                {isOverLimit ? 'LİMİT AŞILDI' : unitLabel(unit)}
              </span>
            </div>
            <div className="pointer-events-none absolute top-[34%] left-1/2 max-w-[54%] -translate-x-1/2 truncate font-mono text-[clamp(0.4rem,3.3cqw,0.62rem)] font-bold tracking-widest whitespace-nowrap text-slate-500 dark:text-slate-400">
              {statusText === 'GPS HAZIR' || statusText === 'CANLI GPS' ? 'HIZ' : statusText}
            </div>
          </div>

          {/* CENTER SCULPTED GEAR BRIDGE */}
          <div className="flex w-[10%] min-w-[34px] max-w-[60px] shrink-0 flex-col items-center justify-center gap-2 py-2">
            {/* Vertical micro shift-LED column */}
            <div className="flex flex-col-reverse items-center gap-1" aria-hidden="true">
              {Array.from({ length: SHIFT_BAR_STEPS }).map((_, i) => {
                const lit = i < activeBars;
                const color = i < 4 ? '#38bdf8' : i < 6 ? '#f59e0b' : '#ef4444';
                return (
                  <span
                    key={i}
                    className="h-1.5 w-3.5 rounded-[2px] transition-opacity duration-100 @min-[520px]:h-2 @min-[520px]:w-4.5"
                    style={{
                      backgroundColor: lit ? color : 'rgba(100,116,139,0.28)',
                      boxShadow: lit ? `0 0 8px ${color}` : 'none',
                    }}
                  />
                );
              })}
            </div>

            {/* Recessed mechanical gear plate */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-400/60 bg-white/85 px-1.5 py-1.5 shadow-[inset_0_2px_6px_rgba(15,23,42,0.12)] @min-[520px]:px-2.5 @min-[520px]:py-2 dark:border-slate-500/40 dark:bg-black/80 dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.14)]">
              <span className="font-mono text-[8px] font-semibold tracking-widest text-slate-500 @min-[520px]:text-[9px] dark:text-slate-400">
                VİTES
              </span>
              <span
                data-testid="chronograph-gear-value"
                className={`font-display text-lg font-bold leading-none tabular-nums @min-[520px]:text-2xl ${
                  inRedline ? 'text-red-500' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {gearLabel}
              </span>
            </div>
          </div>

          {/* RIGHT 3D POD: TACHOMETER */}
          <div className="@container relative aspect-square w-[45%] max-w-[min(360px,calc(100dvh-205px))] shrink-0 landscape-sm:max-w-[calc(100dvh-165px)]">
            <svg
              viewBox="12 12 476 476"
              className="cockpit-svg h-full w-full overflow-visible"
              role="img"
              aria-label={`Devir göstergesi ${Math.round(rpm)} devir dakika`}
            >
              <defs>
                <linearGradient id="krono-r-titanium-rim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f1f5f9" />
                  <stop offset="28%" stopColor="#64748b" />
                  <stop offset="52%" stopColor="#e2e8f0" />
                  <stop offset="78%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
                <linearGradient id="krono-r-inner-chamfer" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#0f172a" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#475569" stopOpacity="0.85" />
                </linearGradient>
                <radialGradient id="krono-r-face-dark" cx="50%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#252c38" />
                  <stop offset="48%" stopColor="#11151d" />
                  <stop offset="86%" stopColor="#07090d" />
                  <stop offset="100%" stopColor="#020306" />
                </radialGradient>
                <radialGradient id="krono-r-face-light" cx="50%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="58%" stopColor="#f1f5f9" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </radialGradient>
                <radialGradient id="krono-r-sapphire" cx="50%" cy="18%" r="55%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
                  <stop offset="55%" stopColor="#ffffff" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="krono-r-needle-red" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#fca5a5" />
                  <stop offset="45%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
                <radialGradient id="krono-r-brass-cap" cx="35%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#fef3c7" />
                  <stop offset="42%" stopColor="#d97706" />
                  <stop offset="80%" stopColor="#78350f" />
                  <stop offset="100%" stopColor="#291205" />
                </radialGradient>
                <linearGradient id="krono-rpm-arc" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="62%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ef4444" />
                </linearGradient>
                <filter id="krono-r-shadow" x="-25%" y="-25%" width="150%" height="150%">
                  <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.6" />
                </filter>
                <filter id="krono-r-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle cx={CX} cy={CY + 7} r={RADIUS + 40} className="fill-slate-900/20 dark:fill-black/85" />
              <circle cx={CX} cy={CY} r={RADIUS + 40} fill="url(#krono-r-titanium-rim)" />
              <circle cx={CX} cy={CY} r={RADIUS + 31} fill="url(#krono-r-inner-chamfer)" />
              <circle
                cx={CX}
                cy={CY}
                r={RADIUS + 25}
                className="fill-[url(#krono-r-face-light)] dark:fill-[url(#krono-r-face-dark)]"
              />

              {[154, 124, 96].map((r) => (
                <circle
                  key={r}
                  cx={CX}
                  cy={CY}
                  r={r}
                  fill="none"
                  className="stroke-slate-400/20 dark:stroke-slate-500/18"
                  strokeWidth="1.2"
                />
              ))}

              {[45, 135, 225, 315].map((deg) => {
                const pt = polar(CX, CY, RADIUS + 35, deg);
                return (
                  <circle
                    key={deg}
                    cx={pt.x.toFixed(1)}
                    cy={pt.y.toFixed(1)}
                    r="2.8"
                    className="fill-slate-700/70 stroke-slate-200/60 dark:fill-slate-950/90 dark:stroke-slate-300/45"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Redline outer band */}
              <path
                d={rpmRedlinePath}
                fill="none"
                stroke="#ef4444"
                strokeOpacity={inRedline ? 1 : 0.72}
                strokeWidth="7"
                strokeLinecap="round"
                filter={inRedline ? 'url(#krono-r-glow)' : undefined}
              />

              <path
                d={trackPath}
                fill="none"
                className="stroke-slate-300/85 dark:stroke-slate-900"
                strokeWidth="16"
                strokeLinecap="round"
              />
              {rpmArcPath && (
                <path
                  d={rpmArcPath}
                  fill="none"
                  stroke={inRedline ? '#ef4444' : 'url(#krono-rpm-arc)'}
                  strokeWidth="11"
                  strokeLinecap="round"
                  filter="url(#krono-r-glow)"
                />
              )}

              {rpmTicks.map((tick) => {
                const angle = START_ANGLE + tick.ratio * SWEEP;
                const p1 = polar(CX, CY, tick.major ? RADIUS - 36 : RADIUS - 26, angle);
                const p2 = polar(CX, CY, RADIUS - 15, angle);
                const lp = polar(CX, CY, RADIUS - 62, angle);
                const isActive = angle <= rpmAngle + 0.5;
                return (
                  <g key={tick.rpm}>
                    <line
                      x1={p1.x.toFixed(1)}
                      y1={p1.y.toFixed(1)}
                      x2={p2.x.toFixed(1)}
                      y2={p2.y.toFixed(1)}
                      stroke={tick.inRedline ? '#ef4444' : isActive ? '#f59e0b' : undefined}
                      className={
                        !tick.inRedline && !isActive
                          ? 'stroke-slate-500/80 dark:stroke-slate-400/75'
                          : undefined
                      }
                      strokeWidth={tick.major ? 3.4 : 1.8}
                      strokeLinecap="round"
                    />
                    {tick.label !== null && (
                      <text
                        x={lp.x.toFixed(1)}
                        y={lp.y.toFixed(1)}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className={`font-mono text-[23px] font-bold tabular-nums ${
                          tick.inRedline
                            ? 'fill-red-500'
                            : isActive
                              ? 'fill-amber-600 dark:fill-amber-300'
                              : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        {tick.label}
                      </text>
                    )}
                  </g>
                );
              })}

              <ellipse
                cx={CX}
                cy={CY - 78}
                rx={RADIUS - 24}
                ry={92}
                fill="url(#krono-r-sapphire)"
              />

              {/* Crimson mechanical tach needle */}
              <g filter="url(#krono-r-shadow)">
                <polygon
                  points={`${rpmTip.x.toFixed(1)},${rpmTip.y.toFixed(1)} ${rpmL.x.toFixed(1)},${rpmL.y.toFixed(1)} ${rpmTail.x.toFixed(1)},${rpmTail.y.toFixed(1)} ${rpmR.x.toFixed(1)},${rpmR.y.toFixed(1)}`}
                  fill="url(#krono-r-needle-red)"
                />
              </g>
              <circle cx={CX} cy={CY} r="20" fill="url(#krono-r-brass-cap)" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx={CX} cy={CY} r="7" className="fill-slate-900/90" />
            </svg>

            <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center">
              <span className="font-mono text-[clamp(0.45rem,4cqw,0.74rem)] font-semibold tracking-wider text-slate-600 dark:text-slate-300">
                {!engineRunning ? 'kapalı' : isIdle ? 'rölanti' : `dev/dk · ${rpmMultiplier}×`}
              </span>
            </div>
            <div className="pointer-events-none absolute top-[34%] left-1/2 -translate-x-1/2 font-mono text-[clamp(0.4rem,3.3cqw,0.62rem)] font-bold tracking-widest whitespace-nowrap text-slate-500 dark:text-slate-400">
              DEVİR ×100
            </div>
          </div>
        </div>
      </div>

      {/* Shared speed limit sign & road label */}
      <div className="mt-2 flex items-center justify-center gap-3 pb-3 landscape-sm:mt-1 landscape-sm:pb-2">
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
