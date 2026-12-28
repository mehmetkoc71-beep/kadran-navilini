import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface MachOneClassicGaugeProps {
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
const RADIUS = 190;
const START_ANGLE = 135;
const SWEEP = 270;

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

export const MachOneClassicGauge: React.FC<MachOneClassicGaugeProps> = ({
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
    useTachometer(
      speedKmh,
      smoothSpeedKmh,
      maxScaleKmh,
      engineRunning,
    );

  const speedProgress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const speedAngle = START_ANGLE + speedProgress * SWEEP;
  const rpmAngle = START_ANGLE + rpmProgress * SWEEP;
  const redlineStartAngle = START_ANGLE + (rpmScale.redlineStartRpm / rpmScale.maxRpm) * SWEEP;

  const speedNeedleTip = polar(CX, CY, RADIUS - 30, speedAngle);
  const speedNeedleL = polar(CX, CY, 10, speedAngle - 90);
  const speedNeedleR = polar(CX, CY, 10, speedAngle + 90);
  const speedNeedleTail = polar(CX, CY, 32, speedAngle + 180);

  const rpmNeedleTip = polar(CX, CY, RADIUS - 30, rpmAngle);
  const rpmNeedleL = polar(CX, CY, 10, rpmAngle - 90);
  const rpmNeedleR = polar(CX, CY, 10, rpmAngle + 90);
  const rpmNeedleTail = polar(CX, CY, 32, rpmAngle + 180);

  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));
  const peakAngle = START_ANGLE + peakProgress * SWEEP;
  const peakIn = polar(CX, CY, RADIUS - 12, peakAngle);
  const peakOut = polar(CX, CY, RADIUS + 8, peakAngle);

  const redlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 12, redlineStartAngle, START_ANGLE + SWEEP),
    [redlineStartAngle],
  );
  const speedLimitZonePath =
    speedLimitKmh > 0 && speedLimitKmh < maxScaleEffectiveKmh
      ? describeArc(
          CX,
          CY,
          RADIUS + 12,
          START_ANGLE + (speedLimitKmh / maxScaleEffectiveKmh) * SWEEP,
          START_ANGLE + SWEEP,
        )
      : '';

  const speedStep = unit === 'mph' ? 20 : maxScaleDisplay > 220 ? 40 : 20;
  const speedTicks = useMemo(() => {
    const items: Array<{ val: number; angle: number; major: boolean; label: string | null }> = [];
    const minor = speedStep / 2;
    for (let v = 0; v <= maxScaleDisplay; v += minor) {
      const major = v % speedStep === 0;
      items.push({
        val: v,
        angle: START_ANGLE + (v / maxScaleDisplay) * SWEEP,
        major,
        label: major && v % 40 === 0 ? String(v) : null,
      });
    }
    return items;
  }, [maxScaleDisplay, speedStep]);

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(780px,100%)] flex-col items-center justify-center select-none">
      {/* Classic Mach 1 deep-dish chrome twin-pod binnacle */}
      <div className="gauge-3d-plane relative flex w-full items-center justify-center gap-1.5 @min-[336px]:gap-2 landscape-lg:gap-3.5 landscape-sm:gap-1.5">
        {/* Left Deep-Dish Chrome Speedometer */}
        <div className="@container relative aspect-square w-[47.5%] max-w-[min(358px,calc(100dvh-194px))] shrink-0 landscape-sm:max-w-[calc(100dvh-158px)]">
          <svg
            viewBox="12 10 476 476"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Mach 1 hız ibresi ${displaySpeed} ${unitLabel(unit)}`}
          >
            <defs>
              <linearGradient id="mach-chrome-outer" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="22%" stopColor="#94a3b8" />
                <stop offset="48%" stopColor="#334155" />
                <stop offset="72%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <radialGradient id="mach-dish-dark" cx="50%" cy="38%" r="60%">
                <stop offset="0%" stopColor="#26201a" />
                <stop offset="56%" stopColor="#100e0c" />
                <stop offset="100%" stopColor="#040404" />
              </radialGradient>
              <radialGradient id="mach-cap" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="52%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#1e293b" />
              </radialGradient>
              <filter id="mach-needle-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <circle cx={CX} cy={CY + 10} r={RADIUS + 36} className="fill-slate-900/20 dark:fill-black/80" />
            {/* Machined chrome outer rim */}
            <circle cx={CX} cy={CY} r={RADIUS + 35} fill="url(#mach-chrome-outer)" />
            {/* Deep recessed dish wall */}
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 23}
              className="fill-slate-100 stroke-slate-500/70 dark:fill-[url(#mach-dish-dark)] dark:stroke-black/95"
              strokeWidth="4"
            />
            {/* Warm subtle vintage ring */}
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 18}
              fill="none"
              className="stroke-amber-700/25 dark:stroke-amber-300/20"
              strokeWidth="2"
            />

            {speedLimitZonePath && (
              <path
                d={speedLimitZonePath}
                fill="none"
                stroke="#ef4444"
                strokeOpacity={isOverLimit ? 0.95 : 0.45}
                strokeWidth="7"
                strokeLinecap="round"
              />
            )}

            {speedTicks.map((tick) => {
              const p1 = polar(CX, CY, tick.major ? RADIUS - 28 : RADIUS - 18, tick.angle);
              const p2 = polar(CX, CY, RADIUS - 4, tick.angle);
              const lp = polar(CX, CY, RADIUS - 54, tick.angle);
              const active = tick.angle <= speedAngle + 0.5;
              return (
                <g key={tick.val}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={active ? '#f97316' : undefined}
                    className={!active ? 'stroke-slate-500 dark:stroke-amber-100/75' : undefined}
                    strokeWidth={tick.major ? 4 : 2}
                    strokeLinecap="round"
                  />
                  {tick.label && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-display text-[23px] font-bold tabular-nums ${
                        active
                          ? 'fill-orange-600 dark:fill-amber-300'
                          : 'fill-slate-700 dark:fill-amber-50/90'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {maxSpeedKmh >= 5 && (
              <line
                x1={peakIn.x.toFixed(1)}
                y1={peakIn.y.toFixed(1)}
                x2={peakOut.x.toFixed(1)}
                y2={peakOut.y.toFixed(1)}
                stroke="#facc15"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )}

            {/* Classic crimson-orange analog needle */}
            <g filter="url(#mach-needle-glow)">
              <polygon
                points={`${speedNeedleTip.x.toFixed(1)},${speedNeedleTip.y.toFixed(1)} ${speedNeedleL.x.toFixed(1)},${speedNeedleL.y.toFixed(1)} ${speedNeedleTail.x.toFixed(1)},${speedNeedleTail.y.toFixed(1)} ${speedNeedleR.x.toFixed(1)},${speedNeedleR.y.toFixed(1)}`}
                fill="#f97316"
              />
            </g>
            <circle cx={CX} cy={CY} r={22} fill="url(#mach-cap)" stroke="#334155" strokeWidth="2.5" />
          </svg>

          <div className="pointer-events-none absolute top-[33%] left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[clamp(0.38rem,2.8cqw,0.58rem)] font-bold tracking-[0.14em] text-amber-700 dark:text-amber-300/90">
            MACH 1
          </div>
          <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[15%] flex flex-col items-center">
            <span
              data-testid="mustang-speed-value"
              className={`rounded-md border px-2 py-0.5 font-mono text-[clamp(0.75rem,8cqw,1.4rem)] font-black leading-none tabular-nums shadow-inner ${
                isOverLimit
                  ? 'border-red-500/70 bg-red-950/85 text-red-300'
                  : 'border-amber-500/35 bg-white/90 text-slate-900 dark:bg-black/80 dark:text-amber-100'
              }`}
            >
              {displaySpeed}
            </span>
            <span className="mt-0.5 font-mono text-[clamp(0.38rem,2.8cqw,0.56rem)] font-semibold tracking-wider text-slate-500 dark:text-amber-200/75">
              {unitLabel(unit)} · {statusText}
            </span>
          </div>
        </div>

        {/* Center Chrome Bridge with Live Gear */}
        <div className="z-10 flex w-9 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-400/70 bg-gradient-to-b from-slate-200 via-slate-100 to-slate-300 py-2 shadow-[0_8px_18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.8)] landscape-lg:w-11 landscape-lg:py-2.5 landscape-sm:w-8 landscape-sm:py-1.5 dark:border-slate-500/60 dark:from-zinc-700 dark:via-zinc-900 dark:to-zinc-800">
          <span className="font-mono text-[8px] font-bold tracking-widest text-slate-600 uppercase dark:text-amber-300/80">
            V
          </span>
          <span
            data-testid="mustang-gear-value"
            className={`mt-0.5 font-mono text-lg font-black leading-none tabular-nums landscape-lg:text-xl landscape-sm:text-base ${
              !engineRunning
                ? 'text-slate-500'
                : inRedline
                  ? 'text-red-500'
                  : 'text-amber-600 dark:text-amber-300'
            }`}
          >
            {gearLabel}
          </span>
        </div>

        {/* Right Deep-Dish Chrome Tachometer */}
        <div className="@container relative aspect-square w-[47.5%] max-w-[min(358px,calc(100dvh-194px))] shrink-0 landscape-sm:max-w-[calc(100dvh-158px)]">
          <svg
            viewBox="12 10 476 476"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Mach 1 devir ibresi ${Math.round(rpm)} devir dakika`}
          >
            <circle cx={CX} cy={CY + 10} r={RADIUS + 36} className="fill-slate-900/20 dark:fill-black/80" />
            <circle cx={CX} cy={CY} r={RADIUS + 35} fill="url(#mach-chrome-outer)" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 23}
              className="fill-slate-100 stroke-slate-500/70 dark:fill-[url(#mach-dish-dark)] dark:stroke-black/95"
              strokeWidth="4"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 18}
              fill="none"
              className="stroke-amber-700/25 dark:stroke-amber-300/20"
              strokeWidth="2"
            />

            <path
              d={redlinePath}
              fill="none"
              stroke="#ef4444"
              strokeOpacity={inRedline ? 1 : 0.78}
              strokeWidth="8"
              strokeLinecap="round"
            />

            {rpmTicks.map((tick) => {
              const angle = START_ANGLE + tick.ratio * SWEEP;
              const p1 = polar(CX, CY, tick.major ? RADIUS - 28 : RADIUS - 18, angle);
              const p2 = polar(CX, CY, RADIUS - 4, angle);
              const lp = polar(CX, CY, RADIUS - 54, angle);
              const active = angle <= rpmAngle + 0.5;
              return (
                <g key={tick.rpm}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={tick.inRedline ? '#ef4444' : active ? '#f97316' : undefined}
                    className={!tick.inRedline && !active ? 'stroke-slate-500 dark:stroke-amber-100/75' : undefined}
                    strokeWidth={tick.major ? 4 : 2}
                    strokeLinecap="round"
                  />
                  {tick.label !== null && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-display text-[23px] font-bold tabular-nums ${
                        tick.inRedline
                          ? 'fill-red-500'
                          : active
                            ? 'fill-orange-600 dark:fill-amber-300'
                            : 'fill-slate-700 dark:fill-amber-50/90'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            <g filter="url(#mach-needle-glow)">
              <polygon
                points={`${rpmNeedleTip.x.toFixed(1)},${rpmNeedleTip.y.toFixed(1)} ${rpmNeedleL.x.toFixed(1)},${rpmNeedleL.y.toFixed(1)} ${rpmNeedleTail.x.toFixed(1)},${rpmNeedleTail.y.toFixed(1)} ${rpmNeedleR.x.toFixed(1)},${rpmNeedleR.y.toFixed(1)}`}
                fill={inRedline ? '#ef4444' : '#f97316'}
              />
            </g>
            <circle cx={CX} cy={CY} r={22} fill="url(#mach-cap)" stroke="#334155" strokeWidth="2.5" />
          </svg>

          <div className="pointer-events-none absolute top-[33%] left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[clamp(0.38rem,2.8cqw,0.58rem)] font-bold tracking-[0.14em] text-amber-700 dark:text-amber-300/90">
            DEVİR ×100
          </div>
          <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center">
            <span className="font-mono text-[clamp(0.44rem,3.6cqw,0.68rem)] font-semibold tracking-wider text-slate-600 dark:text-amber-200/85">
              {!engineRunning ? 'motor kapalı' : isIdle ? 'rölanti · dev/dk' : `dev/dk · ${rpmMultiplier}×`}
            </span>
          </div>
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
