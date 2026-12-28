import React, { useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  X,
  Trash2,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  RotateCcw,
  Navigation,
  MonitorSmartphone,
  Keyboard,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Route,
  RefreshCw,
  Play,
  Download,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  AccentId,
  CockpitSettings,
  convertDistance,
  convertSpeed,
  DARK_BG_ORDER,
  DARK_BG_PRESETS,
  distanceLabel,
  formatDuration,
  GaugeStyle,
  SpeedUnit,
  TempUnit,
  TripRecord,
  unitLabel,
} from '../types';
import { LicensePlateBadge } from './LicensePlateBadge';
import { detectVehicleEnvironment } from '../utils/carControls';
import { formatRoadFullLabel, RoadSpeedLimitResult } from '../utils/roadSpeedLimit';
import {
  ENGINE_SOUND_PROFILE_ORDER,
  ENGINE_SOUND_PROFILES,
  EngineSoundProfile,
} from '../utils/engineSound';
import {
  buildStudioWavFilename,
  renderEngineStudioWav,
  triggerBlobDownload,
} from '../utils/studioWav';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: CockpitSettings;
  onUpdateSettings: (patch: Partial<CockpitSettings>) => void;
  trips: TripRecord[];
  onDeleteTrip: (id: string) => void;
  onClearTrips: () => void;
  odometerKm: number;
  onResetOdometer: () => void;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  isOnline: boolean;
  roadLimit: RoadSpeedLimitResult | null;
  roadLimitLoading: boolean;
  roadLimitError: string | null;
  effectiveSpeedLimitKmh: number;
  onRefreshRoadLimit: () => void;
  onPreviewEngineSound: (profile: EngineSoundProfile) => void;
}

