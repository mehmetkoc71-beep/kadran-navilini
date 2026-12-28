import React from 'react';
import { BarChart3, Check, X } from 'lucide-react';
import {
  AccentId,
  convertDistance,
  convertSpeed,
  distanceLabel,
  formatDurationLong,
  SpeedUnit,
  TripSummaryDraft,
  unitLabel,
} from '../types';
import { SpeedProfileChart } from './SpeedProfileChart';

interface TripSummaryModalProps {
  draft: TripSummaryDraft | null;
  unit: SpeedUnit;
  accent: AccentId;
  onSaveAndClose: () => void;
  onSaveAndOpenStats: () => void;
  onDismiss: () => void;
}

export const TripSummaryModal: React.FC<TripSummaryModalProps> = ({
  draft,
  unit,
  accent,
  onSaveAndClose,
  onSaveAndOpenStats,
  onDismiss,
}) => {
  if (!draft) return null;

  const distVal = convertDistance(draft.distanceKm, unit);
  const avgVal = Math.round(convertSpeed(draft.avgSpeedKmh, unit));
  const maxVal = Math.round(convertSpeed(draft.maxSpeedKmh, unit));
  const dUnit = distanceLabel(unit);
  const sUnit = unitLabel(unit);
  const startTime = new Date(draft.startedAtISO).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTime = new Date(draft.endedAtISO).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const movingPct =
    draft.durationSec > 0
      ? Math.min(100, Math.round((draft.movingDurationSec / draft.durationSec) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-6 landscape-sm:items-center landscape-sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Yolculuk özeti"
      onClick={onDismiss}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl landscape-sm:max-h-[94dvh] landscape-sm:max-w-4xl landscape-sm:rounded-2xl dark:border-slate-800 dark:bg-[#0d1016] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6 landscape-sm:items-center landscape-sm:px-4 landscape-sm:py-2.5 dark:border-slate-800">
          <div className="landscape-sm:flex landscape-sm:items-baseline landscape-sm:gap-3">
            <h2 className="text-lg font-bold tracking-tight text-slate-950 landscape-sm:text-base dark:text-white">
              Yolculuk Özeti
            </h2>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums landscape-sm:mt-0 dark:text-slate-400">
              <span>{draft.source === 'gps' ? 'GPS Kaydı' : 'Demo Sürüş'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {startTime} – {endTime}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Kapat"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-950 landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 landscape-sm:px-4 landscape-sm:py-3">
          <div className="grid grid-cols-1 gap-5 landscape-sm:grid-cols-[0.95fr_1.15fr] landscape-sm:items-center landscape-sm:gap-4">
            <div className="flex flex-col">
              {/* Primary 4 KPI stats */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 landscape-sm:grid-cols-2 landscape-sm:gap-x-4 landscape-sm:gap-y-3">
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Toplam Mesafe</span>
                  <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums landscape-sm:mt-0.5">
                    <span className="text-2xl font-bold text-slate-950 landscape-sm:text-xl dark:text-white">
                      {distVal.toFixed(distVal >= 100 ? 1 : 2)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{dUnit}</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Yolculuk Süresi</span>
                  <span className="mt-1 font-mono text-2xl font-bold text-slate-950 tabular-nums landscape-sm:mt-0.5 landscape-sm:text-xl dark:text-white">
                    {formatDurationLong(draft.durationSec)}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Ortalama Hız</span>
                  <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums landscape-sm:mt-0.5">
                    <span className="text-2xl font-bold text-slate-950 landscape-sm:text-xl dark:text-white">
                      {avgVal}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{sUnit}</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Maksimum Hız</span>
                  <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums landscape-sm:mt-0.5">
                    <span className="text-2xl font-bold text-amber-600 landscape-sm:text-xl dark:text-amber-400">
                      {maxVal}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{sUnit}</span>
                  </div>
                </div>
              </div>

              {/* Secondary metrics line */}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-200 py-3 text-xs text-slate-600 tabular-nums landscape-sm:mt-3 landscape-sm:py-2 dark:border-slate-800 dark:text-slate-300">
                <span>
                  Hareket Süresi:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {formatDurationLong(draft.movingDurationSec)} (%{movingPct})
                  </strong>
                </span>
                {draft.speedLimitKmh > 0 && (
                  <span>
                    Limit Aşımı:{' '}
                    <strong
                      className={`font-mono ${
                        draft.overLimitSec > 0 ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {draft.overLimitSec > 0 ? formatDurationLong(draft.overLimitSec) : 'Yok'}
                    </strong>
                  </span>
                )}
              </div>
            </div>

            {/* Trip speed profile graph */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-slate-500 landscape-sm:mb-1 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Hız Profili
                </span>
                <span>
                  Birim: {sUnit} · Sarı nokta: Maks. hız
                </span>
              </div>
              <SpeedProfileChart
                samples={draft.samples}
                unit={unit}
                accent={accent}
                speedLimitKmh={draft.speedLimitKmh}
                height={155}
              />
            </div>
          </div>
        </div>

        {/* Action footer */}
        <div className="grid grid-cols-1 gap-2 border-t border-slate-200 px-5 py-4 sm:grid-cols-3 sm:px-6 landscape-sm:grid-cols-3 landscape-sm:px-4 landscape-sm:py-2.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onSaveAndClose}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:order-3 landscape-sm:order-3 landscape-sm:min-h-[40px] landscape-sm:text-xs whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4" />
            <span>Kaydet ve Kapat</span>
          </button>

          <button
            type="button"
            onClick={onSaveAndOpenStats}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:order-2 landscape-sm:order-2 landscape-sm:min-h-[40px] landscape-sm:text-xs whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <BarChart3 className="h-4 w-4" />
            <span>Kaydet ve İstatistikler</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="flex min-h-[48px] items-center justify-center rounded-xl px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:order-1 landscape-sm:order-1 landscape-sm:min-h-[40px] landscape-sm:text-xs whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            Kaydetmeden Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
