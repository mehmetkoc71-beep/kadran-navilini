import React from 'react';
import { RotateCcw, Save } from 'lucide-react';
import {
  convertDistance,
  convertSpeed,
  distanceLabel,
  formatDuration,
  SpeedUnit,
  unitLabel,
} from '../types';

interface TripPanelProps {
  tripDistanceKm: number;
  tripDurationSec: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  odometerKm: number;
  unit: SpeedUnit;
  canSave: boolean;
  justSaved: boolean;
  onSaveTrip: () => void;
  onResetTrip: () => void;
}

export const TripPanel: React.FC<TripPanelProps> = ({
  tripDistanceKm,
  tripDurationSec,
  avgSpeedKmh,
  maxSpeedKmh,
  odometerKm,
  unit,
  canSave,
  justSaved,
  onSaveTrip,
  onResetTrip,
}) => {
  const distVal = convertDistance(tripDistanceKm, unit);
  const odoVal = convertDistance(odometerKm, unit);
  const avgVal = Math.round(convertSpeed(avgSpeedKmh, unit));
  const maxVal = Math.round(convertSpeed(maxSpeedKmh, unit));
  const dUnit = distanceLabel(unit);
  const sUnit = unitLabel(unit);

  return (
    <section
      aria-label="Yol bilgisayarı"
      className="flex h-full min-w-0 flex-col justify-between gap-2.5 landscape-md:gap-1.5 landscape-lg:gap-2.5 landscape-sm:gap-1.5"
    >
      <div className="flex min-w-0 items-center justify-between gap-1 border-b border-slate-300/70 pb-1.5 landscape-md:pb-1 landscape-lg:pb-1.5 landscape-sm:pb-1 dark:border-slate-700/70">
        <h2 className="min-w-0 text-[11px] font-bold leading-tight tracking-tight whitespace-nowrap text-slate-900 landscape-lg:text-[13px] landscape-sm:text-[11px] dark:text-slate-100">
          Yol Bilgisayarı
        </h2>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onSaveTrip}
            disabled={!canSave}
            aria-label="Sürüşü kaydet"
            className={`flex min-h-[26px] items-center justify-center rounded-md px-1 text-xs font-medium transition-colors hover:bg-slate-200/80 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 landscape-sm:min-h-[22px] dark:hover:bg-slate-800 whitespace-nowrap shrink-0 ${
              justSaved
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
            title={justSaved ? 'Sürüş kaydedildi' : 'Sürüşü geçmişe kaydet'}
          >
            <Save className="h-3.5 w-3.5 landscape-sm:h-3 landscape-sm:w-3" />
          </button>
          <button
            type="button"
            onClick={onResetTrip}
            aria-label="Sürüşü sıfırla"
            className="flex min-h-[26px] items-center justify-center rounded-md px-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/80 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 landscape-sm:min-h-[22px] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap shrink-0"
            title="Sürüş verilerini sıfırla"
          >
            <RotateCcw className="h-3.5 w-3.5 landscape-sm:h-3 landscape-sm:w-3" />
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-2 gap-1.5 landscape-lg:gap-2 landscape-sm:gap-1">
        <div className="wing-3d-well flex min-w-0 flex-col rounded-lg px-2 py-1.5 landscape-lg:px-2.5 landscape-lg:py-2 landscape-sm:px-1.5 landscape-sm:py-1">
          <span className="truncate text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Mesafe
          </span>
          <div className="mt-0.5 flex min-w-0 items-baseline gap-0.5 font-mono tabular-nums">
            <span className="wing-3d-value text-[15px] font-bold leading-tight whitespace-nowrap text-slate-950 landscape-lg:text-lg landscape-sm:text-[13px] dark:text-white">
              {distVal.toFixed(distVal >= 100 ? 1 : 2)}
            </span>
            <span className="shrink-0 text-[9px] text-slate-500 dark:text-slate-400">
              {dUnit}
            </span>
          </div>
        </div>

        <div className="wing-3d-well flex min-w-0 flex-col rounded-lg px-2 py-1.5 landscape-lg:px-2.5 landscape-lg:py-2 landscape-sm:px-1.5 landscape-sm:py-1">
          <span className="truncate text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Süre
          </span>
          <div className="wing-3d-value mt-0.5 font-mono text-[15px] font-bold leading-tight whitespace-nowrap text-slate-950 tabular-nums landscape-lg:text-lg landscape-sm:text-[13px] dark:text-white">
            {formatDuration(tripDurationSec)}
          </div>
        </div>

        <div className="wing-3d-well flex min-w-0 flex-col rounded-lg px-2 py-1.5 landscape-lg:px-2.5 landscape-lg:py-2 landscape-sm:px-1.5 landscape-sm:py-1">
          <span className="truncate text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Ort. Hız
          </span>
          <div className="mt-0.5 flex min-w-0 items-baseline gap-0.5 font-mono tabular-nums">
            <span className="wing-3d-value text-[15px] font-bold leading-tight whitespace-nowrap text-slate-950 landscape-lg:text-lg landscape-sm:text-[13px] dark:text-white">
              {avgVal}
            </span>
            <span className="shrink-0 text-[9px] text-slate-500 dark:text-slate-400">
              {sUnit}
            </span>
          </div>
        </div>

        <div className="wing-3d-well flex min-w-0 flex-col rounded-lg px-2 py-1.5 landscape-lg:px-2.5 landscape-lg:py-2 landscape-sm:px-1.5 landscape-sm:py-1">
          <span className="truncate text-[10px] text-slate-500 landscape-sm:text-[9px] dark:text-slate-400">
            Maks. Hız
          </span>
          <div className="mt-0.5 flex min-w-0 items-baseline gap-0.5 font-mono tabular-nums">
            <span className="wing-3d-value text-[15px] font-bold leading-tight whitespace-nowrap text-amber-600 landscape-lg:text-lg landscape-sm:text-[13px] dark:text-amber-400">
              {maxVal}
            </span>
            <span className="shrink-0 text-[9px] text-slate-500 dark:text-slate-400">
              {sUnit}
            </span>
          </div>
        </div>
      </div>

      <div className="wing-3d-well flex min-w-0 items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-500 landscape-md:px-2 landscape-sm:px-1.5 landscape-sm:py-1 landscape-sm:text-[9px] dark:text-slate-300/80">
        <span className="truncate">Toplam</span>
        <span className="wing-3d-value shrink-0 font-mono text-[11px] font-bold text-slate-800 tabular-nums landscape-lg:text-xs dark:text-slate-100">
          {odoVal.toFixed(1)} {dUnit}
        </span>
      </div>
    </section>
  );
};
