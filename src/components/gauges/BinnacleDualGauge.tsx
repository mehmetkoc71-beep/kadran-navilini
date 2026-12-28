import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface BinnacleDualGaugeProps {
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
const RADIUS = 190;
const START_ANGLE = 132;
const SWEEP = 276;
const SHIFT_LEDS = 12;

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
 * GT Çift Pod 3D: Recessed carbon-weave twin-barrel motorsport binnacle with
 * side-by-side speedometer (left) and tachometer (right) crowned by a curved LED shift bridge.
 */
export const BinnacleDualGauge: React.FC<BinnacleDualGaugeProps> = ({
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
  const speedAccent = isOverLimit ? '#ef4444' : preset.primary;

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
  const innerGuideTrack = useMemo(
    () => describeArc(CX, CY, RADIUS - 34, START_ANGLE, START_ANGLE + SWEEP),
    [],
  );
  const speedArcPath =
    speedProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, speedAngle) : '';
  const speedLimitPath =
    limitStartAngle !== null
      ? describeArc(CX, CY, RADIUS + 18, limitStartAngle, START_ANGLE + SWEEP)
      : '';
  const rpmArcPath =
    rpmProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, rpmAngle) : '';
  const rpmRedlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 18, redlineStartAngle, START_ANGLE + SWEEP),
    [redlineStartAngle],
  );

  // Floating tip indicators for recessed motorsport barrels
  const spdOuter = polar(CX, CY, RADIUS + 9, speedAngle);
  const spdInner = polar(CX, CY, RADIUS - 24, speedAngle);
  const peakIn = polar(CX, CY, RADIUS - 12, peakAngle);
  const peakOut = polar(CX, CY, RADIUS + 12, peakAngle);

  const rpmTip = polar(CX, CY, RADIUS - 12, rpmAngle);
  const rpmLeft = polar(CX, CY, 10, rpmAngle - 90);
  const rpmRight = polar(CX, CY, 10, rpmAngle + 90);
  const rpmTail = polar(CX, CY, 34, rpmAngle + 180);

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

  const activeLeds = engineRunning ? Math.round(rpmProgress * SHIFT_LEDS) : 0;

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(820px,100%)] flex-col items-center justify-center select-none">
      {/* Curved overhead shift-light visor crowning the twin carbon barrels */}
      <div
        aria-hidden="true"
        className="mb-1.5 flex items-center justify-center gap-1 rounded-full border border-slate-300/80 bg-slate-900/95 px-3.5 py-1 shadow-[0_8px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] landscape-sm:mb-1 landscape-sm:px-3 landscape-sm:py-0.5 dark:border-slate-600/45"
      >
        {Array.from({ length: SHIFT_LEDS }).map((_, i) => {
          const lit = i < activeLeds;
          const color = i < 5 ? '#22c55e' : i < 9 ? '#f59e0b' : '#ef4444';
          return (
            <span
              key={i}
              className="h-2 w-2.5 rounded-[3px] transition-opacity duration-100 landscape-sm:h-1.5 landscape-sm:w-2"
              style={{
                backgroundColor: lit ? color : 'rgba(71,85,105,0.45)',
                boxShadow: lit ? `0 0 9px ${color}, inset 0 1px 0 rgba(255,255,255,0.5)` : 'none',
              }}
            />
          );
        })}
      </div>

      {/* Side-by-side 3D carbon binnacle barrels */}
      <div className="gauge-3d-plane relative flex w-full items-center justify-center gap-2 @min-[420px]:gap-3 landscape-lg:gap-4">
        {/* LEFT BARREL: SPEEDOMETER */}
        <div className="@container relative aspect-square w-[48.5%] max-w-[min(372px,calc(100dvh-215px))] shrink-0 landscape-sm:max-w-[calc(100dvh-170px)]">
          <svg
            viewBox="10 10 480 480"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Anlık hız ${displaySpeed} ${unitLabel(unit)}`}
          >
            <defs>
              <pattern id="binnacle-carbon" width="10" height="10" patternUnits="userSpaceOnUse">
                <rect width="10" height="10" fill="#090c12" />
                <path d="M0 5 L5 0 L10 5 L5 10 Z" fill="#131926" fillOpacity="0.85" />
                <path d="M0 0 L5 5 L0 10" fill="none" stroke="#1e293b" strokeWidth="0.6" strokeOpacity="0.45" />
              </pattern>
              <linearGradient id="binnacle-outer-hood" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="22%" stopColor="#1e293b" />
                <stop offset="68%" stopColor="#090d16" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id="binnacle-inner-lip" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#020617" />
                <stop offset="65%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.6" />
              </linearGradient>
              <radialGradient id="binnacle-depth-dark" cx="50%" cy="38%" r="64%">
                <stop offset="0%" stopColor="#111827" stopOpacity="0.35" />
                <stop offset="72%" stopColor="#05070c" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.98" />
              </radialGradient>
              <radialGradient id="binnacle-depth-light" cx="50%" cy="36%" r="66%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="72%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </radialGradient>
              <radialGradient id="binnacle-glass" cx="50%" cy="16%" r="54%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <filter id="binnacle-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Recessed deep 3D barrel shroud */}
            <circle cx={CX} cy={CY + 9} r={RADIUS + 42} className="fill-slate-900/25 dark:fill-black/85" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 42}
              className="fill-slate-300 stroke-slate-400/80 dark:fill-[url(#binnacle-outer-hood)] dark:stroke-slate-400/40"
              strokeWidth="2.5"
            />
            <circle cx={CX} cy={CY} r={RADIUS + 32} fill="url(#binnacle-inner-lip)" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="fill-[url(#binnacle-depth-light)] dark:fill-[url(#binnacle-carbon)]"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="hidden dark:block"
              fill="url(#binnacle-depth-dark)"
            />

            {/* Speed limit outer arc */}
            {speedLimitPath && (
              <path
                d={speedLimitPath}
                fill="none"
                stroke="#ef4444"
                strokeOpacity={isOverLimit ? 1 : 0.45}
                strokeWidth="6"
                strokeLinecap="round"
                filter={isOverLimit ? 'url(#binnacle-glow)' : undefined}
              />
            )}

            {/* Inner precision track ring */}
            <path
              d={innerGuideTrack}
              fill="none"
              className="stroke-slate-400/35 dark:stroke-slate-600/35"
              strokeWidth="2"
              strokeDasharray="3 6"
            />

            {/* Main optical speed channel */}
            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-300/90 dark:stroke-slate-800/90"
              strokeWidth="22"
              strokeLinecap="round"
            />
            {speedArcPath && (
              <g>
                <path
                  d={speedArcPath}
                  fill="none"
                  stroke={speedAccent}
                  strokeWidth="22"
                  strokeLinecap="round"
                  filter="url(#binnacle-glow)"
                />
                <path
                  d={speedArcPath}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.35"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </g>
            )}

            {speedTicks.map((tick) => {
              const p1 = polar(CX, CY, tick.major ? RADIUS - 38 : RADIUS - 29, tick.angle);
              const p2 = polar(CX, CY, RADIUS - 19, tick.angle);
              const lp = polar(CX, CY, RADIUS - 64, tick.angle);
              const isActive = tick.angle <= speedAngle + 0.5;
              const isLim = limitStartAngle !== null && tick.angle >= limitStartAngle - 0.5;
              return (
                <g key={tick.val}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke={isLim && isOverLimit ? '#ef4444' : isActive ? speedAccent : undefined}
                    className={
                      !isActive && !(isLim && isOverLimit)
                        ? 'stroke-slate-500/80 dark:stroke-slate-400/75'
                        : undefined
                    }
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
                            ? 'fill-slate-900 dark:fill-white'
                            : 'fill-slate-600 dark:fill-slate-300/85'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Peak speed amber pin */}
            {maxSpeedKmh >= 5 && (
              <line
                x1={peakIn.x.toFixed(1)}
                y1={peakIn.y.toFixed(1)}
                x2={peakOut.x.toFixed(1)}
                y2={peakOut.y.toFixed(1)}
                stroke="#f59e0b"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )}

            {/* Floating laser pointer bar at live speed */}
            <line
              x1={spdInner.x.toFixed(1)}
              y1={spdInner.y.toFixed(1)}
              x2={spdOuter.x.toFixed(1)}
              y2={spdOuter.y.toFixed(1)}
              stroke="#ffffff"
              strokeWidth="4.5"
              strokeLinecap="round"
              filter="url(#binnacle-glow)"
            />

            <ellipse
              cx={CX}
              cy={CY - 76}
              rx={RADIUS - 26}
              ry={92}
              className="hidden dark:block"
              fill="url(#binnacle-glass)"
            />
          </svg>

          <div className="gauge-3d-readout pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-[2%]">
            <span className="font-mono text-[clamp(0.42rem,3.6cqw,0.68rem)] font-bold tracking-widest text-slate-500 dark:text-slate-300/85">
              {isOverLimit ? 'LİMİT AŞILDI' : statusText}
            </span>
            <div
              data-testid="binnacle-speed-value"
              className={`mt-0.5 font-display text-[clamp(1.9rem,26cqw,5.4rem)] font-bold leading-none tracking-[-0.04em] tabular-nums ${
                isOverLimit ? 'speed-limit-over-3d text-red-500' : 'text-slate-900 dark:text-white'
              }`}
              style={
                !isOverLimit
                  ? { textShadow: `0 0 18px ${preset.soft}, 0 3px 10px rgba(0,0,0,0.28)` }
                  : undefined
              }
            >
              {displaySpeed}
            </div>
            <span
              className="mt-0.5 font-mono text-[clamp(0.48rem,4.4cqw,0.82rem)] font-semibold"
              style={{ color: speedAccent }}
            >
              {unitLabel(unit)}
            </span>
          </div>
        </div>

        {/* RIGHT BARREL: TACHOMETER */}
        <div className="@container relative aspect-square w-[48.5%] max-w-[min(372px,calc(100dvh-215px))] shrink-0 landscape-sm:max-w-[calc(100dvh-170px)]">
          <svg
            viewBox="10 10 480 480"
            className="cockpit-svg h-full w-full overflow-visible"
            role="img"
            aria-label={`Devir göstergesi ${Math.round(rpm)} devir dakika`}
          >
            <defs>
              <pattern id="binnacle-r-carbon" width="10" height="10" patternUnits="userSpaceOnUse">
                <rect width="10" height="10" fill="#090c12" />
                <path d="M0 5 L5 0 L10 5 L5 10 Z" fill="#131926" fillOpacity="0.85" />
                <path d="M0 0 L5 5 L0 10" fill="none" stroke="#1e293b" strokeWidth="0.6" strokeOpacity="0.45" />
              </pattern>
              <linearGradient id="binnacle-r-outer-hood" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="22%" stopColor="#1e293b" />
                <stop offset="68%" stopColor="#090d16" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id="binnacle-r-inner-lip" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#020617" />
                <stop offset="65%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.6" />
              </linearGradient>
              <radialGradient id="binnacle-r-depth-dark" cx="50%" cy="38%" r="64%">
                <stop offset="0%" stopColor="#111827" stopOpacity="0.35" />
                <stop offset="72%" stopColor="#05070c" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.98" />
              </radialGradient>
              <radialGradient id="binnacle-r-depth-light" cx="50%" cy="36%" r="66%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="72%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </radialGradient>
              <radialGradient id="binnacle-r-glass" cx="50%" cy="16%" r="54%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="binnacle-rpm-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={preset.primary} />
                <stop offset="68%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
              <radialGradient id="binnacle-hub" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="50%" stopColor="#475569" />
                <stop offset="100%" stopColor="#0f172a" />
              </radialGradient>
              <filter id="binnacle-r-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <circle cx={CX} cy={CY + 9} r={RADIUS + 42} className="fill-slate-900/25 dark:fill-black/85" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 42}
              className="fill-slate-300 stroke-slate-400/80 dark:fill-[url(#binnacle-r-outer-hood)] dark:stroke-slate-400/40"
              strokeWidth="2.5"
            />
            <circle cx={CX} cy={CY} r={RADIUS + 32} fill="url(#binnacle-r-inner-lip)" />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="fill-[url(#binnacle-r-depth-light)] dark:fill-[url(#binnacle-r-carbon)]"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              className="hidden dark:block"
              fill="url(#binnacle-r-depth-dark)"
            />

            {/* Redline outer band */}
            <path
              d={rpmRedlinePath}
              fill="none"
              stroke="#ef4444"
              strokeOpacity={inRedline ? 1 : 0.75}
              strokeWidth="7.5"
              strokeLinecap="round"
              filter={inRedline ? 'url(#binnacle-r-glow)' : undefined}
            />

            <path
              d={innerGuideTrack}
              fill="none"
              className="stroke-slate-400/35 dark:stroke-slate-600/35"
              strokeWidth="2"
              strokeDasharray="3 6"
            />

            <path
              d={trackPath}
              fill="none"
              className="stroke-slate-300/90 dark:stroke-slate-800/90"
              strokeWidth="22"
              strokeLinecap="round"
            />
            {rpmArcPath && (
              <path
                d={rpmArcPath}
                fill="none"
                stroke={inRedline ? '#ef4444' : 'url(#binnacle-rpm-grad)'}
                strokeWidth="22"
                strokeLinecap="round"
                filter="url(#binnacle-r-glow)"
              />
            )}

            {rpmTicks.map((tick) => {
              const angle = START_ANGLE + tick.ratio * SWEEP;
              const p1 = polar(CX, CY, tick.major ? RADIUS - 38 : RADIUS - 29, angle);
              const p2 = polar(CX, CY, RADIUS - 19, angle);
              const lp = polar(CX, CY, RADIUS - 64, angle);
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
                    strokeWidth={tick.major ? 3.5 : 2}
                    strokeLinecap="round"
                  />
                  {tick.label !== null && (
                    <text
                      x={lp.x.toFixed(1)}
                      y={lp.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={`font-mono text-[22px] font-bold tabular-nums ${
                        tick.inRedline
                          ? 'fill-red-500'
                          : isActive
                            ? 'fill-amber-600 dark:fill-amber-300'
                            : 'fill-slate-600 dark:fill-slate-300/85'
                      }`}
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Glowing motorsport tach needle */}
            <g filter="url(#binnacle-r-glow)">
              <polygon
                points={`${rpmTip.x.toFixed(1)},${rpmTip.y.toFixed(1)} ${rpmLeft.x.toFixed(1)},${rpmLeft.y.toFixed(1)} ${rpmTail.x.toFixed(1)},${rpmTail.y.toFixed(1)} ${rpmRight.x.toFixed(1)},${rpmRight.y.toFixed(1)}`}
                fill={inRedline ? '#ef4444' : '#f59e0b'}
                fillOpacity="0.96"
              />
            </g>
            <circle
              cx={CX}
              cy={CY}
              r={18}
              fill="url(#binnacle-hub)"
              stroke={inRedline ? '#ef4444' : '#f59e0b'}
              strokeWidth="2.5"
            />

            <ellipse
              cx={CX}
              cy={CY - 76}
              rx={RADIUS - 26}
              ry={92}
              className="hidden dark:block"
              fill="url(#binnacle-r-glass)"
            />
          </svg>

          <div className="pointer-events-none absolute top-[34%] left-1/2 -translate-x-1/2 font-mono text-[clamp(0.4rem,3.3cqw,0.64rem)] font-bold tracking-widest whitespace-nowrap text-slate-500 dark:text-slate-300/85">
            DEVİR ×100
          </div>
          <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center">
            <span className="font-mono text-[clamp(0.45rem,4cqw,0.74rem)] font-semibold tracking-wider text-slate-600 dark:text-slate-300">
              {!engineRunning ? 'kapalı' : isIdle ? 'rölanti' : `V${gearLabel} · ${rpmMultiplier}×`}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom center control strip: gear badge + speed limit sign + road label */}
      <div className="mt-1.5 flex items-center justify-center gap-3 pb-3 landscape-sm:mt-1 landscape-sm:pb-2">
        <div
          className="flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/85 px-2.5 py-1 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/90"
          aria-label={`Aktif vites ${gearLabel}`}
        >
          <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
            VİTES
          </span>
          <span
            data-testid="binnacle-gear-value"
            className={`font-display text-base font-bold leading-none tabular-nums ${
              inRedline ? 'text-red-500' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {gearLabel}
          </span>
        </div>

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
