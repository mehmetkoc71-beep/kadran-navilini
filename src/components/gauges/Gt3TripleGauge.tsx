import React, { useMemo } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useTachometer } from '../../hooks/useTachometer';
import { convertSpeed, SpeedUnit, unitLabel } from '../../types';
import { SpeedLimitSign } from '../SpeedLimitSign';

interface Gt3TripleGaugeProps {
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

const CENTER_CX = 350;
const CENTER_CY = 186;
const CENTER_R = 148;
const TACH_START = 132;
const TACH_SWEEP = 276;

const LEFT_CX = 132;
const LEFT_CY = 196;
const WING_R = 104;
const LEFT_ARC_START = 128;
const LEFT_ARC_SWEEP = 148;

const RIGHT_CX = 568;
const RIGHT_CY = 196;
const RIGHT_ARC_START = 52;
const RIGHT_ARC_SWEEP = -148;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const sweepFlag = endDeg >= startDeg ? 1 : 0;
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} ${sweepFlag} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

export const Gt3TripleGauge: React.FC<Gt3TripleGaugeProps> = ({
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
  const peakSpeedDisplay = Math.round(convertSpeed(maxSpeedKmh, unit));
  const maxScaleDisplay = unit === 'mph' ? Math.round((maxScaleKmh * 0.62) / 20) * 20 : maxScaleKmh;
  const maxScaleEffectiveKmh = unit === 'mph' ? maxScaleDisplay / 0.621371 : maxScaleDisplay;
  const isOverLimit = speedLimitKmh > 0 && speedKmh > speedLimitKmh;

  const { rpm, rpmProgress, rpmScale, rpmTicks, inRedline, isIdle, gearLabel } = useTachometer(
    speedKmh,
    smoothSpeedKmh,
    maxScaleKmh,
    engineRunning,
  );

  const speedProgress = Math.max(0, Math.min(1, smoothSpeedKmh / maxScaleEffectiveKmh));
  const peakProgress = Math.max(0, Math.min(1, maxSpeedKmh / maxScaleEffectiveKmh));

  const tachAngle = TACH_START + rpmProgress * TACH_SWEEP;
  const redlineStartAngle = TACH_START + (rpmScale.redlineStartRpm / rpmScale.maxRpm) * TACH_SWEEP;

  const needleTip = polar(CENTER_CX, CENTER_CY, CENTER_R - 22, tachAngle);
  const needleLeft = polar(CENTER_CX, CENTER_CY, 9, tachAngle - 90);
  const needleRight = polar(CENTER_CX, CENTER_CY, 9, tachAngle + 90);
  const needleTail = polar(CENTER_CX, CENTER_CY, 30, tachAngle + 180);

  const redlineArc = useMemo(
    () => describeArc(CENTER_CX, CENTER_CY, CENTER_R - 10, redlineStartAngle, TACH_START + TACH_SWEEP),
    [redlineStartAngle],
  );
  const rpmActiveArc =
    rpmProgress > 0.002 ? describeArc(CENTER_CX, CENTER_CY, CENTER_R - 10, TACH_START, tachAngle) : '';
  const rpmTrackArc = useMemo(
    () => describeArc(CENTER_CX, CENTER_CY, CENTER_R - 10, TACH_START, TACH_START + TACH_SWEEP),
    [],
  );

  const leftTrackArc = useMemo(
    () => describeArc(LEFT_CX, LEFT_CY, WING_R - 15, LEFT_ARC_START, LEFT_ARC_START + LEFT_ARC_SWEEP),
    [],
  );
  const leftActiveArc =
    speedProgress > 0.002
      ? describeArc(
          LEFT_CX,
          LEFT_CY,
          WING_R - 15,
          LEFT_ARC_START,
          LEFT_ARC_START + speedProgress * LEFT_ARC_SWEEP,
        )
      : '';

  const rightTrackArc = useMemo(
    () => describeArc(RIGHT_CX, RIGHT_CY, WING_R - 15, RIGHT_ARC_START, RIGHT_ARC_START + RIGHT_ARC_SWEEP),
    [],
  );
  const rightActiveArc =
    peakProgress > 0.002
      ? describeArc(
          RIGHT_CX,
          RIGHT_CY,
          WING_R - 15,
          RIGHT_ARC_START,
          RIGHT_ARC_START + peakProgress * RIGHT_ARC_SWEEP,
        )
      : '';

  const roundedRpmHundreds = (Math.round(rpm / 50) * 50) / 100;
  const formattedRpm = engineRunning ? `${Math.round(rpm)}` : '0';

  return (
    <div className="gauge-3d-stage @container relative flex w-full max-w-[min(780px,100%)] flex-col items-center justify-center select-none">
      {/* Overlapping 3-Ring GT3 Center-Rev Titanium Cluster */}
      <div className="gauge-3d-plane relative flex w-full items-center justify-center">
        <svg
          viewBox="8 16 684 342"
          className="cockpit-svg w-full max-w-[660px] overflow-visible landscape-sm:max-h-[248px]"
          role="img"
          aria-label={`GT3 Kalkan devir ${formattedRpm} devir dakika, hız ${displaySpeed} ${unitLabel(unit)}`}
        >
          <defs>
            <linearGradient id="gt3-titanium-bezel" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="26%" stopColor="#cbd5e1" />
              <stop offset="52%" stopColor="#475569" />
              <stop offset="76%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="gt3-gold-ring" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="48%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
            <radialGradient id="gt3-center-face" cx="50%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="58%" stopColor="#101114" />
              <stop offset="100%" stopColor="#050608" />
            </radialGradient>
            <radialGradient id="gt3-wing-face" cx="50%" cy="36%" r="64%">
              <stop offset="0%" stopColor="#1e222b" />
              <stop offset="68%" stopColor="#0b0d12" />
              <stop offset="100%" stopColor="#030406" />
            </radialGradient>
            <radialGradient id="gt3-hub" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#713f12" />
            </radialGradient>
            <linearGradient id="gt3-rpm-sweep" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#eab308" />
              <stop offset="60%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
            <filter id="gt3-glow" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation="2.3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="gt3-shadow" x="-20%" y="-20%" width="140%" height="145%" colorInterpolationFilters="sRGB">
              <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#000000" floodOpacity="0.68" />
            </filter>
          </defs>

          {/* Left Recessed Flank Pod: Live Speed */}
          <g filter="url(#gt3-shadow)">
            <circle cx={LEFT_CX} cy={LEFT_CY} r={WING_R + 7} fill="url(#gt3-titanium-bezel)" />
            <circle
              cx={LEFT_CX}
              cy={LEFT_CY}
              r={WING_R}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#gt3-wing-face)] dark:stroke-black"
              strokeWidth="2.5"
            />
          </g>
          <path
            d={leftTrackArc}
            fill="none"
            className="stroke-slate-300/90 dark:stroke-zinc-800"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {leftActiveArc && (
            <path
              d={leftActiveArc}
              fill="none"
              stroke={isOverLimit ? '#ef4444' : '#facc15'}
              strokeWidth="10"
              strokeLinecap="round"
              filter="url(#gt3-glow)"
            />
          )}
          <text
            x={LEFT_CX - 18}
            y={LEFT_CY - 30}
            textAnchor="middle"
            className="fill-amber-600 font-mono text-[11px] font-bold tracking-[0.2em] dark:fill-yellow-300/90"
          >
            HIZ
          </text>
          <text
            data-testid="porsche-speed-value"
            x={LEFT_CX - 18}
            y={LEFT_CY + 14}
            textAnchor="middle"
            className={`font-display text-[50px] font-black tabular-nums ${
              isOverLimit ? 'fill-red-500' : 'fill-slate-900 dark:fill-white'
            }`}
          >
            {displaySpeed}
          </text>
          <text
            x={LEFT_CX - 18}
            y={LEFT_CY + 36}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[11px] font-semibold tracking-wider uppercase dark:fill-zinc-400"
          >
            {unitLabel(unit)}
          </text>
          <text
            x={LEFT_CX - 18}
            y={LEFT_CY + 55}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[9.5px] font-semibold uppercase dark:fill-zinc-500"
          >
            {statusText}
          </text>

          {/* Right Recessed Flank Pod: Peak Speed & Live Gear */}
          <g filter="url(#gt3-shadow)">
            <circle cx={RIGHT_CX} cy={RIGHT_CY} r={WING_R + 7} fill="url(#gt3-titanium-bezel)" />
            <circle
              cx={RIGHT_CX}
              cy={RIGHT_CY}
              r={WING_R}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#gt3-wing-face)] dark:stroke-black"
              strokeWidth="2.5"
            />
          </g>
          <path
            d={rightTrackArc}
            fill="none"
            className="stroke-slate-300/90 dark:stroke-zinc-800"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {rightActiveArc && (
            <path
              d={rightActiveArc}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="10"
              strokeLinecap="round"
              filter="url(#gt3-glow)"
            />
          )}
          <text
            x={RIGHT_CX + 18}
            y={RIGHT_CY - 30}
            textAnchor="middle"
            className="fill-amber-600 font-mono text-[11px] font-bold tracking-[0.2em] dark:fill-yellow-300/90"
          >
            VİTES
          </text>
          <text
            data-testid="porsche-gear-value"
            x={RIGHT_CX + 18}
            y={RIGHT_CY + 14}
            textAnchor="middle"
            className={`font-mono text-[50px] font-black tabular-nums ${
              !engineRunning
                ? 'fill-slate-500'
                : inRedline
                  ? 'fill-red-500'
                  : 'fill-amber-500 dark:fill-yellow-300'
            }`}
          >
            {gearLabel}
          </text>
          <text
            x={RIGHT_CX + 18}
            y={RIGHT_CY + 36}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[10px] font-semibold tracking-wider uppercase dark:fill-zinc-400"
          >
            MAKS {peakSpeedDisplay}
          </text>
          <text
            x={RIGHT_CX + 18}
            y={RIGHT_CY + 55}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[9.5px] font-semibold uppercase dark:fill-zinc-500"
          >
            {!engineRunning ? 'MOTOR KAPALI' : isIdle ? 'RÖLANTİ' : `${unitLabel(unit)}`}
          </text>

          {/* Center Raised Titanium & Racing Gold Tachometer (Overlaps Both Wing Pods) */}
          <g filter="url(#gt3-shadow)">
            <circle cx={CENTER_CX} cy={CENTER_CY} r={CENTER_R + 12} fill="url(#gt3-titanium-bezel)" />
            <circle cx={CENTER_CX} cy={CENTER_CY} r={CENTER_R + 5} fill="none" stroke="url(#gt3-gold-ring)" strokeWidth="2.5" />
            <circle
              cx={CENTER_CX}
              cy={CENTER_CY}
              r={CENTER_R + 2}
              className="fill-white/95 stroke-slate-300 dark:fill-[url(#gt3-center-face)] dark:stroke-black"
              strokeWidth="2.5"
            />
          </g>

          {/* Concentric precision hairline rings */}
          <circle
            cx={CENTER_CX}
            cy={CENTER_CY}
            r={CENTER_R - 28}
            fill="none"
            className="stroke-slate-300/70 dark:stroke-yellow-400/15"
            strokeWidth="1"
          />

          {/* Track + Active RPM sweep + Redline zone */}
          <path
            d={rpmTrackArc}
            fill="none"
            className="stroke-slate-300/90 dark:stroke-zinc-800/95"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {rpmActiveArc && (
            <path
              d={rpmActiveArc}
              fill="none"
              stroke={inRedline ? '#ef4444' : 'url(#gt3-rpm-sweep)'}
              strokeWidth="12"
              strokeLinecap="round"
              filter="url(#gt3-glow)"
            />
          )}
          <path
            d={redlineArc}
            fill="none"
            stroke="#ef4444"
            strokeOpacity={inRedline ? 1 : 0.72}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* RPM ticks & bold numerals */}
          {rpmTicks.map((tick) => {
            const angle = TACH_START + tick.ratio * TACH_SWEEP;
            const p1 = polar(CENTER_CX, CENTER_CY, tick.major ? CENTER_R - 27 : CENTER_R - 21, angle);
            const p2 = polar(CENTER_CX, CENTER_CY, CENTER_R - 17, angle);
            const lp = polar(CENTER_CX, CENTER_CY, CENTER_R - 49, angle);
            const isActive = angle <= tachAngle + 0.5;
            return (
              <g key={tick.rpm}>
                <line
                  x1={p1.x.toFixed(1)}
                  y1={p1.y.toFixed(1)}
                  x2={p2.x.toFixed(1)}
                  y2={p2.y.toFixed(1)}
                  stroke={tick.inRedline ? '#ef4444' : isActive ? '#facc15' : undefined}
                  className={!tick.inRedline && !isActive ? 'stroke-slate-500 dark:stroke-zinc-400' : undefined}
                  strokeWidth={tick.major ? 3.2 : 1.7}
                  strokeLinecap="round"
                />
                {tick.label !== null && (
                  <text
                    x={lp.x.toFixed(1)}
                    y={lp.y.toFixed(1)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`font-display text-[20px] font-black tabular-nums ${
                      tick.inRedline
                        ? 'fill-red-500'
                        : isActive
                          ? 'fill-amber-600 dark:fill-yellow-300'
                          : 'fill-slate-700 dark:fill-zinc-100'
                    }`}
                  >
                    {tick.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Centered upper GT3 emblem text safely below 20/30 numerals */}
          <text
            x={CENTER_CX}
            y={CENTER_CY - 52}
            textAnchor="middle"
            className="fill-amber-700 font-mono text-[11px] font-black tracking-[0.22em] dark:fill-yellow-300/95"
          >
            GT3 · ×100
          </text>

          {/* Digital RPM window cleanly below hub cap */}
          <rect
            x={CENTER_CX - 48}
            y={CENTER_CY + 44}
            width="96"
            height="34"
            rx="8"
            className="fill-slate-100 stroke-slate-300 dark:fill-black/80 dark:stroke-yellow-400/35"
            strokeWidth="1.5"
          />
          <text
            data-testid="porsche-rpm-value"
            x={CENTER_CX}
            y={CENTER_CY + 66}
            textAnchor="middle"
            className={`font-mono text-[19px] font-black tabular-nums ${
              !engineRunning
                ? 'fill-slate-500'
                : inRedline
                  ? 'fill-red-500'
                  : 'fill-slate-900 dark:fill-yellow-200'
            }`}
          >
            {formattedRpm}
          </text>
          <text
            x={CENTER_CX}
            y={CENTER_CY + 94}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[10px] font-semibold tracking-wider uppercase dark:fill-zinc-400"
          >
            {!engineRunning ? 'kapalı' : `${roundedRpmHundreds.toFixed(1)} ×100`}
          </text>

          {/* Sweeping Racing Yellow 3D Tachometer Needle */}
          <g filter="url(#gt3-glow)">
            <polygon
              points={`${needleTip.x.toFixed(1)},${needleTip.y.toFixed(1)} ${needleLeft.x.toFixed(1)},${needleLeft.y.toFixed(1)} ${needleTail.x.toFixed(1)},${needleTail.y.toFixed(1)} ${needleRight.x.toFixed(1)},${needleRight.y.toFixed(1)}`}
              fill={inRedline ? '#ef4444' : '#facc15'}
            />
            <line
              x1={needleTip.x.toFixed(1)}
              y1={needleTip.y.toFixed(1)}
              x2={CENTER_CX}
              y2={CENTER_CY}
              stroke="#ffffff"
              strokeOpacity="0.6"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
          <circle cx={CENTER_CX} cy={CENTER_CY} r="18" fill="url(#gt3-hub)" stroke="#fef08a" strokeWidth="2.2" />
          <circle cx={CENTER_CX} cy={CENTER_CY} r="6" fill="#18181b" />
        </svg>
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
