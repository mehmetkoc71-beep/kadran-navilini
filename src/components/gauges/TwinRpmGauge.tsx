import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { evaluateGearShift } from '../../utils/engineSound';
import {
  buildRpmTicks,
  calculateRpmFromSpeedAndGear,
  computeIdleRpmJitter,
  computeShiftDisplayRpm,
  getGearRpmMultiplier,
  getRpmScale,
  isRpmInRedline,
  SHIFT_RPM_TOTAL_MS,
} from '../../utils/rpm';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface TwinRpmGaugeProps {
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
const CY = 250;
const RADIUS = 192;
const START_ANGLE = 135;
const SWEEP = 270;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const delta = Math.max(0, endDeg - startDeg);
  const largeArcFlag = delta > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const TwinRpmGauge: React.FC<TwinRpmGaugeProps> = ({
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
  const speedActiveColor = isOverLimit ? '#ef4444' : preset.primary;

  // Tachometer rests at 850 RPM idle at 0 km/h, starts at 20x GPS in 1st gear and steps down per upshift
  const isIdle = engineRunning && speedKmh <= 0.5;
  const [idleJitterRpm, setIdleJitterRpm] = useState(0);
  const [gear, setGear] = useState<number>(() => evaluateGearShift(speedKmh, 1).nextGear);
  const lastGearRef = useRef<number>(gear);
  const [shiftStartMs, setShiftStartMs] = useState<number | null>(null);
  const [shiftElapsedMs, setShiftElapsedMs] = useState<number>(SHIFT_RPM_TOTAL_MS);

  // Drop the tachometer needle gradually to idle (850 RPM) and climb back up on every 30 km/h upshift
  useEffect(() => {
    if (!engineRunning) {
      const resetGear = evaluateGearShift(speedKmh, 1).nextGear;
      lastGearRef.current = resetGear;
      setGear(resetGear);
      setShiftStartMs(null);
      setShiftElapsedMs(SHIFT_RPM_TOTAL_MS);
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shift = evaluateGearShift(speedKmh, lastGearRef.current);
    if (shift.nextGear !== lastGearRef.current) {
      lastGearRef.current = shift.nextGear;
      setGear(shift.nextGear);
      if (shift.didUpshift && !reducedMotion) {
        setShiftStartMs(performance.now());
        setShiftElapsedMs(0);
      }
    }
  }, [engineRunning, speedKmh]);

  useEffect(() => {
    if (shiftStartMs === null || !engineRunning) return;
    let rafId = 0;
    const step = (nowMs: number) => {
      const elapsed = nowMs - shiftStartMs;
      if (elapsed >= SHIFT_RPM_TOTAL_MS) {
        setShiftElapsedMs(SHIFT_RPM_TOTAL_MS);
        setShiftStartMs(null);
        return;
      }
      setShiftElapsedMs(elapsed);
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [engineRunning, shiftStartMs]);

  useEffect(() => {
    if (!isIdle) {
      setIdleJitterRpm(0);
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setIdleJitterRpm(0);
      return;
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      setIdleJitterRpm(computeIdleRpmJitter(nowMs / 1000));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isIdle]);

  const rpmMultiplier = getGearRpmMultiplier(gear);
  const baseRpm = calculateRpmFromSpeedAndGear(smoothSpeedKmh, gear);
  const shiftedRpm =
    engineRunning && !isIdle && shiftStartMs !== null
      ? computeShiftDisplayRpm(baseRpm, shiftElapsedMs)
      : baseRpm;
  const targetRpm = engineRunning ? Math.max(0, shiftedRpm + (isIdle ? idleJitterRpm : 0)) : 0;
  const rawSmoothRpm = useAnimatedNumber(targetRpm, engineRunning ? 0.28 : 0.14);
  const rpm = rawSmoothRpm < 4 && !engineRunning ? 0 : Math.max(0, rawSmoothRpm);
  const rpmScale = useMemo(() => getRpmScale(maxScaleKmh), [maxScaleKmh]);
  const rpmTicks = useMemo(() => buildRpmTicks(maxScaleKmh), [maxScaleKmh]);
  const inRedline = isRpmInRedline(rpm, maxScaleKmh);
  const rpmProgress = Math.max(0, Math.min(1, rpm / rpmScale.maxRpm));
  const rpmActiveEndAngle = START_ANGLE + rpmProgress * SWEEP;
  const rpmRedlineStartAngle =
    START_ANGLE + (rpmScale.redlineStartRpm / rpmScale.maxRpm) * SWEEP;
  const rpmNeedleColor = inRedline ? '#ef4444' : '#f59e0b';

  const speedProgress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const speedActiveEndAngle = START_ANGLE + speedProgress * SWEEP;
  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));
  const peakAngle = START_ANGLE + peakProgress * SWEEP;
  const limitProgress =
    speedLimitKmh > 0 ? Math.max(0, Math.min(1, speedLimitKmh / maxScaleEffectiveKmh)) : null;
  const limitStartAngle = limitProgress !== null ? START_ANGLE + limitProgress * SWEEP : null;

  const trackPath = useMemo(() => describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP), []);
  const speedActivePath =
    speedProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, speedActiveEndAngle) : '';
  const speedLimitZonePath =
    limitStartAngle !== null && limitStartAngle < START_ANGLE + SWEEP
      ? describeArc(CX, CY, RADIUS + 21, limitStartAngle, START_ANGLE + SWEEP)
      : '';
  const rpmActivePath =
    rpmProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, rpmActiveEndAngle) : '';
  const rpmRedlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 21, rpmRedlineStartAngle, START_ANGLE + SWEEP),
    [rpmRedlineStartAngle],
  );

  const speedTip = polarToCartesian(CX, CY, RADIUS, speedActiveEndAngle);
  const peakOuter = polarToCartesian(CX, CY, RADIUS + 13, peakAngle);
  const peakInner = polarToCartesian(CX, CY, RADIUS - 13, peakAngle);

  const rpmNeedleTip = polarToCartesian(CX, CY, RADIUS - 32, rpmActiveEndAngle);
  const rpmNeedleLeft = polarToCartesian(CX, CY, 11, rpmActiveEndAngle - 90);
  const rpmNeedleRight = polarToCartesian(CX, CY, 11, rpmActiveEndAngle + 90);
  const rpmNeedleTail = polarToCartesian(CX, CY, 34, rpmActiveEndAngle + 180);

  const speedStep = unit === 'mph' ? 20 : maxScaleDisplay > 220 ? 40 : 20;
  const speedTicks = useMemo(() => {
    const items: Array<{ val: number; angle: number; major: boolean; label: string | null }> = [];
    const minor = speedStep / 2;
    for (let v = 0; v <= maxScaleDisplay; v += minor) {
      const major = v % speedStep === 0;
      const showLabel = major && (maxScaleDisplay <= 220 ? v % 40 === 0 : v % 40 === 0);
      items.push({
        val: v,
        angle: START_ANGLE + (v / maxScaleDisplay) * SWEEP,
        major,
        label: showLabel ? String(v) : null,
      });
    }
    return items;
  }, [maxScaleDisplay, speedStep]);

  const rpmBarTicks = [0, 0.2, 0.4, 0.6, 0.8, 1];

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(780px,100%)] flex-col items-center justify-center select-none">
      {/* Side-by-side 3D twin dials (default on 800x480, 1280x720, and portrait phones >=336px) */}
      <div className="gauge-3d-plane hidden w-full items-center justify-center gap-2 @min-[336px]:flex landscape-lg:gap-4 landscape-sm:gap-1.5">
        {/* Left Dial: Speedometer */}
        <div className="@container relative aspect-square w-[48.5%] max-w-[min(370px,calc(100dvh-190px))] shrink-0 landscape-sm:max-w-[calc(100dvh-158px)]">
          <svg
            viewBox="16 14 468 468"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Anlık hız ${displaySpeed} ${unitLabel(unit)}`}
          >
            <defs>
              <linearGradient id="twin-bezel-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#64748b" stopOpacity="0.92" />
                <stop offset="35%" stopColor="#1e293b" stopOpacity="0.95" />
                <stop offset="72%" stopColor="#090d16" stopOpacity="0.98" />
                <stop offset="100%" stopColor="#334155" stopOpacity="0.86" />
              </linearGradient>
              <radialGradient id="twin-face-grad" cx="50%" cy="35%" r="62%">
                <stop offset="0%" stopColor="#172133" stopOpacity="0.92" />
                <stop offset="56%" stopColor="#0a0f1c" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#020308" stopOpacity="1" />
              </radialGradient>
              <radialGradient id="twin-sheen" cx="50%" cy="15%" r="58%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <filter id="twin-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <circle cx={CX} cy={CY + 8} r={RADIUS + 34} className="fill-slate-900/20 dark:fill-black/75" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 34}
              className="fill-slate-200 stroke-slate-400/70 dark:fill-[url(#twin-bezel-grad)] dark:stroke-slate-400/45"
              strokeWidth="2.5"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#twin-face-grad)] dark:stroke-black/90"
              strokeWidth="3"
            />
            <ellipse cx={CX} cy={CY - 70} rx={RADIUS - 26} ry={96} className="hidden dark:block" fill="url(#twin-sheen)" />

            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-400/35 dark:stroke-black/85"
              strokeWidth="28"
              strokeLinecap="round"
            />
            {speedLimitZonePath && (
              <path
                d={speedLimitZonePath}
                fill="none"
                stroke="#ef4444"
                strokeOpacity={isOverLimit ? 0.95 : 0.45}
                strokeWidth="6"
                strokeLinecap="round"
                filter={isOverLimit ? 'url(#twin-glow)' : undefined}
              />
            )}
            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-300/90 dark:stroke-slate-800/95"
              strokeWidth="21"
              strokeLinecap="round"
            />
            {speedActivePath && (
              <g>
                <path
                  d={speedActivePath}
                  fill="none"
                  stroke={speedActiveColor}
                  strokeWidth="21"
                  strokeLinecap="round"
                  filter="url(#twin-glow)"
                />
                <path
                  d={speedActivePath}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.32"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </g>
            )}

            {speedTicks.map((tick) => {
              const p1 = polarToCartesian(CX, CY, tick.major ? RADIUS - 42 : RADIUS - 33, tick.angle);
              const p2 = polarToCartesian(CX, CY, RADIUS - 24, tick.angle);
              const lp = polarToCartesian(CX, CY, RADIUS - 66, tick.angle);
              const isActive = tick.angle <= speedActiveEndAngle + 0.5;
              const isLim = limitStartAngle !== null && tick.angle >= limitStartAngle - 0.5;
              return (
                <g key={tick.val}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={isLim && isOverLimit ? '#ef4444' : isActive ? speedActiveColor : undefined}
                    className={!isActive && !(isLim && isOverLimit) ? 'stroke-slate-400 dark:stroke-slate-500' : undefined}
                    strokeWidth={tick.major ? 3.5 : 2}
                    strokeLinecap="round"
                  />
                  {tick.label && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-mono text-[22px] font-bold tabular-nums ${
                        isLim && isOverLimit
                          ? 'fill-red-500'
                          : isActive
                            ? 'fill-[#0b8f00] dark:fill-[#46ff24]'
                            : 'fill-[#0f7a00]/80 dark:fill-[#39ff14]/78'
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
                x1={peakInner.x.toFixed(1)}
                y1={peakInner.y.toFixed(1)}
                x2={peakOuter.x.toFixed(1)}
                y2={peakOuter.y.toFixed(1)}
                stroke="#f59e0b"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )}

            <circle
              cx={speedTip.x.toFixed(1)}
              cy={speedTip.y.toFixed(1)}
              r={speedProgress > 0.01 ? 10.5 : 0}
              fill="#f8fafc"
              stroke={speedActiveColor}
              strokeWidth="4.5"
              filter={speedProgress > 0.01 ? 'url(#twin-glow)' : undefined}
            />
          </svg>

          <div className="gauge-3d-readout pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-[4%]">
            <span className="font-mono text-[clamp(0.45rem,4cqw,0.72rem)] font-bold tracking-widest text-slate-500 dark:text-slate-300/85">
              {isOverLimit ? 'LİMİT AŞILDI' : 'HIZ'}
            </span>
            <div
              data-testid="twin-speed-value"
              className={`mt-0.5 font-display text-[clamp(2rem,27cqw,5.8rem)] font-bold leading-none tracking-[-0.04em] tabular-nums ${
                isOverLimit ? 'speed-limit-over-3d text-red-500' : 'speed-neon-green-3d'
              }`}
            >
              {displaySpeed}
            </div>
            <span
              className={`mt-0.5 font-mono text-[clamp(0.5rem,4.6cqw,0.85rem)] font-semibold ${
                isOverLimit ? 'text-red-500' : 'speed-neon-green-subtle'
              }`}
            >
              {unitLabel(unit)}
            </span>
          </div>
          <div className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 font-mono text-[clamp(0.4rem,3.1cqw,0.62rem)] font-semibold tracking-wider whitespace-nowrap text-slate-500 dark:text-slate-400">
            {statusText}
          </div>
        </div>

        {/* Right Dial: 10x GPS Tachometer (RPM) */}
        <div className="@container relative aspect-square w-[48.5%] max-w-[min(370px,calc(100dvh-190px))] shrink-0 landscape-sm:max-w-[calc(100dvh-158px)]">
          <svg
            viewBox="16 14 468 468"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Devir göstergesi ${rpm} devir dakika`}
          >
            <defs>
              <linearGradient id="rpm-arc-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={preset.primary} />
                <stop offset="70%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
              <radialGradient id="rpm-hub-grad" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#e2e8f0" />
                <stop offset="55%" stopColor="#475569" />
                <stop offset="100%" stopColor="#0f172a" />
              </radialGradient>
            </defs>

            <circle cx={CX} cy={CY + 8} r={RADIUS + 34} className="fill-slate-900/20 dark:fill-black/75" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 34}
              className="fill-slate-200 stroke-slate-400/70 dark:fill-[url(#twin-bezel-grad)] dark:stroke-slate-400/45"
              strokeWidth="2.5"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#twin-face-grad)] dark:stroke-black/90"
              strokeWidth="3"
            />
            <ellipse cx={CX} cy={CY - 70} rx={RADIUS - 26} ry={96} className="hidden dark:block" fill="url(#twin-sheen)" />

            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-400/35 dark:stroke-black/85"
              strokeWidth="28"
              strokeLinecap="round"
            />
            {/* Redline zone band */}
            <path
              d={rpmRedlinePath}
              fill="none"
              stroke="#ef4444"
              strokeOpacity={inRedline ? 1 : 0.72}
              strokeWidth="7.5"
              strokeLinecap="round"
              filter={inRedline ? 'url(#twin-glow)' : undefined}
            />
            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-300/90 dark:stroke-slate-800/95"
              strokeWidth="21"
              strokeLinecap="round"
            />
            {rpmActivePath && (
              <path
                d={rpmActivePath}
                fill="none"
                stroke={inRedline ? '#ef4444' : 'url(#rpm-arc-grad)'}
                strokeWidth="21"
                strokeLinecap="round"
                filter="url(#twin-glow)"
              />
            )}

            {rpmTicks.map((tick) => {
              const angle = START_ANGLE + tick.ratio * SWEEP;
              const p1 = polarToCartesian(CX, CY, tick.major ? RADIUS - 42 : RADIUS - 33, angle);
              const p2 = polarToCartesian(CX, CY, RADIUS - 24, angle);
              const lp = polarToCartesian(CX, CY, RADIUS - 66, angle);
              const isActive = angle <= rpmActiveEndAngle + 0.5;
              const showText = tick.label !== null;

              return (
                <g key={tick.rpm}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={
                      tick.inRedline
                        ? '#ef4444'
                        : isActive
                          ? '#f59e0b'
                          : undefined
                    }
                    className={!tick.inRedline && !isActive ? 'stroke-slate-400 dark:stroke-slate-500' : undefined}
                    strokeWidth={tick.major ? 3.5 : 2}
                    strokeLinecap="round"
                  />
                  {showText && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-mono text-[22px] font-bold tabular-nums ${
                        tick.inRedline
                          ? 'fill-red-500'
                          : isActive
                            ? 'fill-amber-500 dark:fill-amber-300'
                            : 'fill-slate-600 dark:fill-slate-300'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* 3D Tachometer needle */}
            <g filter="url(#twin-glow)">
              <polygon
                points={`${rpmNeedleTip.x.toFixed(1)},${rpmNeedleTip.y.toFixed(1)} ${rpmNeedleLeft.x.toFixed(1)},${rpmNeedleLeft.y.toFixed(1)} ${rpmNeedleTail.x.toFixed(1)},${rpmNeedleTail.y.toFixed(1)} ${rpmNeedleRight.x.toFixed(1)},${rpmNeedleRight.y.toFixed(1)}`}
                fill={rpmNeedleColor}
                fillOpacity="0.95"
              />
            </g>
            <circle cx={CX} cy={CY} r={19} fill="url(#rpm-hub-grad)" stroke={rpmNeedleColor} strokeWidth="2.5" />
          </svg>

          {/* Subtle mode label positioned cleanly in lower dial aperture */}
          <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center">
            <span className="font-mono text-[clamp(0.45rem,3.8cqw,0.72rem)] font-semibold tracking-wider text-slate-600 dark:text-slate-300">
              {!engineRunning ? 'motor kapalı' : displaySpeed === 0 ? 'rölanti · dev/dk' : `dev/dk · ${rpmMultiplier}×`}
            </span>
          </div>
          <div className="pointer-events-none absolute top-[33%] left-1/2 -translate-x-1/2 font-mono text-[clamp(0.42rem,3.5cqw,0.68rem)] font-bold tracking-widest whitespace-nowrap text-slate-500 dark:text-slate-300/85">
            DEVİR ×100
          </div>
        </div>
      </div>

      {/* Ultra-compact fallback for narrow 640x480 landscape center column (<336px) */}
      <div className="flex w-full flex-col items-center gap-2 @min-[336px]:hidden">
        <div className="gauge-3d-plane @container relative aspect-square w-full max-w-[202px]">
          <svg
            viewBox="16 14 468 468"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Anlık hız ${displaySpeed} ${unitLabel(unit)}`}
          >
            <circle cx={CX} cy={CY} r={RADIUS + 34} className="fill-slate-200 stroke-slate-400/70 dark:fill-[url(#twin-bezel-grad)] dark:stroke-slate-400/45" strokeWidth="2.5" />
            <circle cx={CX} cy={CY} r={RADIUS + 26} className="fill-white/95 stroke-slate-300 dark:fill-[url(#twin-face-grad)] dark:stroke-black/90" strokeWidth="3" />
            <path d={trackPath} fill="none" className="stroke-slate-300/90 dark:stroke-slate-800/95" strokeWidth="24" strokeLinecap="round" />
            {speedActivePath && (
              <path d={speedActivePath} fill="none" stroke={speedActiveColor} strokeWidth="24" strokeLinecap="round" />
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-[9px] font-semibold tracking-wider text-slate-500 dark:text-slate-300">
              {isOverLimit ? 'LİMİT AŞILDI' : statusText}
            </span>
            <div
              className={`font-display text-[3.2rem] font-bold leading-none tabular-nums ${
                isOverLimit ? 'speed-limit-over-3d text-red-500' : 'speed-neon-green-3d'
              }`}
            >
              {displaySpeed}
            </div>
            <span className={`font-mono text-[11px] font-semibold ${isOverLimit ? 'text-red-500' : 'speed-neon-green-subtle'}`}>
              {unitLabel(unit)}
            </span>
          </div>
        </div>

        {/* Compact 3D linear tachometer bar (20x GPS + idle rölanti) */}
        <div className="wing-3d-well w-full rounded-xl px-2.5 py-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
              {!engineRunning ? 'DEVİR · KAPALI' : displaySpeed === 0 ? 'DEVİR · RÖLANTİ' : 'DEVİR · 20× GPS'}
            </span>
          </div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-300/80 dark:bg-slate-800">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.round(rpmProgress * 100)}%`,
                background: inRedline
                  ? '#ef4444'
                  : `linear-gradient(90deg, ${preset.primary} 0%, #f59e0b 80%, #ef4444 100%)`,
              }}
            />
          </div>
          <div className="mt-0.5 flex justify-between font-mono text-[8px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
            {rpmBarTicks.map((ratio) => (
              <span key={ratio} className={ratio >= 0.8 ? 'text-red-500' : undefined}>
                {Math.round((rpmScale.maxRpm * ratio) / 100) * 100}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Shared Speed Limit Sign & active road label */}
      <div className="mt-1.5 flex items-center justify-center gap-3 pb-3 @min-[336px]:mt-0.5 landscape-lg:mt-1 landscape-sm:-mt-1 landscape-sm:pb-2.5">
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
