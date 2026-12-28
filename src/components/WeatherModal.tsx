import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Thermometer,
  Umbrella,
  Wind,
  X,
} from 'lucide-react';
import { GeoSearchResult, searchWeatherCities } from '../hooks/useWeather';
import { headingToTurkish, SpeedUnit, TempUnit } from '../types';
import {
  describeWeatherCode,
  formatTemp,
  formatTempShort,
  formatWind,
  getDrivingAdvisory,
  QUICK_CITIES,
  WeatherData,
  WeatherLocation,
} from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';

interface WeatherModalProps {
  open: boolean;
  onClose: () => void;
  weather: WeatherData | null;
  loading: boolean;
  locating: boolean;
  error: string | null;
  speedUnit: SpeedUnit;
  tempUnit: TempUnit;
  onChangeTempUnit: (unit: TempUnit) => void;
  onRefresh: () => void;
  onRequestLocation: () => void;
  onSelectCity: (city: WeatherLocation) => void;
}

export const WeatherModal: React.FC<WeatherModalProps> = ({
  open,
  onClose,
  weather,
  loading,
  locating,
  error,
  speedUnit,
  tempUnit,
  onChangeTempUnit,
  onRefresh,
  onRequestLocation,
  onSelectCity,
}) => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeoSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      setSearchError(null);
      searchWeatherCities(trimmed, controller.signal)
        .then((res) => {
          setSearchResults(res);
          if (res.length === 0) {
            setSearchError('Eşleşen şehir bulunamadı.');
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSearchError('Şehir araması şu anda yapılamıyor.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearching(false);
          }
        });
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  if (!open) return null;

  const meta = weather ? describeWeatherCode(weather.weatherCode, weather.isDay) : null;
  const advisory = weather ? getDrivingAdvisory(weather) : null;
  const updatedStr = weather
    ? new Date(weather.fetchedAtMs).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const windDir =
    weather?.windDirectionDeg !== null && weather?.windDirectionDeg !== undefined
      ? headingToTurkish(weather.windDirectionDeg)
      : null;

  const handlePickCity = (city: WeatherLocation) => {
    onSelectCity(city);
    setQuery('');
    setSearchResults([]);
    setSearchError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6 landscape-sm:items-center landscape-sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Hava durumu"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl landscape-sm:max-h-[94dvh] landscape-sm:max-w-4xl landscape-sm:rounded-2xl dark:border-slate-800 dark:bg-[#0d1016] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6 landscape-sm:px-4 landscape-sm:py-2.5 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-950 whitespace-nowrap landscape-sm:text-sm dark:text-white">
              Hava Durumu
            </h2>
            {weather && (
              <span className="flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{weather.location.name}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
              {(['c', 'f'] as TempUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onChangeTempUnit(u)}
                  aria-label={u === 'c' ? 'Santigrat derece' : 'Fahrenhayt derece'}
                  className={`min-h-[32px] min-w-[36px] rounded-md px-2 font-mono text-xs font-semibold transition-colors ${
                    tempUnit === u
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  °{u.toUpperCase()}
                </button>
              ))}
            </div>

            {weather && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                aria-label="Hava durumunu yenile"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:opacity-50 landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6 landscape-sm:gap-3.5 landscape-sm:px-4 landscape-sm:py-3.5">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {weather && meta && advisory ? (
            <>
              {/* Hero current weather */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/70">
                    <WeatherIcon kind={meta.icon} className="h-9 w-9" />
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-4xl font-bold tracking-tight text-slate-950 tabular-nums dark:text-white">
                        {formatTemp(weather.temperatureC, tempUnit)}
                      </span>
                      {weather.tempMaxC !== null && weather.tempMinC !== null && (
                        <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {formatTempShort(weather.tempMaxC, tempUnit)} /{' '}
                          {formatTempShort(weather.tempMinC, tempUnit)}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {meta.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {weather.location.name}
                      {weather.location.region ? `, ${weather.location.region}` : ''}
                      {updatedStr ? ` · Son güncelleme ${updatedStr}` : ''}
                    </span>
                  </div>
                </div>

                {/* Driving safety note */}
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:max-w-[270px] ${
                    advisory.level === 'warning'
                      ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                      : advisory.level === 'caution'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {advisory.level === 'normal' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold">{advisory.title}</span>
                    <span className="opacity-90 leading-snug">{advisory.detail}</span>
                  </div>
                </div>
              </div>

              {/* 4 Driving metrics */}
              <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-4 sm:grid-cols-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Thermometer className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Hissedilen</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatTemp(weather.apparentTempC, tempUnit)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Wind className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Rüzgar</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatWind(weather.windSpeedKmh, speedUnit)}
                      {windDir ? ` ${windDir}` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Droplets className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Nem</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      %{weather.humidityPct}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Umbrella className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Yağış Olas.</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      %{weather.precipitationProbPct}
                    </span>
                  </div>
                </div>
              </div>

              {/* Hourly forecast */}
              {weather.hourly.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Saatlik Tahmin
                    </span>
                    {weather.pressureHpa !== null && (
                      <span className="flex items-center gap-1 font-mono tabular-nums">
                        <Gauge className="h-3.5 w-3.5" />
                        {weather.pressureHpa} hPa
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {weather.hourly.map((item, idx) => {
                      const itemMeta = describeWeatherCode(item.weatherCode, item.isDay);
                      const hourLabel = idx === 0 ? 'Şimdi' : item.timeISO.slice(11, 16);
                      return (
                        <div
                          key={item.timeISO}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 ${
                            idx === 0
                              ? 'border-sky-500/40 bg-sky-500/10'
                              : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50'
                          }`}
                        >
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {hourLabel}
                          </span>
                          <WeatherIcon kind={itemMeta.icon} className="h-5 w-5" />
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
                            {formatTempShort(item.tempC, tempUnit)}
                          </span>
                          <span className="font-mono text-[10px] text-sky-600 tabular-nums dark:text-sky-400">
                            %{item.precipitationProbPct}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 px-5 py-7 text-center dark:border-slate-700">
              <WeatherIcon kind="partly-cloudy" className="h-9 w-9" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Canlı hava durumu için konum seçin
              </p>
              <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
                GPS konumunuzu kullanabilir veya aşağıdaki arama kutusundan şehir seçebilirsiniz.
              </p>
            </div>
          )}

          {/* Location selector */}
          <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onRequestLocation}
                disabled={locating || loading}
                className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
              >
                <LocateFixed className="h-4 w-4" />
                <span>{locating ? 'Konum alınıyor...' : 'Konumumu Kullan'}</span>
              </button>

              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Şehir ara (ör. Ankara, İzmir, Eskişehir)"
                  aria-label="Şehir ara"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            {searching && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Şehir aranıyor...</p>
            )}

            {searchError && !searching && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{searchError}</p>
            )}

            {searchResults.length > 0 && (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {searchResults.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() =>
                      handlePickCity({
                        name: city.name,
                        region: city.region ?? city.country,
                        latitude: city.latitude,
                        longitude: city.longitude,
                        source: 'manual',
                      })
                    }
                    className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-left text-xs transition-colors hover:border-sky-500/50 hover:bg-sky-500/5 dark:border-slate-800 dark:hover:bg-slate-900"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">{city.name}</span>
                    <span className="truncate text-slate-500 dark:text-slate-400">
                      {[city.region, city.country].filter(Boolean).join(', ')}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Hızlı Şehir Seçimi
              </span>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {QUICK_CITIES.map((city) => {
                  const isActive = weather?.location.name === city.name;
                  return (
                    <button
                      key={city.name}
                      type="button"
                      onClick={() => handlePickCity(city)}
                      className={`min-h-[38px] rounded-lg border px-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                        isActive
                          ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      {city.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
