import React, { useMemo, useState } from 'react';
import { ArrowLeft, Trash2, Navigation, Play, Square } from 'lucide-react';
import {
  ACCENT_PRESETS,
  AccentId,
  convertDistance,
  convertSpeed,
  distanceLabel,
  formatDuration,
  formatDurationLong,
  SpeedUnit,
  TelemetryState,
  TripRecord,
  unitLabel,
} from '../types';
import { SpeedProfileChart } from './SpeedProfileChart';

interface StatsScreenProps {
  trips: TripRecord[];
  telemetry: TelemetryState;
  unit: SpeedUnit;
  accent: AccentId;
  odometerKm: number;
  onBackToCockpit: () => void;
  onStartGPS: () => void;
  onStartDemo: () => void;
  onFinishCurrentTrip: () => void;
  onDeleteTrip: (id: string) => void;
  onClearTrips: () => void;
}

type SourceFilter = 'all' | 'gps' | 'demo';

export const StatsScreen: React.FC<StatsScreenProps> = ({
  trips,
  telemetry,
  unit,
  accent,
  odometerKm,
  onBackToCockpit,
  onStartGPS,
  onStartDemo,
  onFinishCurrentTrip,
  onDeleteTrip,
  onClearTrips,
}) => {
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const preset = ACCENT_PRESETS[accent];
  const dUnit = distanceLabel(unit);
  const sUnit = unitLabel(unit);

  const filteredTrips = useMemo(() => {
    if (filter === 'all') return trips;
    return trips.filter((t) => t.source === filter);
  }, [trips, filter]);

  const activeSelectedTrip = useMemo(() => {
    if (selectedId) {
      const found = filteredTrips.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return filteredTrips[0] ?? null;
  }, [filteredTrips, selectedId]);

  const totals = useMemo(() => {
    const distanceKm = filteredTrips.reduce((sum, t) => sum + t.distanceKm, 0);
    const durationSec = filteredTrips.reduce((sum, t) => sum + t.durationSec, 0);
    const maxSpeedKmh = filteredTrips.reduce((max, t) => Math.max(max, t.maxSpeedKmh), 0);
    const avgSpeedKmh = durationSec > 0 ? distanceKm / (durationSec / 3600) : 0;
    return {
      count: filteredTrips.length,
      distanceKm,
      durationSec,
      maxSpeedKmh,
      avgSpeedKmh,
    };
  }, [filteredTrips]);

  const hasCurrentTripData =
    telemetry.mode !== 'idle' ||
    telemetry.tripDistanceKm >= 0.01 ||
    telemetry.tripDurationSec >= 3;

  // Last 12 trips for chronological distance bar chart
  const recentBars = useMemo(() => {
    return [...filteredTrips].slice(0, 12).reverse();
  }, [filteredTrips]);
  const maxBarDist = useMemo(() => {
    const vals = recentBars.map((t) => convertDistance(t.distanceKm, unit));
    return Math.max(...vals, 0.5);
  }, [recentBars, unit]);

  return (
    <div className="safe-x mx-auto flex w-full max-w-[1320px] flex-1 flex-col gap-6 py-5 sm:px-6 lg:px-8 landscape-sm:gap-4 landscape-sm:py-3">
      {/* Screen Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 landscape-sm:gap-2 landscape-sm:pb-3 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToCockpit}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kadrana Dön</span>
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
              Sürüş İstatistikleri
            </h1>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {totals.count} yolculuk · Toplam sayaç {convertDistance(odometerKm, unit).toFixed(1)} {dUnit}
            </p>
          </div>
        </div>

        {/* Source filter segmented control */}
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/75 p-1 dark:bg-slate-900">
          {(
            [
              { id: 'all', label: 'Tümü' },
              { id: 'gps', label: 'GPS' },
              { id: 'demo', label: 'Demo' },
            ] as Array<{ id: SourceFilter; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                filter === item.id
                  ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active / current unsaved trip strip */}
      {hasCurrentTripData && (
        <section
          aria-label="Aktif yolculuk"
          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#0b0e14]"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">
                {telemetry.mode === 'gps'
                  ? 'Devam Eden GPS Yolculuğu'
                  : telemetry.mode === 'demo'
                    ? 'Devam Eden Demo Sürüşü'
                    : 'Kaydedilmemiş Son Yolculuk'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Anlık hız {Math.round(convertSpeed(telemetry.speedKmh, unit))} {sUnit}</span>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-sm tabular-nums sm:flex sm:flex-wrap sm:items-baseline">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Mesafe: </span>
                <strong className="text-slate-950 dark:text-white">
                  {convertDistance(telemetry.tripDistanceKm, unit).toFixed(2)} {dUnit}
                </strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Süre: </span>
                <strong className="text-slate-950 dark:text-white">
                  {formatDuration(telemetry.tripDurationSec)}
                </strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Ort: </span>
                <strong className="text-slate-950 dark:text-white">
                  {Math.round(convertSpeed(telemetry.avgSpeedKmh, unit))} {sUnit}
                </strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Maks: </span>
                <strong className="text-amber-600 dark:text-amber-400">
                  {Math.round(convertSpeed(telemetry.maxSpeedKmh, unit))} {sUnit}
                </strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onFinishCurrentTrip}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
          >
            <Square className="h-4 w-4 fill-current" />
            <span>{telemetry.mode !== 'idle' ? 'Yolculuğu Bitir' : 'Özeti Aç ve Kaydet'}</span>
          </button>
        </section>
      )}

      {/* Lifetime KPI summary row */}
      <section
        aria-label="Genel toplam istatistikler"
        className="grid grid-cols-2 gap-4 landscape:grid-cols-4 landscape-sm:gap-3 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 landscape-sm:p-3.5 dark:border-slate-800 dark:bg-[#0b0e14]">
          <span className="text-xs text-slate-500 dark:text-slate-400">Toplam Mesafe</span>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums landscape-sm:mt-1">
            <span className="text-3xl font-bold text-slate-950 landscape-sm:text-2xl dark:text-white">
              {convertDistance(totals.distanceKm, unit).toFixed(
                convertDistance(totals.distanceKm, unit) >= 100 ? 1 : 2,
              )}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{dUnit}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 landscape-sm:p-3.5 dark:border-slate-800 dark:bg-[#0b0e14]">
          <span className="text-xs text-slate-500 dark:text-slate-400">Toplam Süre</span>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-950 tabular-nums landscape-sm:mt-1 landscape-sm:text-2xl dark:text-white">
            {formatDurationLong(totals.durationSec)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 landscape-sm:p-3.5 dark:border-slate-800 dark:bg-[#0b0e14]">
          <span className="text-xs text-slate-500 dark:text-slate-400">Ortalama Hız</span>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums landscape-sm:mt-1">
            <span className="text-3xl font-bold text-slate-950 landscape-sm:text-2xl dark:text-white">
              {Math.round(convertSpeed(totals.avgSpeedKmh, unit))}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{sUnit}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 landscape-sm:p-3.5 dark:border-slate-800 dark:bg-[#0b0e14]">
          <span className="text-xs text-slate-500 dark:text-slate-400">En Yüksek Hız</span>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums landscape-sm:mt-1">
            <span className="text-3xl font-bold text-amber-600 landscape-sm:text-2xl dark:text-amber-400">
              {Math.round(convertSpeed(totals.maxSpeedKmh, unit))}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{sUnit}</span>
          </div>
        </div>
      </section>

      {/* Main Content: Empty state or Chart + History */}
      {filteredTrips.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-[#0b0e14]">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            {filter === 'all'
              ? 'Henüz tamamlanmış yolculuk kaydı yok'
              : `${filter === 'gps' ? 'GPS' : 'Demo'} sürüş kaydı bulunamadı`}
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Bir yolculuk başlatıp bitirdiğinizde süre, ortalama hız, maksimum hız, mesafe ve hız grafiği otomatik olarak burada listelenir.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                onStartGPS();
                onBackToCockpit();
              }}
              className="flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
            >
              <Navigation className="h-4 w-4" />
              <span>GPS Başlat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onStartDemo();
                onBackToCockpit();
              }}
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Play className="h-4 w-4" />
              <span>Demo Sürüş</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 landscape:grid-cols-[1.15fr_1fr] landscape-sm:gap-4 lg:grid-cols-[1.2fr_1fr]">
          {/* Left column: Selected Trip Detail + Recent Distances */}
          <div className="flex flex-col gap-6">
            {activeSelectedTrip && (
              <section
                aria-label="Seçili yolculuk detayı"
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0b0e14]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                      Seçili Yolculuk Hız Profili
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {new Date(activeSelectedTrip.dateISO).toLocaleDateString('tr-TR', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {activeSelectedTrip.source === 'gps' ? 'GPS' : 'Demo'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-slate-700 dark:text-slate-200">
                      {convertDistance(activeSelectedTrip.distanceKm, unit).toFixed(2)} {dUnit}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-700 dark:text-slate-200">
                      {formatDurationLong(activeSelectedTrip.durationSec)}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <SpeedProfileChart
                    samples={activeSelectedTrip.samples ?? []}
                    unit={unit}
                    accent={accent}
                    speedLimitKmh={activeSelectedTrip.speedLimitKmh ?? 0}
                    height={185}
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-4 border-t border-slate-200 pt-3 text-xs tabular-nums dark:border-slate-800">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Ortalama</span>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-slate-950 dark:text-white">
                      {Math.round(convertSpeed(activeSelectedTrip.avgSpeedKmh, unit))} {sUnit}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Maksimum</span>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-amber-600 dark:text-amber-400">
                      {Math.round(convertSpeed(activeSelectedTrip.maxSpeedKmh, unit))} {sUnit}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Hareket Süresi</span>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-slate-950 dark:text-white">
                      {formatDuration(
                        activeSelectedTrip.movingDurationSec ?? activeSelectedTrip.durationSec,
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Distance comparison bars for recent trips */}
            <section
              aria-label="Son yolculuk mesafeleri"
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0b0e14]"
            >
              <div className="flex items-center justify-between pb-4">
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Son Yolculuk Mesafeleri
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Karşılaştırmak için çubuğa dokunun
                </span>
              </div>

              <div className="flex h-36 items-end gap-2">
                {recentBars.map((t) => {
                  const val = convertDistance(t.distanceKm, unit);
                  const pct = Math.max(8, Math.round((val / maxBarDist) * 100));
                  const isSel = activeSelectedTrip?.id === t.id;
                  const shortDate = new Date(t.dateISO).toLocaleDateString('tr-TR', {
                    day: '2-digit',
                    month: '2-digit',
                  });
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      title={`${shortDate}: ${val.toFixed(2)} ${dUnit}`}
                      className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
                    >
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-400">
                        {val.toFixed(val >= 10 ? 0 : 1)}
                      </span>
                      <div
                        className="w-full max-w-[38px] rounded-t-md transition-colors duration-150"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: isSel ? preset.primary : undefined,
                        }}
                      >
                        {!isSel && (
                          <div className="h-full w-full rounded-t-md bg-slate-300/80 transition-colors group-hover:bg-slate-400 dark:bg-slate-800 dark:group-hover:bg-slate-700" />
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                        {shortDate}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right column: Trip history list */}
          <section
            aria-label="Yolculuk geçmişi"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0b0e14]"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Yolculuk Geçmişi
              </h2>
              <button
                type="button"
                onClick={onClearTrips}
                className="text-xs font-medium text-red-500 hover:underline whitespace-nowrap shrink-0"
              >
                Tümünü Sil
              </button>
            </div>

            <div className="divide-y divide-slate-200 overflow-y-auto max-h-[500px] dark:divide-slate-800">
              {filteredTrips.map((trip) => {
                const isSel = activeSelectedTrip?.id === trip.id;
                const d = new Date(trip.dateISO);
                const dateStr = d.toLocaleDateString('tr-TR', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={trip.id}
                    className={`flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors ${
                      isSel ? 'bg-slate-100/90 dark:bg-slate-900/90' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(trip.id)}
                      className="flex flex-1 flex-col gap-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {dateStr}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{trip.source === 'gps' ? 'GPS' : 'Demo'}</span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 font-mono text-sm tabular-nums">
                        <span className="font-semibold text-slate-950 dark:text-white">
                          {convertDistance(trip.distanceKm, unit).toFixed(2)} {dUnit}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {formatDuration(trip.durationSec)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          Ort {Math.round(convertSpeed(trip.avgSpeedKmh, unit))}
                        </span>
                        <span className="text-amber-600 dark:text-amber-400">
                          Maks {Math.round(convertSpeed(trip.maxSpeedKmh, unit))}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip.id)}
                      aria-label="Yolculuğu sil"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-red-500 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
