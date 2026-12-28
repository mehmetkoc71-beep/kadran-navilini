import React, { useMemo } from 'react';
import {
  ACCENT_PRESETS,
  AccentId,
  convertSpeed,
  formatDuration,
  SpeedSample,
  SpeedUnit,
  unitLabel,
} from '../types';

interface SpeedProfileChartProps {
  samples: SpeedSample[];
  unit: SpeedUnit;
  accent: AccentId;
  speedLimitKmh?: number;
  height?: number;
}

export const SpeedProfileChart: React.FC<SpeedProfileChartProps> = ({
  samples,
  unit,
  accent,
  speedLimitKmh = 0,
  height = 160,
}) => {
  const preset = ACCENT_PRESETS[accent];

  const chart = useMemo(() => {
    const W = 600;
    const H = height;
    const padL = 38;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    if (!samples || samples.length < 2) {
      return null;
    }

    const values = samples.map((s) => convertSpeed(s.speedKmh, unit));
    const limitVal = speedLimitKmh > 0 ? convertSpeed(speedLimitKmh, unit) : 0;
    const rawMax = Math.max(...values, limitVal > 0 ? limitVal * 1.05 : 0, 20);
    const yMax = Math.ceil(rawMax / 20) * 20;

    const minT = samples[0].t;
    const maxT = Math.max(samples[samples.length - 1].t, minT + 1000);
    const totalSec = (maxT - minT) / 1000;

    let peakIdx = 0;
    values.forEach((v, i) => {
      if (v > values[peakIdx]) peakIdx = i;
    });

    const points = samples.map((s, i) => {
      const x = padL + ((s.t - minT) / (maxT - minT)) * innerW;
      const y = padT + innerH - (values[i] / yMax) * innerH;
      return { x, y, v: values[i] };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

    const limitY =
      limitVal > 0 && limitVal <= yMax
        ? padT + innerH - (limitVal / yMax) * innerH
        : null;

    const gridLines = [0, 0.5, 1].map((r) => ({
      y: padT + innerH - r * innerH,
      label: Math.round(r * yMax),
    }));

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerH,
      linePath,
      areaPath,
      limitY,
      limitVal: Math.round(limitVal),
      peak: points[peakIdx],
      gridLines,
      totalSec,
    };
  }, [samples, unit, speedLimitKmh, height]);

  if (!chart) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Hız profili grafiği için yeterli GPS örneği toplanmadı.
      </div>
    );
  }

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${chart.W} ${chart.H}`}
        className="w-full overflow-visible"
        role="img"
        aria-label={`Yolculuk hız profili grafiği (${unitLabel(unit)})`}
      >
        {/* Horizontal grid lines */}
        {chart.gridLines.map((g) => (
          <g key={g.label}>
            <line
              x1={chart.padL}
              y1={g.y}
              x2={chart.W - chart.padR}
              y2={g.y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
            <text
              x={chart.padL - 8}
              y={g.y}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-slate-500 font-mono text-[10px] tabular-nums dark:fill-slate-400"
            >
              {g.label}
            </text>
          </g>
        ))}

        {/* Dashed speed limit line */}
        {chart.limitY !== null && (
          <g>
            <line
              x1={chart.padL}
              y1={chart.limitY}
              x2={chart.W - chart.padR}
              y2={chart.limitY}
              stroke="#ef4444"
              strokeWidth="1.25"
              strokeDasharray="5 5"
              strokeOpacity="0.8"
            />
            <text
              x={chart.W - chart.padR}
              y={chart.limitY - 5}
              textAnchor="end"
              className="fill-red-500 font-mono text-[10px] font-medium tabular-nums"
            >
              Limit {chart.limitVal}
            </text>
          </g>
        )}

        {/* Area & Line */}
        <path d={chart.areaPath} fill={preset.soft} />
        <path
          d={chart.linePath}
          fill="none"
          stroke={preset.primary}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Peak speed marker */}
        <circle
          cx={chart.peak.x}
          cy={chart.peak.y}
          r="4.5"
          fill="#f59e0b"
          className="stroke-white dark:stroke-[#0b0e14]"
          strokeWidth="2"
        />

        {/* Time axis labels */}
        <text
          x={chart.padL}
          y={chart.H - 6}
          textAnchor="start"
          className="fill-slate-500 font-mono text-[10px] tabular-nums dark:fill-slate-400"
        >
          00:00
        </text>
        <text
          x={chart.padL + (chart.W - chart.padL - chart.padR) / 2}
          y={chart.H - 6}
          textAnchor="middle"
          className="fill-slate-500 font-mono text-[10px] tabular-nums dark:fill-slate-400"
        >
          {formatDuration(chart.totalSec / 2)}
        </text>
        <text
          x={chart.W - chart.padR}
          y={chart.H - 6}
          textAnchor="end"
          className="fill-slate-500 font-mono text-[10px] tabular-nums dark:fill-slate-400"
        >
          {formatDuration(chart.totalSec)}
        </text>
      </svg>
    </div>
  );
};
