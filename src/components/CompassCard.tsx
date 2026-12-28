import React from 'react';
import {
  altitudeLabel,
  convertAltitude,
  headingToTurkish,
  SpeedUnit,
} from '../types';

interface CompassCardProps {
  heading: number | null;
  altitudeM: number | null;
  accelMs2: number;
  accuracyM: number | null;
  unit: SpeedUnit;
}

export const CompassCard: React.FC<CompassCardProps> = ({
  heading,
  altitudeM,
  accelMs2,
  accuracyM,
  unit,
}) => {
  const normalizedHeading = heading !== null ? ((heading % 360) + 360) % 360 : 0;
  const dirText = headingToTurkish(heading);
  const altText =
    altitudeM !== null ? `${Math.round(convertAltitude(altitudeM, unit))} ${altitudeLabel(unit)}` : '—';

  const gForce = Math.abs(accelMs2 / 9.81);

  return (
    <section
      aria-label="Yön ve çevre"
      className="flex h-full min-w-0 flex-col justify-between gap-2 landscape-md:gap-1.5 landscape-lg:gap-2.5 landscape-sm:gap-1.5"
    >
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-1 border-b border-slate-300/70 pb-1.5 landscape-md:pb-1 landscape-lg:pb-1.5 landscape-sm:pb-1 dark:border-slate-700/70">
        <h2 className="min-w-0 truncate text-[12px] font-bold tracking-tight text-slate-900 landscape-lg:text-[13px] landscape-sm:text-[11px] dark:text-slate-100">
          Yön ve Çevre
        </h2>
        <span className="shrink-0 font-mono text-[9px] font-medium text-slate-500 tabular-nums landscape-lg:text-[10px] dark:text-slate-300/80">
          {accuracyM !== null ? `±${Math.round(accuracyM)} m` : 'GPS bekle'}
        </span>
      </div>

      {/* 3D Compass centered in remaining upper space */}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="relative h-16 w-16 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)] landscape-md:h-16 landscape-md:w-16 landscape-lg:h-22 landscape-lg:w-22 landscape-sm:h-13 landscape-sm:w-13">
          <svg viewBox="0 0 88 88" className="cockpit-svg h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id="compass-well-3d" cx="50%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#1e293b" />
                <stop offset="68%" stopColor="#070c18" />
                <stop offset="100%" stopColor="#02040a" />
              </radialGradient>
              <linearGradient id="compass-bezel-3d" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.85" />
                <stop offset="48%" stopColor="#1e293b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#475569" stopOpacity="0.8" />
              </linearGradient>
            </defs>
            <circle
              cx="44"
              cy="44"
              r="41"
              className="fill-slate-200 stroke-slate-400/70 dark:fill-[url(#compass-bezel-3d)] dark:stroke-slate-400/40"
              strokeWidth="1.5"
            />
            <circle
              cx="44"
              cy="44"
              r="36"
              className="fill-white stroke-slate-300 dark:fill-[url(#compass-well-3d)] dark:stroke-black/90"
              strokeWidth="2"
            />
            {/* Cardinal ticks */}
            {[0, 90, 180, 270].map((ang) => {
              const rad = ((ang - 90) * Math.PI) / 180;
              const x1 = 44 + Math.cos(rad) * 29;
              const y1 = 44 + Math.sin(rad) * 29;
              const x2 = 44 + Math.cos(rad) * 35;
              const y2 = 44 + Math.sin(rad) * 35;
              return (
                <line
                  key={ang}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={ang === 0 ? '#ef4444' : undefined}
                  className={ang === 0 ? undefined : 'stroke-slate-400 dark:stroke-slate-500'}
                  strokeWidth={ang === 0 ? 2.8 : 1.6}
                  strokeLinecap="round"
                />
              );
            })}
            <g
              transform={`rotate(${normalizedHeading} 44 44)`}
              className="transition-transform duration-200 ease-out"
            >
              <polygon
                points="44,11 49.5,44 38.5,44"
                fill={heading !== null ? '#ef4444' : '#64748b'}
              />
              <polygon
                points="44,77 49.5,44 38.5,44"
                className="fill-slate-400 dark:fill-slate-600"
              />
              <circle cx="44" cy="44" r="4.2" className="fill-slate-900 dark:fill-slate-100" />
              <circle cx="44" cy="44" r="1.8" className="fill-slate-200 dark:fill-slate-900" />
            </g>
          </svg>
        </div>
      </div>

      {/* Direction, Altitude & Acceleration readout well */}
      <div className="wing-3d-well flex w-full min-w-0 shrink-0 flex-col gap-1 rounded-lg px-2 py-1.5 landscape-lg:gap-1.5 landscape-lg:px-2.5 landscape-lg:py-2 landscape-sm:gap-0.5 landscape-sm:px-1.5 landscape-sm:py-1">
        <div className="flex min-w-0 items-baseline justify-between gap-1">
          <span className="shrink-0 text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Yön
          </span>
          <span className="wing-3d-value truncate font-mono text-[13px] font-bold text-slate-950 tabular-nums landscape-lg:text-sm landscape-sm:text-[11px] dark:text-white">
            {heading !== null ? `${Math.round(normalizedHeading)}° ${dirText}` : '—'}
          </span>
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-1">
          <span className="shrink-0 text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Rakım
          </span>
          <span className="wing-3d-value truncate font-mono text-xs font-semibold text-slate-800 tabular-nums landscape-lg:text-[13px] landscape-sm:text-[10px] dark:text-slate-100">
            {altText}
          </span>
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-1">
          <span className="shrink-0 text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            İvme
          </span>
          <span className="wing-3d-value truncate font-mono text-xs font-semibold text-slate-800 tabular-nums landscape-lg:text-[13px] landscape-sm:text-[10px] dark:text-slate-100">
            {gForce.toFixed(2)} G
          </span>
        </div>
      </div>
    </section>
  );
};