type SheetTab = 'gauge' | 'history' | 'android';

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  trips,
  onDeleteTrip,
  onClearTrips,
  odometerKm,
  onResetOdometer,
  wakeLockSupported,
  wakeLockActive,
  isOnline,
  roadLimit,
  roadLimitLoading,
  roadLimitError,
  effectiveSpeedLimitKmh,
  onRefreshRoadLimit,
  onPreviewEngineSound,
}) => {
  const [tab, setTab] = useState<SheetTab>('gauge');
  const [exportingWav, setExportingWav] = useState(false);

  const handleExportWav = async () => {
    if (exportingWav) return;
    setExportingWav(true);
    try {
      const blob = await renderEngineStudioWav(
        settings.engineSoundProfile,
        settings.engineSoundVolume,
      );
      triggerBlobDownload(blob, buildStudioWavFilename(settings.engineSoundProfile));
    } catch {
      // OfflineAudioContext unavailable or cancelled
    } finally {
      setExportingWav(false);
    }
  };

  const envHints = useMemo(() => {
    if (typeof window === 'undefined') {
      return { isAndroid: false, isAutomotiveBrowser: false, isStandalone: false };
    }
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    return detectVehicleEnvironment(window.navigator.userAgent, isStandalone);
  }, []);

  const gpsSupported =
    Capacitor.isNativePlatform() ||
    (typeof navigator !== 'undefined' && 'geolocation' in navigator);

  if (!open) return null;

  const limitDisplay =
    effectiveSpeedLimitKmh > 0
      ? `${Math.round(convertSpeed(effectiveSpeedLimitKmh, settings.unit))} ${unitLabel(settings.unit)}`
      : 'Kapalı';

  const roadSourceLabel = roadLimit
    ? roadLimit.source === 'osm-tag'
      ? 'Harita verisi'
      : roadLimit.source === 'demo'
        ? 'Demo sürüş'
        : 'Yol sınıfı varsayılanı'
    : null;
  const activeRoadFullLabel = formatRoadFullLabel(roadLimit);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-6 landscape-sm:items-center landscape-sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Kadran ayarları"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl landscape-sm:max-h-[94dvh] landscape-sm:max-w-3xl landscape-sm:rounded-2xl dark:border-slate-800 dark:bg-[#0d1016] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 landscape-sm:px-4 landscape-sm:py-2.5 dark:border-slate-800">
          <h2 className="text-base font-semibold tracking-tight landscape-sm:text-sm">Ayarlar ve Kurulum</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="border-b border-slate-200 px-5 py-3 landscape-sm:px-4 landscape-sm:py-2 dark:border-slate-800">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            {(
              [
                { id: 'gauge', label: 'Kadran' },
                { id: 'history', label: `Geçmiş (${trips.length})` },
                { id: 'android', label: 'Android Auto' },
              ] as Array<{ id: SheetTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 landscape-sm:min-h-[34px] sm:text-sm ${
                  tab === item.id
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 landscape-sm:px-4 landscape-sm:py-3.5">
          {tab === 'gauge' && (
            <div className="flex flex-col gap-6">
              {/* Vehicle License Plate */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="license-plate-input"
                    className="text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    Araç Plakası
                  </label>
                  {settings.licensePlate.trim() && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ licensePlate: '' })}
                      className="text-xs font-medium text-slate-500 hover:text-red-500 dark:text-slate-400"
                    >
                      Temizle
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    id="license-plate-input"
                    type="text"
                    maxLength={14}
                    value={settings.licensePlate}
                    onChange={(e) =>
                      onUpdateSettings({
                        licensePlate: e.target.value
                          .toLocaleUpperCase('tr-TR')
                          .replace(/\s{2,}/g, ' '),
                      })
                    }
                    placeholder="01 CLS 79"
                    className="min-h-[46px] min-w-[160px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold tracking-wider text-slate-950 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                  />
                  {settings.licensePlate.trim() ? (
                    <LicensePlateBadge plate={settings.licensePlate} size="sm" />
                  ) : (
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      Kadranın sağında görünür
                    </span>
                  )}
                </div>
              </div>

              {/* Gauge style */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Kadran Tipi
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: 'arc', label: 'Dijital Yay', hint: 'Klasik 3D' },
                      { id: 'twin', label: 'Hız + Devir', hint: '20× devir + rölanti' },
                      { id: 'viper', label: 'Viper V10 3D', hint: 'Karbon + LED devir' },
                      { id: 'mustang', label: 'Mach 1 Klasik', hint: 'Krom çift ibre' },
                      { id: 'apex', label: 'Apex F1 3D', hint: 'Yay LED + devir' },
                      { id: 'porsche', label: 'GT3 Kalkan', hint: '3 halkalı devir' },
                      { id: 'turbine', label: 'Türbin Jet', hint: 'Çift kanat devir' },
                      { id: 'chronograph', label: 'Kronograf 3D', hint: 'Yan yana titanyum' },
                      { id: 'binnacle', label: 'GT Çift Pod 3D', hint: 'Yan yana karbon' },
                      { id: 'navcockpit', label: 'Navigasyon 3D', hint: 'Devir · Hız · Harita' },
                      { id: 'hud', label: 'Minimal HUD', hint: 'Sade dijital' },
                    ] as Array<{ id: GaugeStyle; label: string; hint: string }>
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      data-testid={`gauge-option-${g.id}`}
                      onClick={() => onUpdateSettings({ gaugeStyle: g.id })}
                      className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-3 py-1.5 text-center transition-colors ${
                        settings.gaugeStyle === g.id
                          ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight sm:text-sm">
                        {g.label}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium leading-tight opacity-75">
                        {g.hint}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Unit, Temp Unit & Theme */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Hız Birimi
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['kmh', 'mph'] as SpeedUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => onUpdateSettings({ unit: u })}
                        className={`min-h-[46px] rounded-xl border text-sm font-semibold transition-colors ${
                          settings.unit === u
                            ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                        }`}
                      >
                        {u === 'kmh' ? 'km/s' : 'mph'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Sıcaklık Birimi
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['c', 'f'] as TempUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => onUpdateSettings({ tempUnit: u })}
                        className={`min-h-[46px] rounded-xl border font-mono text-sm font-semibold transition-colors ${
                          settings.tempUnit === u
                            ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                        }`}
                      >
                        °{u.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Ekran Teması
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'dark' })}
                      className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                        settings.theme === 'dark'
                          ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <Moon className="h-4 w-4" />
                      <span>Gece</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'light' })}
                      className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                        settings.theme === 'light'
                          ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <Sun className="h-4 w-4" />
                      <span>Gündüz</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Accent colors */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Vurgu Rengi
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(ACCENT_PRESETS) as AccentId[]).map((id) => {
                    const p = ACCENT_PRESETS[id];
                    const active = settings.accent === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdateSettings({ accent: id })}
                        className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'border-slate-900 bg-slate-100 text-slate-950 dark:border-white dark:bg-slate-800 dark:text-white'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: p.primary,
                            boxShadow: p.isNeon ? `0 0 8px ${p.primary}` : undefined,
                          }}
                        />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dark background presets */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Arka Plan (Gece)
                  </span>
                  {settings.theme !== 'dark' && (
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      Seçince gece moduna geçer
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DARK_BG_ORDER.map((id) => {
                    const bg = DARK_BG_PRESETS[id];
                    const active = settings.darkBg === id && settings.theme === 'dark';
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`dark-bg-option-${id}`}
                        onClick={() => onUpdateSettings({ darkBg: id, theme: 'dark' })}
                        className={`flex min-h-[48px] items-center justify-start gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          active
                            ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 rounded-md border border-white/25 shadow-inner"
                          style={{ background: bg.preview }}
                        />
                        <span className="truncate">{bg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Speed limit slider & automatic road-based limit */}
              <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Hız Limiti Uyarısı
                  </span>
                  <span className="font-mono text-sm font-semibold text-red-500 tabular-nums">
                    {limitDisplay}
                    {settings.autoSpeedLimit && roadLimit ? ' · Oto' : ''}
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="auto-speed-limit-toggle"
                  onClick={() => onUpdateSettings({ autoSpeedLimit: !settings.autoSpeedLimit })}
                  className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    settings.autoSpeedLimit
                      ? 'border-sky-500/70 bg-sky-500/10 hover:bg-sky-500/15'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Route
                      className={`h-5 w-5 shrink-0 ${
                        settings.autoSpeedLimit ? 'text-sky-500' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Yola Göre Otomatik Hız Limiti
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        OpenStreetMap yol verisi ve Türkiye trafik kurallarıyla güncellenir
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold shrink-0 ${
                      settings.autoSpeedLimit
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {settings.autoSpeedLimit ? 'Açık' : 'Kapalı'}
                  </span>
                </button>

                {settings.autoSpeedLimit && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs dark:border-slate-800/80 dark:bg-slate-900/60">
                    <div className="min-w-0">
                      {activeRoadFullLabel && roadLimit ? (
                        <>
                          <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {activeRoadFullLabel} ·{' '}
                            <span className="font-mono font-bold text-red-500 tabular-nums">
                              {Math.round(convertSpeed(roadLimit.limitKmh, settings.unit))}{' '}
                              {unitLabel(settings.unit)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Kaynak: {roadSourceLabel}
                          </div>
                        </>
                      ) : (
                        <div className="text-slate-600 dark:text-slate-400">
                          {roadLimitLoading
                            ? 'Yol hız limiti alınıyor…'
                            : roadLimitError
                              ? roadLimitError
                              : 'GPS veya Demo sürüş başlatıldığında aktif yol limiti görünür.'}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshRoadLimit}
                      aria-label="Yol hız limitini yenile"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${roadLimitLoading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Yandex Navigasyon web uygulamalarına canlı hız limiti verisi paylaşmaz; bunun yerine OpenStreetMap yol verisi ve Türkiye trafik kuralları kullanılır. Manuel değişiklik otomatik modu kapatır.
                </p>

                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Manuel Hız Limiti</span>
                    <span className="font-mono tabular-nums">
                      {settings.speedLimitKmh > 0
                        ? `${Math.round(convertSpeed(settings.speedLimitKmh, settings.unit))} ${unitLabel(settings.unit)}`
                        : 'Kapalı'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    step={5}
                    value={settings.speedLimitKmh}
                    onChange={(e) =>
                      onUpdateSettings({
                        speedLimitKmh: Number(e.target.value),
                        autoSpeedLimit: false,
                      })
                    }
                    className="cockpit-range w-full bg-slate-200 text-red-500 dark:bg-slate-800"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-slate-500">
                    <span>Kapalı</span>
                    <span>50</span>
                    <span>90</span>
                    <span>120</span>
                    <span>180 km/s</span>
                  </div>
                </div>
              </div>

              {/* Audio Alert + Max Scale + Calibration */}
              <div className="flex flex-col gap-4 border-t border-slate-200 pt-5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ audioAlert: !settings.audioAlert })}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 px-4 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    {settings.audioAlert ? (
                      <Volume2 className="h-5 w-5 text-sky-500" />
                    ) : (
                      <VolumeX className="h-5 w-5 text-slate-400" />
                    )}
                    <div>
                      <div className="text-sm font-medium">Sesli Hız Limiti Uyarısı</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Limit aşıldığında yumuşak ikili uyarı sesi çalar
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {settings.audioAlert ? 'Açık' : 'Kapalı'}
                  </span>
                </button>

                <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid="engine-sound-toggle"
                    onClick={() => onUpdateSettings({ engineSound: !settings.engineSound })}
                    className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <div className="flex items-center gap-3">
                      {settings.engineSound ? (
                        <Volume2 className="h-5 w-5 shrink-0 text-amber-500" />
                      ) : (
                        <VolumeX className="h-5 w-5 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <div className="text-sm font-medium">Yarış Motor Sesi</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          48 kHz · 24-bit stüdyo kalitesi; yumuşak vites geçişi ve 220 km/s maksimum ses
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700 shrink-0 dark:text-slate-300">
                      {settings.engineSound ? 'Açık' : 'Kapalı'}
                    </span>
                  </button>

                  {settings.engineSound && (
                    <div className="flex flex-col gap-3 pt-1">
                      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Motor sesi tipi">
                        {ENGINE_SOUND_PROFILE_ORDER.map((id) => {
                          const p = ENGINE_SOUND_PROFILES[id];
                          const active = settings.engineSoundProfile === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              data-testid={`engine-profile-${id}`}
                              onClick={() => {
                                onUpdateSettings({ engineSoundProfile: id });
                                onPreviewEngineSound(id);
                              }}
                              className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-3 py-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                                active
                                  ? 'border-amber-500 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900'
                              }`}
                            >
                              <span className="text-xs font-semibold leading-tight sm:text-sm">
                                {p.label}
                              </span>
                              <span className="mt-0.5 text-[10px] font-medium leading-tight opacity-75">
                                {p.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-2.5">
                        <span className="shrink-0 text-[11px] text-slate-500 sm:w-16 dark:text-slate-400">
                          Ses düzeyi
                        </span>
                        <input
                          type="range"
                          aria-label="Motor sesi düzeyi"
                          min={10}
                          max={100}
                          step={5}
                          value={Math.round(settings.engineSoundVolume * 100)}
                          onChange={(e) =>
                            onUpdateSettings({ engineSoundVolume: Number(e.target.value) / 100 })
                          }
                          className="cockpit-range min-w-[80px] flex-1 bg-slate-200 text-amber-500 dark:bg-slate-800"
                        />
                        <span className="w-8 shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-slate-700 sm:w-9 dark:text-slate-300">
                          {Math.round(settings.engineSoundVolume * 100)}%
                        </span>
                        <button
                          type="button"
                          data-testid="engine-sound-preview"
                          onClick={() => onPreviewEngineSound(settings.engineSoundProfile)}
                          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-amber-300"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Dinle</span>
                        </button>
                        <button
                          type="button"
                          data-testid="engine-sound-export-wav"
                          disabled={exportingWav}
                          onClick={handleExportWav}
                          title="48 kHz / 24-bit kayıpsız stereo WAV indir"
                          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-sky-500/50 bg-sky-500/10 px-2.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-500/20 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-300"
                        >
                          <Download className="h-3 w-3" />
                          <span>{exportingWav ? 'Hazırlanıyor…' : 'WAV'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      Maksimum Kadran Ölçeği
                    </span>
                    <div className="flex gap-1.5">
                      {[180, 220, 260].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ maxScaleKmh: val })}
                          className={`min-h-[38px] rounded-lg border px-3 font-mono text-xs font-semibold transition-colors ${
                            settings.maxScaleKmh === val
                              ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                              : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      GPS Hız Kalibrasyonu
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {settings.calibrationPct > 0 ? `+${settings.calibrationPct}%` : `${settings.calibrationPct}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.5}
                    value={settings.calibrationPct}
                    onChange={(e) => onUpdateSettings({ calibrationPct: Number(e.target.value) })}
                    className="cockpit-range w-full bg-slate-200 text-sky-500 dark:bg-slate-800"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Araç göstergesiyle eşitlemek için ince ayar yapın.
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div>
                    <div className="text-sm font-medium">Toplam Kilometre</div>
                    <div className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {convertDistance(odometerKm, settings.unit).toFixed(1)} {distanceLabel(settings.unit)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onResetOdometer}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Sıfırla</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="flex flex-col gap-4">
              {trips.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Henüz kaydedilmiş sürüş yok. Yol bilgisayarı bölümündeki <strong>Kaydet</strong> düğmesini kullanarak sürüşlerinizi saklayabilirsiniz.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Bu cihazda saklanan son {trips.length} sürüş
                    </span>
                    <button
                      type="button"
                      onClick={onClearTrips}
                      className="text-xs font-medium text-red-500 hover:underline"
                    >
                      Tümünü Temizle
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {trips.map((trip) => {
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
                          className="flex items-center justify-between gap-3 py-3.5"
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span>{dateStr}</span>
                              <span aria-hidden="true">·</span>
                              <span>{trip.source === 'gps' ? 'GPS' : 'Demo'}</span>
                            </div>
                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-sm tabular-nums">
                              <span className="font-semibold text-slate-950 dark:text-white">
                                {convertDistance(trip.distanceKm, settings.unit).toFixed(2)}{' '}
                                {distanceLabel(settings.unit)}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {formatDuration(trip.durationSec)}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                Ort {Math.round(convertSpeed(trip.avgSpeedKmh, settings.unit))}
                              </span>
                              <span className="text-amber-600 dark:text-amber-400">
                                Maks {Math.round(convertSpeed(trip.maxSpeedKmh, settings.unit))}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDeleteTrip(trip.id)}
                            aria-label="Sürüş kaydını sil"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-500 dark:hover:bg-slate-900"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'android' && (
            <div className="flex flex-col gap-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {/* Quick Car Mode Toggles */}
              <div className="flex flex-col gap-2.5">
                <h3 className="font-semibold text-slate-950 dark:text-white">
                  Araç Başlangıç Ayarları
                </h3>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoStartGps: !settings.autoStartGps })}
                  className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Navigation
                      className={`h-5 w-5 shrink-0 ${
                        settings.autoStartGps ? 'text-sky-500' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Açılışta GPS’i Otomatik Başlat
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Araç ekranında açıldığında dokunmadan canlı ölçüm başlar
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold shrink-0 ${
                      settings.autoStartGps ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500'
                    }`}
                  >
                    {settings.autoStartGps ? 'Açık' : 'Kapalı'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ keepScreenAwake: !settings.keepScreenAwake })}
                  className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <MonitorSmartphone
                      className={`h-5 w-5 shrink-0 ${
                        settings.keepScreenAwake ? 'text-sky-500' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Ekranı Sürekli Açık Tut
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Bekleme modunda bile ekranın kararmasını engeller
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold shrink-0 ${
                      settings.keepScreenAwake ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500'
                    }`}
                  >
                    {settings.keepScreenAwake ? 'Açık' : 'Kapalı'}
                  </span>
                </button>
              </div>

              {/* PWA Install */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="font-semibold text-slate-950 dark:text-white">
                  Uygulamayı Cihaza Kur (Çevrimdışı PWA)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Android Automotive tarayıcısı, araç içi Android multimedya veya telefon için tam ekran ve çevrimdışı kurulum.
                </p>
                <div className="mt-3">
                  <PWAInstallButton />
                </div>
              </div>

              {/* Real Device Readiness Checklist */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="font-semibold text-slate-950 dark:text-white">
                  Cihaz Hazırlık Durumu
                </h3>
                <div className="mt-2.5 divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-slate-600 dark:text-slate-400">GPS Konum Servisi</span>
                    <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                      {gpsSupported ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      {gpsSupported ? 'Destekleniyor' : 'Bulunamadı'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-slate-600 dark:text-slate-400">Ekran Uyku Koruması (Wake Lock)</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {wakeLockSupported
                        ? wakeLockActive
                          ? 'Etkin'
                          : 'Hazır'
                        : 'Desteklenmiyor'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-slate-600 dark:text-slate-400">Bağlantı ve Çevrimdışı Önbellek</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {isOnline ? 'Çevrimiçi' : 'Çevrimdışı mod'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-slate-600 dark:text-slate-400">Çalışma Ortamı</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {envHints.isAutomotiveBrowser
                        ? 'Araç tarayıcısı'
                        : envHints.isStandalone
                          ? 'Kurulu uygulama'
                          : envHints.isAndroid
                            ? 'Android tarayıcı'
                            : 'Masaüstü / Web'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Native Android Auto APK Project Guide */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-sky-500 shrink-0" />
                  <h3 className="font-semibold text-slate-950 dark:text-white">
                    Resmi Android Auto Ekranı (Yerel APK)
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Google, resmi Android Auto projeksiyon ekranında doğrudan tarayıcı çalıştırmaya izin vermez. Bu projeye <code className="font-mono text-[11px] text-slate-900 dark:text-slate-200">android-auto/</code> klasöründe hazır bir <strong>Android for Cars (CarAppService)</strong> Kotlin projesi eklendi:
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
                  <li><strong>android-auto/</strong> klasörünü Android Studio ile açıp APK olarak derleyin ve Android 8.0+ telefonunuza kurun.</li>
                  <li>Telefonda <strong>Android Auto → Geliştirici Ayarları → Bilinmeyen kaynaklar</strong> seçeneğini etkinleştirin (sürüm satırına 10 kez dokunarak açılır).</li>
                  <li>Araca bağlandığınızda <strong>Kadran Auto</strong> simgesiyle araç başlatıcısında görünür; canlı hız (yeşil / limit aşımında kırmızı), <strong>SS:DD</strong> saat, yön ve hız limiti uyarısı sunar.</li>
                </ol>
              </div>

              {/* Keyboard / Steering wheel shortcuts */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-slate-500 shrink-0" />
                  <h3 className="font-semibold text-slate-950 dark:text-white">
                    Klavye ve Kumanda Kısayolları
                  </h3>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center justify-between gap-2">
                    <span>GPS Başlat / Bitir</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">S</kbd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Kadran Tipi</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">G</kbd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>HUD Ayna Modu</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">H</kbd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Hız Limiti</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">L</kbd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Demo Modu</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">D</kbd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Tema / Tam Ekran</span>
                    <kbd className="font-mono font-semibold text-slate-900 dark:text-slate-200">T / F</kbd>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
