import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import {
  ACCENT_PRESETS,
  AccentId,
  convertSpeed,
  SpeedUnit,
  ThemeMode,
  unitLabel,
} from '../../types';
import { LiveNavMap } from '../LiveNavMap';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface NavCockpitGaugeProps {
  speedKmh: number;
  maxScaleKmh: number;
  speedLimitKmh: number;
  unit: SpeedUnit;
  accent: AccentId;
  theme: ThemeMode;
  maxSpeedKmh: number;
  onCycleLimit: () => void;
  statusText: string;
  isAutoLimit?: boolean;
  roadLabel?: string | null;
  engineRunning?: boolean;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  isLiveGps: boolean;
  isDemo: boolean;
}

const CX = 250;
const CY = 250;
const RADIUS = 192;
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

/**
 * Navigasyon 3D: Clean distraction-free cockpit (no TripPanel, no CompassCard)
 * featuring a large center 3D speedometer flanked by equal-sized smaller
 * instruments: circular 3D tachometer (left, no numeric RPM readout) and
 * square live navigation map (right).
 */
export const NavCockpitGauge: React.FC<NavCockpitGaugeProps> = ({
  speedKmh,
  maxScaleKmh,
  speedLimitKmh,
  unit,
  accent,
  theme,
  maxSpeedKmh,
  onCycleLimit,
  statusText,
  isAutoLimit = false,
  roadLabel = null,
  engineRunning = true,
  latitude,
  longitude,
  heading,
  isLiveGps,
  isDemo,
}) => {
  const preset = ACCENT_PRESETS[accent];
  const smoothSpeedKmh = useAnimatedNumber(speedKmh, 0.16);
  const displaySpeed = Math.round(convertSpeed(smoothSpeedKmh, unit));
  const maxScaleDisplay = unit === 'mph' ? Math.round((maxScaleKmh * 0.62) / 20) * 20 : maxScaleKmh;
  const maxScaleEffectiveKmh = unit === 'mph' ? maxScaleDisplay / 0.621371 : maxScaleDisplay;
  const isOverLimit = speedLimitKmh > 0 && speedKmh > speedLimitKmh;

  const { rpmProgress, rpmMultiplier, rpmScale, rpmTicks, inRedline, isIdle, gearLabel } =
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

  const activeColor = isOverLimit ? '#ef4444' : preset.primary;

  const trackPath = useMemo(() => describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP), []);
  const speedArcPath =
    speedProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, speedAngle) : '';
  const speedLimitPath =
    limitStartAngle !== null
      ? describeArc(CX, CY, RADIUS + 14, limitStartAngle, START_ANGLE + SWEEP)
      : '';
  const rpmArcPath =
    rpmProgress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, rpmAngle) : '';
  const rpmRedlinePath = useMemo(
    () => describeArc(CX, CY, RADIUS + 14, redlineStartAngle, START_ANGLE + SWEEP),
    [redlineStartAngle],
  );

  const speedTicks = useMemo(() => {
    const majorStep = maxScaleDisplay <= 180 ? 20 : maxScaleDisplay <= 220 ? 20 : 40;
    const minorStep = majorStep / 2;
    const items: Array<{ val: number; angle: number; major: boolean }> = [];
    for (let v = 0; v <= maxScaleDisplay; v += minorStep) {
      items.push({
        val: v,
        angle: START_ANGLE + (v / maxScaleDisplay) * SWEEP,
        major: v % majorStep === 0,
      });
    }
    return items;
  }, [maxScaleDisplay]);

  const speedNeedleTip = polar(CX, CY, RADIUS - 34, speedAngle);
  const speedNeedleTail = polar(CX, CY, -28, speedAngle);
  const speedNeedleL = polar(CX, CY, 5.5, speedAngle - 90);
  const speedNeedleR = polar(CX, CY, 5.5, speedAngle + 90);

  const rpmNeedleTip = polar(CX, CY, RADIUS - 32, rpmAngle);
  const rpmNeedleTail = polar(CX, CY, -30, rpmAngle);
  const rpmNeedleL = polar(CX, CY, 8, rpmAngle - 90);
  const rpmNeedleR = polar(CX, CY, 8, rpmAngle + 90);

  return (
    <div
      data-testid="navcockpit-gauge"
      className="mx-auto flex w-full max-w-[1240px] flex-col items-center justify-center px-1 select-none"
    >
      {/* 3-piece responsive cockpit: Left tach == Right square map, larger Center speedometer */}
      <div className="grid w-full grid-cols-2 items-center justify-items-center gap-3 min-[760px]:grid-cols-[minmax(160px,1fr)_minmax(270px,1.72fr)_minmax(160px,1fr)] min-[760px]:gap-4 landscape-lg:gap-6 landscape-sm:gap-2.5">
        {/* LEFT: Smaller 3D Tachometer (NO numeric RPM readout under hub) */}
        <div
          data-testid="navcockpit-tach"
          className="order-2 flex w-full max-w-[270px] flex-col items-center justify-center min-[760px]:order-1"
        >
          <div className="gauge-3d-stage relative aspect-square w-full [container-type:inline-size]">
            <div className="gauge-3d-plane relative h-full w-full">
              <svg
                viewBox="0 0 500 500"
                className="h-full w-full overflow-visible"
                role="img"
                aria-label="Devir saati"
              >
                <defs>
                  <linearGradient id="navc-l-bezel" x1="15%" y1="5%" x2="85%" y2="95%">
                    <stop offset="0%" stopColor="#64748b" />
                    <stop offset="30%" stopColor="#1e293b" />
                    <stop offset="68%" stopColor="#0f172a" />
                    <stop offset="100%" stopColor="#475569" />
                  </linearGradient>
                  <radialGradient id="navc-l-face-dark" cx="50%" cy="42%" r="62%">
                    <stop offset="0%" stopColor="#171f2e" />
                    <stop offset="62%" stopColor="#0c111b" />
                    <stop offset="100%" stopColor="#05070b" />
                  </radialGradient>
                  <radialGradient id="navc-l-face-light" cx="50%" cy="40%" r="64%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="72%" stopColor="#eef2f6" />
                    <stop offset="100%" stopColor="#d5dde7" />
                  </radialGradient>
                  <linearGradient id="navc-l-needle" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ff7b72" />
                    <stop offset="55%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </linearGradient>
                  <radialGradient id="navc-l-hub" cx="35%" cy="32%" r="70%">
                    <stop offset="0%" stopColor="#f1f5f9" />
                    <stop offset="45%" stopColor="#64748b" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </radialGradient>
                  <linearGradient id="navc-l-glass" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                    <stop offset="55%" stopColor="#ffffff" stopOpacity="0.02" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                  <filter id="navc-l-shadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#000000" floodOpacity="0.6" />
                  </filter>
                </defs>

                <circle cx={CX} cy={CY} r="242" fill="url(#navc-l-bezel)" />
                <circle cx={CX} cy={CY} r="230" className="fill-white dark:fill-slate-950" fillOpacity="0.22" />
                <circle cx={CX} cy={CY} r="224" className="fill-[url(#navc-l-face-light)] dark:fill-[url(#navc-l-face-dark)]" />
                <circle
                  cx={CX}
                  cy={CY}
                  r="223"
                  fill="none"
                  className="stroke-slate-300/70 dark:stroke-slate-700/60"
                  strokeWidth="2"
                />

                {/* Track & Redline */}
                <path
                  d={trackPath}
                  fill="none"
                  className="stroke-slate-300/75 dark:stroke-slate-800/90"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d={rpmRedlinePath}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeOpacity="0.88"
                />
                {rpmArcPath && (
                  <path
                    d={rpmArcPath}
                    fill="none"
                    stroke={inRedline ? '#ef4444' : '#f59e0b'}
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                )}

                {/* RPM Ticks & labels */}
                {rpmTicks.map((t) => {
                  const angle = START_ANGLE + (t.rpm / rpmScale.maxRpm) * SWEEP;
                  const outer = polar(CX, CY, RADIUS - 12, angle);
                  const inner = polar(CX, CY, t.major ? RADIUS - 32 : RADIUS - 22, angle);
                  const labelPos = polar(CX, CY, RADIUS - 56, angle);
                  const isRed = t.rpm >= rpmScale.redlineStartRpm;
                  return (
                    <g key={t.rpm}>
                      <line
                        x1={inner.x}
                        y1={inner.y}
                        x2={outer.x}
                        y2={outer.y}
                        stroke={isRed ? '#ef4444' : undefined}
                        className={
                          isRed
                            ? undefined
                            : t.major
                              ? 'stroke-slate-800 dark:stroke-slate-100'
                              : 'stroke-slate-400 dark:stroke-slate-600'
                        }
                        strokeWidth={t.major ? 4 : 2}
                        strokeLinecap="round"
                      />
                      {t.major && (
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className={`font-mono text-[24px] font-bold ${
                            isRed ? 'fill-red-500' : 'fill-slate-800 dark:fill-slate-200'
                          }`}
                        >
                          {t.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                <ellipse
                  cx={CX}
                  cy={CY - 76}
                  rx={RADIUS - 26}
                  ry={92}
                  className="hidden dark:block"
                  fill="url(#navc-l-glass)"
                />

                {/* Tachometer needle */}
                <g filter="url(#navc-l-shadow)">
                  <polygon
                    points={`${rpmNeedleTip.x.toFixed(1)},${rpmNeedleTip.y.toFixed(1)} ${rpmNeedleL.x.toFixed(1)},${rpmNeedleL.y.toFixed(1)} ${rpmNeedleTail.x.toFixed(1)},${rpmNeedleTail.y.toFixed(1)} ${rpmNeedleR.x.toFixed(1)},${rpmNeedleR.y.toFixed(1)}`}
                    fill="url(#navc-l-needle)"
                  />
                </g>
                <circle
                  cx={CX}
                  cy={CY}
                  r="19"
                  fill="url(#navc-l-hub)"
                  stroke={inRedline ? '#ef4444' : '#f59e0b'}
                  strokeWidth="2.5"
                />
                <circle cx={CX} cy={CY} r="7" className="fill-slate-900" />
              </svg>

              <div className="pointer-events-none absolute top-[34%] left-1/2 -translate-x-1/2 font-mono text-[clamp(0.45rem,3.6cqw,0.68rem)] font-bold tracking-widest whitespace-nowrap text-slate-500 dark:text-slate-400">
                DEVİR ×100
              </div>
              <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center">
                <span className="font-mono text-[clamp(0.46rem,4.1cqw,0.75rem)] font-semibold tracking-wider text-slate-600 dark:text-slate-300">
                  {!engineRunning ? 'kapalı' : isIdle ? 'rölanti' : `V${gearLabel} · ${rpmMultiplier}×`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: Large Prominent 3D Speedometer */}
        <div
          data-testid="navcockpit-speed"
          className="order-1 col-span-2 flex w-full max-w-[330px] flex-col items-center justify-center min-[760px]:order-2 min-[760px]:col-span-1 min-[760px]:max-w-[min(430px,52dvh)] landscape-car:max-w-[min(360px,50vh)] landscape-sm:max-w-[260px]"
        >
          <div className="gauge-3d-stage relative aspect-square w-full [container-type:inline-size]">
            <div className="gauge-3d-plane relative h-full w-full">
              <svg
                viewBox="0 0 500 500"
                className="h-full w-full overflow-visible"
                role="img"
                aria-label={`Hız ${displaySpeed} ${unitLabel(unit)}`}
              >
                <defs>
                  <linearGradient id="navc-c-bezel" x1="12%" y1="4%" x2="88%" y2="96%">
                    <stop offset="0%" stopColor="#94a3b8" />
                    <stop offset="28%" stopColor="#1f2937" />
                    <stop offset="68%" stopColor="#0f172a" />
                    <stop offset="100%" stopColor="#64748b" />
                  </linearGradient>
                  <radialGradient id="navc-c-face-dark" cx="50%" cy="40%" r="64%">
                    <stop offset="0%" stopColor="#182235" />
                    <stop offset="62%" stopColor="#0b1019" />
                    <stop offset="100%" stopColor="#040609" />
                  </radialGradient>
                  <radialGradient id="navc-c-face-light" cx="50%" cy="38%" r="66%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="72%" stopColor="#f1f5f9" />
                    <stop offset="100%" stopColor="#d7e0ea" />
                  </radialGradient>
                  <filter id="navc-c-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="5.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="navc-c-shadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.62" />
                  </filter>
                  <linearGradient id="navc-c-glass" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                    <stop offset="52%" stopColor="#ffffff" stopOpacity="0.02" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                  <radialGradient id="navc-c-hub" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#f8fafc" />
                    <stop offset="48%" stopColor="#64748b" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </radialGradient>
                </defs>

                <circle cx={CX} cy={CY} r="244" fill="url(#navc-c-bezel)" />
                <circle cx={CX} cy={CY} r="231" className="fill-white dark:fill-slate-950" fillOpacity="0.24" />
                <circle cx={CX} cy={CY} r="224" className="fill-[url(#navc-c-face-light)] dark:fill-[url(#navc-c-face-dark)]" />
                <circle
                  cx={CX}
                  cy={CY}
                  r="223"
                  fill="none"
                  className="stroke-slate-300/75 dark:stroke-slate-700/70"
                  strokeWidth="2"
                />

                {/* Inner depth ring */}
                <circle
                  cx={CX}
                  cy={CY}
                  r="146"
                  fill="none"
                  className="stroke-slate-300/45 dark:stroke-slate-800/75"
                  strokeWidth="1.5"
                />

                {/* Base track */}
                <path
                  d={trackPath}
                  fill="none"
                  className="stroke-slate-300/75 dark:stroke-slate-800/90"
                  strokeWidth="14"
                  strokeLinecap="round"
                />

                {/* Speed limit danger band */}
                {speedLimitPath && (
                  <path
                    d={speedLimitPath}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeOpacity={isOverLimit ? 0.95 : 0.65}
                  />
                )}

                {/* Active glowing speed arc */}
                {speedArcPath && (
                  <path
                    d={speedArcPath}
                    fill="none"
                    stroke={activeColor}
                    strokeWidth="14"
                    strokeLinecap="round"
                    filter="url(#navc-c-glow)"
                  />
                )}

                {/* Speed ticks & numerals */}
                {speedTicks.map((t) => {
                  const outer = polar(CX, CY, RADIUS - 12, t.angle);
                  const inner = polar(CX, CY, t.major ? RADIUS - 32 : RADIUS - 22, t.angle);
                  const labelPos = polar(CX, CY, RADIUS - 56, t.angle);
                  return (
                    <g key={t.val}>
                      <line
                        x1={inner.x}
                        y1={inner.y}
                        x2={outer.x}
                        y2={outer.y}
                        className={
                          t.major
                            ? 'stroke-slate-800 dark:stroke-slate-100'
                            : 'stroke-slate-400 dark:stroke-slate-600'
                        }
                        strokeWidth={t.major ? 4 : 2}
                        strokeLinecap="round"
                      />
                      {t.major && (
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-slate-800 font-mono text-[22px] font-bold dark:fill-slate-100"
                        >
                          {t.val}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Peak speed pin */}
                {maxSpeedKmh > 1 && (
                  <circle
                    cx={polar(CX, CY, RADIUS, peakAngle).x}
                    cy={polar(CX, CY, RADIUS, peakAngle).y}
                    r="6"
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                )}

                <ellipse
                  cx={CX}
                  cy={CY - 76}
                  rx={RADIUS - 26}
                  ry={92}
                  className="hidden dark:block"
                  fill="url(#navc-c-glass)"
                />

                {/* Speed needle */}
                <g filter="url(#navc-c-shadow)">
                  <polygon
                    points={`${speedNeedleTip.x.toFixed(1)},${speedNeedleTip.y.toFixed(1)} ${speedNeedleL.x.toFixed(1)},${speedNeedleL.y.toFixed(1)} ${speedNeedleTail.x.toFixed(1)},${speedNeedleTail.y.toFixed(1)} ${speedNeedleR.x.toFixed(1)},${speedNeedleR.y.toFixed(1)}`}
                    fill={activeColor}
                    fillOpacity="0.96"
                  />
                </g>
                <circle
                  cx={CX}
                  cy={CY}
                  r="19"
                  fill="url(#navc-c-hub)"
                  stroke={activeColor}
                  strokeWidth="2.5"
                />
                <circle cx={CX} cy={CY} r="7" className="fill-slate-950" />
              </svg>

              {/* Center numeric speed readout */}
              <div className="gauge-3d-readout pointer-events-none absolute inset-x-0 bottom-[13%] flex flex-col items-center">
                <span
                  data-testid="navcockpit-speed-value"
                  className={`font-display text-[clamp(2.2rem,22cqw,4.6rem)] font-bold leading-none tracking-tight tabular-nums ${
                    isOverLimit ? 'text-red-500' : 'text-slate-950 dark:text-white'
                  }`}
                >
                  {displaySpeed}
                </span>
                <span className="mt-1 font-mono text-[clamp(0.6rem,4.5cqw,0.88rem)] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  {unitLabel(unit)}
                </span>
                <span className="mt-0.5 font-mono text-[clamp(0.45rem,3cqw,0.62rem)] font-medium text-slate-400 dark:text-slate-500">
                  {statusText}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-center gap-2.5 landscape-sm:mt-1">
            <SpeedLimitSign
              limitKmh={speedLimitKmh}
              unit={unit}
              isOverLimit={isOverLimit}
              onCycle={onCycleLimit}
              size="md"
              isAuto={isAutoLimit}
              roadLabel={roadLabel}
            />
          </div>
        </div>

        {/* RIGHT: Tall Live Navigation Map (same width as left tachometer, extended vertically) */}
        <div
          data-testid="navcockpit-map-wrapper"
          className="order-3 flex w-full max-w-[270px] flex-col items-center justify-center"
        >
          <div className="aspect-[4/5] w-full min-[760px]:aspect-auto min-[760px]:h-[clamp(320px,62dvh,540px)] landscape-car:h-[clamp(250px,56vh,340px)] landscape-sm:h-[clamp(230px,60dvh,340px)]">
            <LiveNavMap
              latitude={latitude}
              longitude={longitude}
              heading={heading}
              speedKmh={speedKmh}
              theme={theme}
              roadLabel={roadLabel}
              accentColor={activeColor}
              isLiveGps={isLiveGps}
              isDemo={isDemo}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
