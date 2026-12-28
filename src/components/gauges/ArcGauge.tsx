import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { ACCENT_PRESETS, AccentId, convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface ArcGaugeProps {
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
}

const CX = 440;
const CY = 432;
const RADIUS = 332;
const START_ANGLE = 135; // bottom-left
const SWEEP = 270; // ends at 405 (bottom-right)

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
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}

export const ArcGauge: React.FC<ArcGaugeProps> = ({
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
}) => {
  const smoothSpeedKmh = useAnimatedNumber(speedKmh, 0.16);
  const displaySpeed = Math.round(convertSpeed(smoothSpeedKmh, unit));
  const maxScaleDisplay = unit === 'mph' ? Math.round(maxScaleKmh * 0.62 / 20) * 20 : maxScaleKmh;
  const maxScaleEffectiveKmh = unit === 'mph' ? maxScaleDisplay / 0.621371 : maxScaleDisplay;

  const isOverLimit = speedLimitKmh > 0 && speedKmh > speedLimitKmh;
  const preset = ACCENT_PRESETS[accent];
  const activeColor = isOverLimit ? '#ef4444' : preset.primary;

  const progress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const activeEndAngle = START_ANGLE + progress * SWEEP;
  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));
  const peakAngle = START_ANGLE + peakProgress * SWEEP;

  const limitProgress = speedLimitKmh > 0 ? Math.max(0, Math.min(1, speedLimitKmh / maxScaleEffectiveKmh)) : null;
  const limitStartAngle = limitProgress !== null ? START_ANGLE + limitProgress * SWEEP : null;

  const trackPath = useMemo(
    () => describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP),
    [],
  );

  const innerRingPath = useMemo(
    () => describeArc(CX, CY, RADIUS - 44, START_ANGLE, START_ANGLE + SWEEP),
    [],
  );

  const activePath =
    progress > 0.002 ? describeArc(CX, CY, RADIUS, START_ANGLE, activeEndAngle) : '';

  const limitZonePath =
    limitStartAngle !== null && limitStartAngle < START_ANGLE + SWEEP
      ? describeArc(CX, CY, RADIUS + 36, limitStartAngle, START_ANGLE + SWEEP)
      : '';

  const tipPoint = polarToCartesian(CX, CY, RADIUS, activeEndAngle);
  const peakOuter = polarToCartesian(CX, CY, RADIUS + 22, peakAngle);
  const peakInner = polarToCartesian(CX, CY, RADIUS - 22, peakAngle);

  const tickStep = unit === 'mph' ? 10 : 20;
  const minorStep = tickStep / 2;

  const ticks = useMemo(() => {
    const items: Array<{ val: number; angle: number; major: boolean }> = [];
    for (let v = 0; v <= maxScaleDisplay; v += minorStep) {
      const ratio = v / maxScaleDisplay;
      items.push({
        val: v,
        angle: START_ANGLE + ratio * SWEEP,
        major: v % tickStep === 0,
      });
    }
    return items;
  }, [maxScaleDisplay, minorStep, tickStep]);

  return (
    <div className="gauge-3d-stage relative flex w-full max-w-[min(340px,100%)] flex-col items-center justify-center select-none landscape-md:max-w-[min(100%,calc(100dvh-156px))] landscape-lg:max-w-[min(100%,calc(100dvh-194px))] landscape-sm:max-w-[min(100%,calc(100dvh-154px))]">
      <div className="gauge-3d-plane @container relative aspect-square w-full">
        <svg
          viewBox="44 38 792 792"
          className="cockpit-svg h-full w-full overflow-visible"
          role="img"
          aria-label={`Anlık hız ${displaySpeed} ${unitLabel(unit)}`}
        >
          <defs>
            {/* Outer brushed metallic bezel */}
            <linearGradient id="gauge-bezel-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#64748b" stopOpacity="0.92" />
              <stop offset="32%" stopColor="#1e293b" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#0b1120" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#334155" stopOpacity="0.85" />
            </linearGradient>

            {/* Inner concave recessed dial face */}
            <radialGradient id="gauge-face-grad" cx="50%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#172033" stopOpacity="0.92" />
              <stop offset="52%" stopColor="#0b1020" stopOpacity="0.94" />
              <stop offset="86%" stopColor="#05070e" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#020308" stopOpacity="1" />
            </radialGradient>

            {/* Carved channel shadow under the arc track */}
            <radialGradient id="gauge-glass-sheen" cx="50%" cy="14%" r="58%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="45%" stopColor="#e2e8f0" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>

            {/* Soft luminous neon glow for active arc */}
            <filter id="arc-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Metallic chrome orb for the leading tip marker */}
            <radialGradient id="tip-orb-grad" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
          </defs>

          {/* Deep 3D cockpit bezel base shadow */}
          <circle
            cx={CX}
            cy={CY + 14}
            r={RADIUS + 54}
            className="fill-slate-900/20 dark:fill-black/75"
          />

          {/* Beveled metallic 3D outer bezel ring */}
          <circle
            cx={CX}
            cy={CY}
            r={RADIUS + 54}
            className="fill-slate-200 stroke-slate-400/70 dark:fill-[url(#gauge-bezel-grad)] dark:stroke-slate-400/45"
            strokeWidth="3"
          />

          {/* Concave recessed dial well */}
          <circle
            cx={CX}
            cy={CY}
            r={RADIUS + 42}
            className="fill-white/95 stroke-slate-300 dark:fill-[url(#gauge-face-grad)] dark:stroke-black/90"
            strokeWidth="4"
          />

          {/* Subtle top inner rim highlight on bezel */}
          <path
            d={describeArc(CX, CY, RADIUS + 49, 200, 340)}
            fill="none"
            className="stroke-white/60 dark:stroke-slate-300/35"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Curved glass dome specular sheen (dark cockpit mode) */}
          <ellipse
            cx={CX}
            cy={CY - 122}
            rx={RADIUS - 42}
            ry={168}
            className="hidden dark:block"
            fill="url(#gauge-glass-sheen)"
          />

          {/* Recessed carved groove beneath background track */}
          <path
            d={trackPath}
            fill="none"
            className="stroke-slate-400/35 dark:stroke-black/85"
            strokeWidth="46"
            strokeLinecap="round"
          />

          {/* Outer subtle danger band above speed limit */}
          {limitZonePath && (
            <path
              d={limitZonePath}
              fill="none"
              stroke="#ef4444"
              strokeOpacity={isOverLimit ? 0.95 : 0.42}
              strokeWidth="9"
              strokeLinecap="round"
              filter={isOverLimit ? 'url(#arc-glow)' : undefined}
            />
          )}

          {/* Background track */}
          <path
            d={trackPath}
            fill="none"
            className="stroke-slate-300/90 dark:stroke-slate-800/95"
            strokeWidth="36"
            strokeLinecap="round"
          />

          {/* Subtle inner bevel highlight along track */}
          <path
            d={trackPath}
            fill="none"
            className="stroke-white/40 dark:stroke-slate-600/35"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Inner hairline decorative depth ring */}
          <path
            d={innerRingPath}
            fill="none"
            className="stroke-slate-300/75 dark:stroke-slate-600/55"
            strokeWidth="3.5"
          />

          {/* Active extruded speed sweep with 3D glow + glossy top ridge */}
          {activePath && (
            <g>
              <path
                d={activePath}
                fill="none"
                stroke={activeColor}
                strokeWidth="36"
                strokeLinecap="round"
                filter="url(#arc-glow)"
              />
              <path
                d={activePath}
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.32"
                strokeWidth="8"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* High-DPI tick marks & neon green numeric labels */}
          {ticks.map((tick) => {
            const innerR = tick.major ? RADIUS - 70 : RADIUS - 57;
            const outerR = RADIUS - 44;
            const p1 = polarToCartesian(CX, CY, innerR, tick.angle);
            const p2 = polarToCartesian(CX, CY, outerR, tick.angle);
            const labelPt = polarToCartesian(CX, CY, RADIUS - 110, tick.angle);
            const isActive = tick.angle <= activeEndAngle + 0.5;
            const isLimitTick =
              limitStartAngle !== null && tick.angle >= limitStartAngle - 0.5;

            return (
              <g key={tick.val}>
                <line
                  x1={p1.x.toFixed(2)}
                  y1={p1.y.toFixed(2)}
                  x2={p2.x.toFixed(2)}
                  y2={p2.y.toFixed(2)}
                  stroke={
                    isLimitTick && isOverLimit
                      ? '#ef4444'
                      : isActive
                        ? activeColor
                        : undefined
                  }
                  className={
                    !isActive && !(isLimitTick && isOverLimit)
                      ? 'stroke-slate-400 dark:stroke-slate-500'
                      : undefined
                  }
                  strokeWidth={tick.major ? 5.5 : 3}
                  strokeLinecap="round"
                />
                {tick.major && (
                  <text
                    x={labelPt.x.toFixed(2)}
                    y={labelPt.y.toFixed(2)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`font-mono text-[29px] font-bold tabular-nums transition-colors duration-150 ${
                      isLimitTick && isOverLimit
                        ? 'fill-red-500'
                        : isActive
                          ? 'fill-[#0b8f00] dark:fill-[#46ff24]'
                          : 'fill-[#0f7a00]/80 dark:fill-[#39ff14]/78'
                    }`}
                  >
                    {tick.val}
                  </text>
                )}
              </g>
            );
          })}

          {/* Peak session speed indicator tick */}
          {maxSpeedKmh >= 5 && (
            <line
              x1={peakInner.x.toFixed(2)}
              y1={peakInner.y.toFixed(2)}
              x2={peakOuter.x.toFixed(2)}
              y2={peakOuter.y.toFixed(2)}
              stroke="#f59e0b"
              strokeWidth="6.5"
              strokeLinecap="round"
              filter="url(#arc-glow)"
            />
          )}

          {/* Crisp 3D chrome leading tip sphere */}
          <circle
            cx={tipPoint.x.toFixed(2)}
            cy={tipPoint.y.toFixed(2)}
            r={progress > 0.01 ? 18 : 0}
            fill="url(#tip-orb-grad)"
            stroke={activeColor}
            strokeWidth="7"
            filter={progress > 0.01 ? 'url(#arc-glow)' : undefined}
          />
        </svg>

        {/* Elevated 3D center digital readout overlay */}
        <div className="gauge-3d-readout pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-[3%]">
          <span className="font-mono text-[clamp(0.55rem,2.5cqw,0.82rem)] font-semibold tracking-wider text-slate-500 dark:text-slate-300/90">
            {isOverLimit ? 'HIZ LİMİTİ AŞILDI' : statusText}
          </span>
          <div
            className={`mt-0.5 font-display text-[clamp(2.9rem,24cqw,9rem)] font-bold leading-none tracking-[-0.04em] tabular-nums transition-colors duration-150 ${
              isOverLimit ? 'speed-limit-over-3d text-red-500' : 'speed-neon-green-3d'
            }`}
          >
            {displaySpeed}
          </div>
          <span
            className={`mt-1 font-mono text-[clamp(0.68rem,3.4cqw,1.02rem)] font-semibold tracking-wider ${
              isOverLimit ? 'text-red-500' : 'speed-neon-green-subtle'
            }`}
          >
            {unitLabel(unit)}
          </span>
        </div>

        {/* Enlarged floating 3D Speed Limit sign tucked cleanly inside bottom opening of bezel */}
        <div className="gauge-3d-sign absolute bottom-[6%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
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
              className="pointer-events-none max-w-[195px] truncate rounded-md bg-white/85 px-2.5 py-1 font-mono text-xs font-semibold leading-none text-slate-700 shadow-md backdrop-blur-sm landscape-sm:max-w-[165px] landscape-sm:text-[11px] dark:bg-slate-900/90 dark:text-slate-100 dark:ring-1 dark:ring-slate-700/70"
            >
              {roadLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
