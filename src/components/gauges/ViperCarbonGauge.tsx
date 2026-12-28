import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface ViperCarbonGaugeProps {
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

const CX = 250;
const CY = 252;
const RADIUS = 186;
const START_ANGLE = 132;
const SWEEP = 276;
const SHIFT_LED_COUNT = 14;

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

export const ViperCarbonGauge: React.FC<ViperCarbonGaugeProps> = ({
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

  const { rpm, rpmProgress, rpmScale, rpmTicks, inRedline, isIdle, gearLabel } = useTachometer(
    speedKmh,
    smoothSpeedKmh,
    maxScaleKmh,
    engineRunning,
  );

  const speedProgress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const rpmEndAngle = START_ANGLE + rpmProgress * SWEEP;
  const redlineStartAngle = START_ANGLE + (rpmScale.redlineStartRpm / rpmScale.maxRpm) * SWEEP;
  const speedArcPath =
    speedProgress > 0.002
      ? describeArc(CX, CY, RADIUS - 36, START_ANGLE, START_ANGLE + speedProgress * SWEEP)
      : '';
  const rpmTrackPath = useMemo(
    () => describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP),
    [],
  );
  const rpmActivePath =
    rpmProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, rpmEndAngle) : '';
  const redlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 18, redlineStartAngle, START_ANGLE + SWEEP),
    [redlineStartAngle],
  );
  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));
  const peakAngle = START_ANGLE + peakProgress * SWEEP;
  const peakIn = polar(CX, CY, RADIUS - 44, peakAngle);
  const peakOut = polar(CX, CY, RADIUS - 28, peakAngle);

  const needleTip = polar(CX, CY, RADIUS - 12, rpmEndAngle);
  const needleLeft = polar(CX, CY, 11, rpmEndAngle - 90);
  const needleRight = polar(CX, CY, 11, rpmEndAngle + 90);
  const needleTail = polar(CX, CY, 38, rpmEndAngle + 180);

  const activeLedCount = engineRunning ? Math.round(rpmProgress * SHIFT_LED_COUNT) : 0;

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(760px,100%)] flex-col items-center justify-center select-none">
      {/* Curved LED shift-light visor bar */}
      <div
        aria-hidden="true"
        className="mb-1 flex items-center justify-center gap-1 rounded-full border border-red-900/50 bg-slate-900/90 px-3 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.14)] landscape-sm:mb-0.5 landscape-sm:px-2.5 landscape-sm:py-0.5 dark:border-red-500/35"
      >
        {Array.from({ length: SHIFT_LED_COUNT }).map((_, i) => {
          const lit = i < activeLedCount;
          const color =
            i < 6 ? '#22c55e' : i < 10 ? '#f59e0b' : '#ef4444';
          return (
            <span
              key={i}
              className={`h-2 w-2.5 rounded-[2px] transition-all duration-100 landscape-sm:h-1.5 landscape-sm:w-2 ${
                lit && inRedline && i >= 10 ? 'animate-pulse' : ''
              }`}
              style={{
                backgroundColor: lit ? color : 'rgba(51,65,85,0.55)',
                boxShadow: lit ? `0 0 8px ${color}, inset 0 1px 0 rgba(255,255,255,0.5)` : 'none',
              }}
            />
          );
        })}
      </div>

      {/* Main 3D Carbon Viper Tachometer + Flank Wing Telemetry */}
      <div className="gauge-3d-plane flex w-full items-center justify-center gap-2 landscape-lg:gap-4 landscape-sm:gap-2">
        {/* Left Wing: Speed mini-pod */}
        <div className="wing-3d-card hidden w-[112px] shrink-0 flex-col items-center justify-center rounded-2xl border-red-500/30 px-2.5 py-3 text-center @min-[520px]:flex landscape-lg:w-[132px] landscape-lg:py-3.5 landscape-sm:w-[100px] landscape-sm:py-2">
          <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-red-500/90 uppercase">
            Hız
          </span>
          <span
            data-testid="viper-wing-speed"
            className={`mt-1 font-display text-3xl font-black leading-none tabular-nums landscape-lg:text-4xl landscape-sm:text-2xl ${
              isOverLimit ? 'speed-limit-over-3d text-red-500' : 'text-slate-900 dark:text-white'
            }`}
          >
            {displaySpeed}
          </span>
          <span className="mt-1 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {unitLabel(unit)}
          </span>
        </div>

        {/* Center Command Dial: Carbon-fiber Redline 3D Tachometer */}
        <div className="@container relative aspect-square w-[min(340px,86vw,calc(100dvh-208px))] shrink-0 landscape-lg:w-[min(378px,calc(100dvh-210px))] landscape-sm:w-[min(248px,calc(100dvh-160px))]">
          <svg
            viewBox="16 14 468 468"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Viper V10 devir göstergesi ${Math.round(rpm)} devir, hız ${displaySpeed} ${unitLabel(unit)}`}
          >
            <defs>
              <linearGradient id="viper-bezel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#7f1d1d" stopOpacity="0.98" />
                <stop offset="56%" stopColor="#1e1b20" stopOpacity="1" />
                <stop offset="84%" stopColor="#991b1b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#dc2626" stopOpacity="0.9" />
              </linearGradient>
              <radialGradient id="viper-face" cx="50%" cy="32%" r="65%">
                <stop offset="0%" stopColor="#1c191f" />
                <stop offset="58%" stopColor="#09080c" />
                <stop offset="100%" stopColor="#020204" />
              </radialGradient>
              <pattern id="viper-carbon" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="12" height="12" fill="transparent" />
                <rect width="6" height="6" fill="rgba(255,255,255,0.032)" />
                <rect x="6" y="6" width="6" height="6" fill="rgba(255,255,255,0.022)" />
              </pattern>
              <linearGradient id="viper-rpm-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f97316" />
                <stop offset="55%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
              <radialGradient id="viper-hub" cx="35%" cy="28%" r="68%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="45%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#450a0a" />
              </radialGradient>
              <filter id="viper-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation="2.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Drop shadow */}
            <circle cx={CX} cy={CY + 10} r={RADIUS + 38} className="fill-slate-900/20 dark:fill-black/80" />
            {/* Crimson anodized 3D outer bezel */}
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 36}
              className="fill-slate-200 stroke-red-500/75 dark:fill-[url(#viper-bezel)] dark:stroke-red-300/50"
              strokeWidth="3"
            />
            {/* Inner recessed carbon face */}
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#viper-face)] dark:stroke-black/95"
              strokeWidth="3"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 25}
              fill="url(#viper-carbon)"
              className="hidden dark:block"
            />

            {/* Outer redline band */}
            <path
              d={redlinePath}
              fill="none"
              stroke="#ef4444"
              strokeOpacity={inRedline ? 1 : 0.78}
              strokeWidth="8"
              strokeLinecap="round"
              filter={inRedline ? 'url(#viper-glow)' : undefined}
            />

            {/* RPM outer track + active sweep */}
            <path
              d={rpmTrackPath}
              fill="none"
              className="stroke-slate-300/90 dark:stroke-zinc-800/95"
              strokeWidth="22"
              strokeLinecap="round"
            />
            {rpmActivePath && (
              <path
                d={rpmActivePath}
                fill="none"
                stroke={inRedline ? '#ef4444' : 'url(#viper-rpm-grad)'}
                strokeWidth="22"
                strokeLinecap="round"
                filter="url(#viper-glow)"
              />
            )}

            {/* Inner speed progress ring */}
            <path
              d={describeArc(CX, CY, RADIUS - 36, START_ANGLE, START_ANGLE + SWEEP)}
              fill="none"
              className="stroke-slate-200 dark:stroke-white/10"
              strokeWidth="7"
              strokeLinecap="round"
            />
            {speedArcPath && (
              <path
                d={speedArcPath}
                fill="none"
                stroke={isOverLimit ? '#ef4444' : preset.primary}
                strokeWidth="7"
                strokeLinecap="round"
                filter="url(#viper-glow)"
              />
            )}

            {maxSpeedKmh >= 5 && (
              <line
                x1={peakIn.x.toFixed(1)}
                y1={peakIn.y.toFixed(1)}
                x2={peakOut.x.toFixed(1)}
                y2={peakOut.y.toFixed(1)}
                stroke="#f59e0b"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )}

            {/* RPM ticks and numerals */}
            {rpmTicks.map((tick) => {
              const angle = START_ANGLE + tick.ratio * SWEEP;
              const p1 = polar(CX, CY, tick.major ? RADIUS - 26 : RADIUS - 20, angle);
              const p2 = polar(CX, CY, RADIUS - 11, angle);
              const lp = polar(CX, CY, RADIUS - 62, angle);
              const isActive = angle <= rpmEndAngle + 0.5;
              return (
                <g key={tick.rpm}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={tick.inRedline ? '#ef4444' : isActive ? '#fb923c' : undefined}
                    className={!tick.inRedline && !isActive ? 'stroke-slate-400 dark:stroke-zinc-500' : undefined}
                    strokeWidth={tick.major ? 3.5 : 2}
                    strokeLinecap="round"
                  />
                  {tick.label !== null && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-mono text-[23px] font-black tabular-nums ${
                        tick.inRedline
                          ? 'fill-red-500'
                          : isActive
                            ? 'fill-amber-500 dark:fill-amber-300'
                            : 'fill-slate-700 dark:fill-zinc-200'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Sweeping 3D Needle */}
            <g filter="url(#viper-glow)">
              <polygon
                points={`${needleTip.x.toFixed(1)},${needleTip.y.toFixed(1)} ${needleLeft.x.toFixed(1)},${needleLeft.y.toFixed(1)} ${needleTail.x.toFixed(1)},${needleTail.y.toFixed(1)} ${needleRight.x.toFixed(1)},${needleRight.y.toFixed(1)}`}
                fill={inRedline ? '#ff3b3b' : '#ef4444'}
              />
              <line
                x1={needleTip.x.toFixed(1)}
                y1={needleTip.y.toFixed(1)}
                x2={CX}
                y2={CY}
                stroke="#ffffff"
                strokeOpacity="0.65"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
            <circle cx={CX} cy={CY} r={22} fill="url(#viper-hub)" stroke="#fecaca" strokeWidth="2.5" />
          </svg>

          {/* Upper aperture: V10 badge */}
          <div className="pointer-events-none absolute top-[34%] left-1/2 -translate-x-1/2 flex flex-col items-center">
            <span className="whitespace-nowrap rounded border border-red-500/45 bg-red-950/75 px-1.5 py-0.5 font-mono text-[clamp(0.38rem,2.6cqw,0.58rem)] font-black tracking-[0.18em] text-red-200 shadow-sm">
              V10 · ×100
            </span>
          </div>

          {/* Lower aperture: floating digital speed (visible cleanly on all viewports) */}
          <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[14%] flex flex-col items-center">
            <div
              data-testid="viper-speed-value"
              className={`font-display text-[clamp(1.7rem,19cqw,3.4rem)] font-black leading-none tracking-[-0.04em] tabular-nums ${
                isOverLimit ? 'speed-limit-over-3d text-red-500' : 'text-slate-900 dark:text-white'
              }`}
              style={!isOverLimit ? { textShadow: '0 2px 12px rgba(0,0,0,0.65)' } : undefined}
            >
              {displaySpeed}
            </div>
            <span className="mt-0.5 font-mono text-[clamp(0.42rem,3.2cqw,0.64rem)] font-bold tracking-wider uppercase text-slate-500 dark:text-zinc-300">
              {!engineRunning
                ? 'motor kapalı'
                : isIdle
                  ? `${unitLabel(unit)} · rölanti`
                  : `${unitLabel(unit)} · ${statusText}`}
            </span>
          </div>
        </div>

        {/* Right Wing: Gear mini-pod */}
        <div className="wing-3d-card hidden w-[112px] shrink-0 flex-col items-center justify-center rounded-2xl border-red-500/30 px-2.5 py-3 text-center @min-[520px]:flex landscape-lg:w-[132px] landscape-lg:py-3.5 landscape-sm:w-[100px] landscape-sm:py-2">
          <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-red-500/90 uppercase">
            Vites
          </span>
          <span
            data-testid="viper-gear-value"
            className={`mt-1 font-mono text-3xl font-black leading-none tabular-nums landscape-lg:text-4xl landscape-sm:text-2xl ${
              !engineRunning
                ? 'text-slate-500'
                : inRedline
                  ? 'text-red-500'
                  : 'text-amber-500 dark:text-amber-400'
            }`}
          >
            {gearLabel}
          </span>
          <span className="mt-1 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {!engineRunning ? 'STOP' : isIdle ? 'RÖLANTİ' : '30 km/s'}
          </span>
        </div>
      </div>

      {/* Shared Speed Limit Sign & active road label */}
      <div className="mt-1.5 flex items-center justify-center gap-3 pb-2.5 landscape-sm:-mt-0.5 landscape-sm:pb-2">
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
