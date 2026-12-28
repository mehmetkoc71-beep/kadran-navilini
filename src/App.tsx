import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  FlipHorizontal2,
  Gauge,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Play,
  Power,
  Settings,
  Square,
  Sun,
} from 'lucide-react';
import { CompassCard } from './components/CompassCard';
import { DigitalClock } from './components/DigitalClock';
import { DateBadge } from './components/DateBadge';
import { LicensePlateBadge } from './components/LicensePlateBadge';
import { ArcGauge } from './components/gauges/ArcGauge';
import { HudMinimalGauge } from './components/gauges/HudMinimalGauge';
import { TwinRpmGauge } from './components/gauges/TwinRpmGauge';
import { ViperCarbonGauge } from './components/gauges/ViperCarbonGauge';
import { MachOneClassicGauge } from './components/gauges/MachOneClassicGauge';
import { ApexVisorGauge } from './components/gauges/ApexVisorGauge';
import { Gt3TripleGauge } from './components/gauges/Gt3TripleGauge';
import { TurbineButterflyGauge } from './components/gauges/TurbineButterflyGauge';
import { KronografDualGauge } from './components/gauges/KronografDualGauge';
import { BinnacleDualGauge } from './components/gauges/BinnacleDualGauge';
import { NavCockpitGauge } from './components/gauges/NavCockpitGauge';
import { SettingsSheet } from './components/SettingsSheet';
import { StatsScreen } from './components/StatsScreen';
import { TripPanel } from './components/TripPanel';
import { TripSummaryModal } from './components/TripSummaryModal';
import { WeatherIcon } from './components/WeatherIcon';
import { WeatherModal } from './components/WeatherModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useRoadSpeedLimit } from './hooks/useRoadSpeedLimit';
import { useSettings } from './hooks/useSettings';
import { useSpeedAlert } from './hooks/useSpeedAlert';
import { useEngineSound } from './hooks/useEngineSound';
import { useSpeedTracker } from './hooks/useSpeedTracker';
import { useWakeLock } from './hooks/useWakeLock';
import { useWeather } from './hooks/useWeather';
import {
  AppView,
  downsampleSamples,
  GaugeStyle,
  SPEED_LIMIT_PRESETS_KMH,
  TripSummaryDraft,
} from './types';
import { describeWeatherCode, formatTempShort } from './utils/weather';
import { parseLaunchParams, resolveCarShortcut } from './utils/carControls';
import {
  clampDragOffset,
  GAUGE_STYLE_NAMES,
  GAUGE_STYLE_ORDER,
  GAUGE_STYLE_SHORT_LABELS,
  resolveGaugeSwipe,
  stepGaugeStyle,
} from './utils/gaugeSwipe';
import { formatRoadShortLabel } from './utils/roadSpeedLimit';

function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const {
    settings,
    updateSettings,
    odometerKm,
    addOdometerDelta,
    resetOdometer,
    trips,
    saveTrip,
    deleteTrip,
    clearTrips,
  } = useSettings();

  const [liveSpeedLimitKmh, setLiveSpeedLimitKmh] = useState(settings.speedLimitKmh);

  const { telemetry, startGPS, startDemo, stopTracking, resetTrip } = useSpeedTracker({
    calibrationPct: settings.calibrationPct,
    speedLimitKmh: liveSpeedLimitKmh,
    onDistanceDelta: addOdometerDelta,
  });

  const {
    roadLimit,
    loading: roadLimitLoading,
    error: roadLimitError,
    refresh: refreshRoadLimit,
  } = useRoadSpeedLimit({
    enabled: settings.autoSpeedLimit,
    mode: telemetry.mode,
    latitude: telemetry.latitude,
    longitude: telemetry.longitude,
    heading: telemetry.heading,
    speedKmh: telemetry.speedKmh,
    tripDurationSec: telemetry.tripDurationSec,
  });

  const isAutoLimitActive = Boolean(settings.autoSpeedLimit && roadLimit);
  const effectiveSpeedLimitKmh =
    isAutoLimitActive && roadLimit ? roadLimit.limitKmh : settings.speedLimitKmh;
  const activeRoadShortLabel = isAutoLimitActive ? formatRoadShortLabel(roadLimit) : null;

  const prevModeRef = React.useRef(telemetry.mode);
  const swipeStartRef = React.useRef<{ id: number; x: number; y: number } | null>(null);
  const swipeToastTimerRef = React.useRef<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingGauge, setIsDraggingGauge] = useState(false);
  const [swipeToast, setSwipeToast] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
      if (swipeToastTimerRef.current !== null) {
        window.clearTimeout(swipeToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prevMode = prevModeRef.current;
    prevModeRef.current = telemetry.mode;
    if (telemetry.mode === 'gps' && prevMode !== 'gps' && !settings.autoSpeedLimit) {
      updateSettings({ autoSpeedLimit: true });
    }
  }, [telemetry.mode, settings.autoSpeedLimit, updateSettings]);

  useEffect(() => {
    setLiveSpeedLimitKmh(effectiveSpeedLimitKmh);
  }, [effectiveSpeedLimitKmh]);

  const {
    weather,
    loading: weatherLoading,
    locating: weatherLocating,
    error: weatherError,
    selectCity,
    refresh: refreshWeather,
    requestCurrentLocation,
  } = useWeather({
    mode: telemetry.mode,
    latitude: telemetry.latitude,
    longitude: telemetry.longitude,
  });

  const launchParams = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseLaunchParams(window.location.search)
        : { autoStart: null, hudMirror: false, initialView: 'cockpit' as AppView },
    [],
  );

  const isTracking = telemetry.mode !== 'idle';
  const wakeLock = useWakeLock(isTracking || settings.keepScreenAwake);
  const isOnline = useOnlineStatus();
  const autoStartTriggeredRef = React.useRef(false);

  const isOverLimit =
    effectiveSpeedLimitKmh > 0 && telemetry.speedKmh > effectiveSpeedLimitKmh;
  useSpeedAlert(isOverLimit, settings.audioAlert && isTracking);

  const [view, setView] = useState<AppView>(launchParams.initialView);
  const [nowStr, setNowStr] = useState(() => formatClock(new Date()));
  const [hudMirror, setHudMirror] = useState(launchParams.hudMirror);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState<TripSummaryDraft | null>(null);
  const [dockVisible, setDockVisible] = useState(false);
  const dockTimerRef = React.useRef<number | null>(null);

  const isEngineSoundActive =
    view === 'cockpit' &&
    !hudMirror &&
    settings.engineSound;
  const {
    audioBlocked: engineSoundBlocked,
    triggerStarter: triggerEngineStarter,
    previewProfile: previewEngineSound,
  } = useEngineSound({
    active: isEngineSoundActive,
    speedKmh: telemetry.speedKmh,
    maxScaleKmh: settings.maxScaleKmh,
    accelMs2: telemetry.accelMs2,
    volume: settings.engineSoundVolume,
    profile: settings.engineSoundProfile,
  });

  const handleToggleEngineSound = () => {
    if (engineSoundBlocked && settings.engineSound) {
      triggerEngineStarter();
      return;
    }
    const next = !settings.engineSound;
    updateSettings({ engineSound: next });
    if (next) {
      triggerEngineStarter();
    }
  };

  const isEngineRunning = settings.engineSound && !engineSoundBlocked;

  const renderStartStopButton = (variant: 'landscape' | 'portrait') => {
    const sizeClasses =
      variant === 'landscape'
        ? 'h-14 w-14 landscape-lg:h-[70px] landscape-lg:w-[70px] landscape-sm:h-[54px] landscape-sm:w-[54px]'
        : 'h-[52px] w-[52px]';
    const iconClasses =
      variant === 'landscape'
        ? 'h-4 w-4 landscape-lg:h-5 landscape-lg:w-5 landscape-sm:h-4 landscape-sm:w-4'
        : 'h-3.5 w-3.5';
    const labelClasses =
      variant === 'landscape'
        ? 'text-[9px] landscape-lg:text-[11px] landscape-sm:text-[8.5px]'
        : 'text-[8.5px]';

    return (
      <button
        type="button"
        data-testid={variant === 'landscape' ? 'gauge-engine-sound-btn' : 'engine-start-stop-portrait'}
        onClick={handleToggleEngineSound}
        aria-label={isEngineRunning ? 'Motoru durdur' : 'Motoru başlat'}
        aria-pressed={isEngineRunning}
        title={isEngineRunning ? 'Motoru durdur (STOP)' : 'Motoru marşla başlat (START)'}
        className={`flex shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full border-[3px] bg-[radial-gradient(circle_at_35%_28%,#334155_0%,#0f172a_58%,#020617_100%)] font-mono font-black tracking-[0.06em] uppercase transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 ${sizeClasses} ${
          isEngineRunning
            ? 'border-red-500/90 text-red-400 shadow-[0_0_16px_rgba(239,68,68,0.42),inset_0_2px_6px_rgba(255,255,255,0.14)] ring-2 ring-red-500/35 ring-inset hover:border-red-400 hover:text-red-300 focus-visible:ring-red-500'
            : 'border-emerald-400/90 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.42),inset_0_2px_6px_rgba(255,255,255,0.14)] ring-2 ring-emerald-400/35 ring-inset hover:border-emerald-300 hover:text-emerald-300 focus-visible:ring-emerald-500'
        }`}
      >
        <Power className={`shrink-0 ${iconClasses}`} />
        <span className={`pl-[0.06em] leading-none ${labelClasses}`}>
          {isEngineRunning ? 'STOP' : 'START'}
        </span>
      </button>
    );
  };

  const clearDockTimer = React.useCallback(() => {
    if (dockTimerRef.current !== null) {
      window.clearTimeout(dockTimerRef.current);
      dockTimerRef.current = null;
    }
  }, []);

  const hideDock = React.useCallback(() => {
    clearDockTimer();
    setDockVisible(false);
  }, [clearDockTimer]);

  const revealDock = React.useCallback(() => {
    clearDockTimer();
    setDockVisible(true);
    dockTimerRef.current = window.setTimeout(() => {
      dockTimerRef.current = null;
      setDockVisible(false);
    }, 10_000);
  }, [clearDockTimer]);

  useEffect(() => {
    return () => clearDockTimer();
  }, [clearDockTimer]);

  useEffect(() => {
    if (view !== 'cockpit' || hudMirror || settingsOpen || weatherOpen || summaryDraft !== null) {
      hideDock();
    }
  }, [view, hudMirror, settingsOpen, weatherOpen, summaryDraft, hideDock]);

  const handleCockpitTap = (e: React.MouseEvent<HTMLElement>) => {
    if (hudMirror) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [role="button"]')) {
      return;
    }
    revealDock();
  };

  const headerWeatherMeta = weather
    ? describeWeatherCode(weather.weatherCode, weather.isDay)
    : null;

  useEffect(() => {
    if (autoStartTriggeredRef.current) return;
    autoStartTriggeredRef.current = true;
    if (launchParams.autoStart === 'demo') {
      startDemo();
    } else if (launchParams.autoStart === 'gps' || settings.autoStartGps) {
      startGPS();
    }
  }, [launchParams.autoStart, settings.autoStartGps, startDemo, startGPS]);

  useEffect(() => {
    const id = window.setInterval(() => setNowStr(formatClock(new Date())), 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // fullscreen may be blocked inside embedded iframe
    }
  };

  const cycleLimit = () => {
    const baseLimit = effectiveSpeedLimitKmh;
    const idx = SPEED_LIMIT_PRESETS_KMH.indexOf(
      baseLimit as (typeof SPEED_LIMIT_PRESETS_KMH)[number],
    );
    const nextIdx = idx === -1 ? 0 : (idx + 1) % SPEED_LIMIT_PRESETS_KMH.length;
    updateSettings({
      speedLimitKmh: SPEED_LIMIT_PRESETS_KMH[nextIdx],
      autoSpeedLimit: false,
    });
  };

  const selectGaugeWithToast = (next: GaugeStyle, showToast = false) => {
    updateSettings({ gaugeStyle: next });
    if (showToast) {
      setSwipeToast(GAUGE_STYLE_NAMES[next]);
      if (swipeToastTimerRef.current !== null) {
        window.clearTimeout(swipeToastTimerRef.current);
      }
      swipeToastTimerRef.current = window.setTimeout(() => {
        setSwipeToast(null);
      }, 1400);
    }
  };

  const cycleGaugeStyle = () => {
    selectGaugeWithToast(stepGaugeStyle(settings.gaugeStyle, 1));
  };

  const handleGaugePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, [role="button"]')) return;
    swipeStartRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    setIsDraggingGauge(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  const handleGaugePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      setDragOffsetX(clampDragOffset(dx));
    } else if (Math.abs(dy) > 12 && Math.abs(dx) < Math.abs(dy)) {
      setDragOffsetX(0);
    }
  };

  const finishGaugePointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const start = swipeStartRef.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    swipeStartRef.current = null;
    setIsDraggingGauge(false);
    setDragOffsetX(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (cancelled) return;
    const step = resolveGaugeSwipe(dx, dy);
    if (step !== 0) {
      selectGaugeWithToast(stepGaugeStyle(settings.gaugeStyle, step), true);
    }
  };

  const statusText = useMemo(() => {
    if (telemetry.mode === 'demo') return 'DEMO SÜRÜŞ';
    if (telemetry.gpsStatus === 'searching') return 'GPS ARANIYOR';
    if (telemetry.gpsStatus === 'locked') return 'GPS AKTİF';
    if (telemetry.gpsStatus === 'error') return 'GPS HATASI';
    return 'HAZIR';
  }, [telemetry.mode, telemetry.gpsStatus]);

  const buildTripDraft = (): TripSummaryDraft => {
    const source: 'gps' | 'demo' = telemetry.mode === 'gps' ? 'gps' : 'demo';
    const endedAtISO = new Date().toISOString();
    const startedAtISO =
      telemetry.startedAtISO ??
      new Date(Date.now() - telemetry.tripDurationSec * 1000).toISOString();

    return {
      startedAtISO,
      endedAtISO,
      distanceKm: telemetry.tripDistanceKm,
      durationSec: telemetry.tripDurationSec,
      movingDurationSec: telemetry.movingDurationSec,
      overLimitSec: telemetry.overLimitSec,
      speedLimitKmh: effectiveSpeedLimitKmh,
      avgSpeedKmh: telemetry.avgSpeedKmh,
      maxSpeedKmh: telemetry.maxSpeedKmh,
      source,
      samples: downsampleSamples(telemetry.tripSamples, 72),
    };
  };

  const handleStopAndSummarize = () => {
    const shouldShowSummary =
      telemetry.tripDistanceKm >= 0.01 || telemetry.tripDurationSec >= 3;
    const draft = shouldShowSummary ? buildTripDraft() : null;
    stopTracking();
    if (draft) {
      setSummaryDraft(draft);
    }
  };

  const handleSaveTrip = () => {
    if (telemetry.tripDistanceKm < 0.01 && telemetry.tripDurationSec < 5) return;
    const draft = buildTripDraft();
    saveTrip({
      startedAtISO: draft.startedAtISO,
      distanceKm: draft.distanceKm,
      durationSec: draft.durationSec,
      movingDurationSec: draft.movingDurationSec,
      overLimitSec: draft.overLimitSec,
      speedLimitKmh: draft.speedLimitKmh,
      avgSpeedKmh: draft.avgSpeedKmh,
      maxSpeedKmh: draft.maxSpeedKmh,
      source: draft.source,
      samples: draft.samples,
    });
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  const commitDraft = (openStatsAfter: boolean) => {
    if (summaryDraft) {
      saveTrip({
        startedAtISO: summaryDraft.startedAtISO,
        distanceKm: summaryDraft.distanceKm,
        durationSec: summaryDraft.durationSec,
        movingDurationSec: summaryDraft.movingDurationSec,
        overLimitSec: summaryDraft.overLimitSec,
        speedLimitKmh: summaryDraft.speedLimitKmh,
        avgSpeedKmh: summaryDraft.avgSpeedKmh,
        maxSpeedKmh: summaryDraft.maxSpeedKmh,
        source: summaryDraft.source,
        samples: summaryDraft.samples,
      });
    }
    setSummaryDraft(null);
    resetTrip();
    if (openStatsAfter) {
      setHudMirror(false);
      setView('stats');
    }
  };

  const dismissDraft = () => {
    setSummaryDraft(null);
    resetTrip();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingTarget = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      const hasOpenModal = settingsOpen || weatherOpen || summaryDraft !== null;
      const action = resolveCarShortcut(e.key, {
        hasOpenModal,
        hudMirror,
        isTypingTarget,
        hasModifier: e.ctrlKey || e.metaKey || e.altKey,
      });

      if (!action) return;
      e.preventDefault();

      switch (action) {
        case 'close-overlay':
          if (summaryDraft) dismissDraft();
          else if (weatherOpen) setWeatherOpen(false);
          else if (settingsOpen) setSettingsOpen(false);
          else if (hudMirror) setHudMirror(false);
          break;
        case 'cycle-gauge':
          if (view !== 'cockpit') setView('cockpit');
          else cycleGaugeStyle();
          break;
        case 'toggle-hud':
          setView('cockpit');
          setHudMirror((prev) => !prev);
          break;
        case 'cycle-limit':
          cycleLimit();
          break;
        case 'toggle-gps':
          if (telemetry.mode === 'gps') handleStopAndSummarize();
          else startGPS();
          break;
        case 'toggle-demo':
          if (telemetry.mode === 'demo') handleStopAndSummarize();
          else startDemo();
          break;
        case 'toggle-theme':
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
          break;
        case 'toggle-fullscreen':
          void toggleFullscreen();
          break;
        case 'toggle-view':
          setView((prev) => (prev === 'stats' ? 'cockpit' : 'stats'));
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const canSave = telemetry.tripDistanceKm >= 0.01 || telemetry.tripDurationSec >= 5;

  const gaugeStyleLabel = GAUGE_STYLE_SHORT_LABELS[settings.gaugeStyle];
  const isNavCockpit = settings.gaugeStyle === 'navcockpit' && !hudMirror;

  return (
    <div
      data-dark-bg={hudMirror && view === 'cockpit' ? 'oled' : settings.darkBg}
      className={`app-surface flex min-h-dvh flex-col transition-colors duration-200 ${
        view === 'cockpit'
          ? 'landscape-md:h-dvh landscape-md:overflow-hidden landscape-lg:h-dvh landscape-lg:overflow-hidden landscape-sm:h-dvh landscape-sm:overflow-hidden'
          : ''
      } ${
        hudMirror && view === 'cockpit'
          ? 'bg-black text-white'
          : 'bg-[#f4f5f7] text-slate-900 dark:bg-[#060709] dark:text-slate-100'
      }`}
    >
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Bar (hidden on cockpit view for a clean full-bleed speedometer) */}
      {view !== 'cockpit' && (
        <header className="safe-top safe-x flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 sm:px-6 landscape-md:h-11 landscape-lg:h-12 landscape-sm:h-10 dark:border-slate-800/80">
          <div className="flex items-center gap-6 whitespace-nowrap shrink-0 landscape-sm:gap-4">
            <button
              type="button"
              onClick={() => setView('cockpit')}
              className="text-base font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md landscape-sm:text-sm dark:text-white"
            >
              Kadran Auto
            </button>

            <nav className="hidden items-center gap-5 text-sm font-medium sm:flex landscape-sm:gap-4 landscape-sm:text-xs">
              <button
                type="button"
                onClick={() => setView('cockpit')}
                className="whitespace-nowrap shrink-0 text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Kadran
              </button>
              <button
                type="button"
                onClick={() => setView('stats')}
                className="whitespace-nowrap shrink-0 text-slate-950 underline decoration-sky-500 decoration-2 underline-offset-8 transition-colors landscape-sm:underline-offset-4 dark:text-white"
              >
                İstatistikler
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 landscape-sm:text-[11px] dark:text-slate-400">
            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
              {nowStr}
            </span>
            <span aria-hidden="true">·</span>
            <span title={telemetry.gpsError ?? undefined}>{statusText}</span>
            {!isOnline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400">Çevrimdışı</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setWeatherOpen(true)}
              aria-label={
                weather && headerWeatherMeta
                  ? `Hava durumu ${weather.location.name} ${formatTempShort(weather.temperatureC, settings.tempUnit)} ${headerWeatherMeta.label}`
                  : 'Hava durumu detaylarını aç'
              }
              className="flex h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 whitespace-nowrap shrink-0 landscape-sm:h-9 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <WeatherIcon
                kind={headerWeatherMeta ? headerWeatherMeta.icon : 'partly-cloudy'}
                className="h-4 w-4 shrink-0"
              />
              <span className="font-mono font-semibold tabular-nums">
                {weather ? formatTempShort(weather.temperatureC, settings.tempUnit) : 'Hava'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              aria-label={settings.theme === 'dark' ? 'Gündüz temasına geç' : 'Gece temasına geç'}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px] landscape-sm:h-4 landscape-sm:w-4" />
              ) : (
                <Moon className="h-[18px] w-[18px] landscape-sm:h-4 landscape-sm:w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
              className="hidden h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex landscape-sm:h-9 landscape-sm:w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {isFullscreen ? (
                <Minimize2 className="h-[18px] w-[18px] landscape-sm:h-4 landscape-sm:w-4" />
              ) : (
                <Maximize2 className="h-[18px] w-[18px] landscape-sm:h-4 landscape-sm:w-4" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Main Content */}
      {view === 'stats' ? (
        <main className="flex flex-1 flex-col overflow-y-auto">
          <StatsScreen
            trips={trips}
            telemetry={telemetry}
            unit={settings.unit}
            accent={settings.accent}
            odometerKm={odometerKm}
            onBackToCockpit={() => setView('cockpit')}
            onStartGPS={startGPS}
            onStartDemo={startDemo}
            onFinishCurrentTrip={handleStopAndSummarize}
            onDeleteTrip={deleteTrip}
            onClearTrips={clearTrips}
          />
        </main>
      ) : (
        <main
          onClick={handleCockpitTap}
          className="safe-top safe-x relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden py-1.5 sm:px-6 lg:px-8 landscape-lg:py-1 landscape-md:px-2.5 landscape-md:py-1 landscape-sm:px-2 landscape-sm:py-0.5"
        >
          {/* GPS error notice (portrait flow only; landscape uses header action so the gauge never shrinks) */}
          {telemetry.gpsError && !hudMirror && (
            <div
              role="alert"
              className="mb-1.5 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 landscape-md:hidden landscape-lg:hidden landscape-sm:hidden dark:text-amber-300"
            >
              <span className="truncate">{telemetry.gpsError}</span>
              <button
                type="button"
                onClick={startDemo}
                className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Demo Başlat
              </button>
            </div>
          )}

          {/* HUD Mirror exit button */}
          {hudMirror && (
            <div className="safe-top safe-x absolute top-3 right-3 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHudMirror(false)}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-black/85 px-4 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-900"
              >
                <FlipHorizontal2 className="h-4 w-4" />
                <span>HUD Kapat</span>
              </button>
            </div>
          )}

          <div
            className={`relative z-10 flex min-h-0 w-full max-w-[1380px] flex-1 items-center justify-center ${
              hudMirror ? 'hud-mirror' : ''
            }`}
          >
            {hudMirror ? (
              <div className="flex w-full flex-col items-center justify-center py-4">
                <DigitalClock hudMode />
                <HudMinimalGauge
                  speedKmh={telemetry.speedKmh}
                  maxScaleKmh={settings.maxScaleKmh}
                  speedLimitKmh={effectiveSpeedLimitKmh}
                  unit={settings.unit}
                  accent={settings.accent}
                  onCycleLimit={cycleLimit}
                  statusText={statusText}
                  expanded
                  isAutoLimit={isAutoLimitActive}
                  roadLabel={activeRoadShortLabel}
                />
              </div>
            ) : (
              <div className="grid w-full min-w-0 grid-cols-2 items-stretch gap-2.5 landscape-md:h-full landscape-md:min-h-0 landscape-md:grid-cols-[minmax(168px,0.46fr)_minmax(0,2.1fr)_minmax(168px,0.46fr)] landscape-md:grid-rows-[auto_minmax(0,1fr)] landscape-md:items-center landscape-md:gap-x-3 landscape-md:gap-y-1 landscape-lg:h-full landscape-lg:min-h-0 landscape-lg:grid-cols-[minmax(224px,0.45fr)_minmax(0,2.1fr)_minmax(224px,0.45fr)] landscape-lg:grid-rows-[auto_minmax(0,1fr)] landscape-lg:items-center landscape-lg:gap-x-4 landscape-lg:gap-y-1.5 landscape-sm:h-full landscape-sm:min-h-0 landscape-sm:grid-cols-[minmax(164px,0.46fr)_minmax(0,2.1fr)_minmax(164px,0.46fr)] landscape-sm:grid-rows-[auto_minmax(0,1fr)] landscape-sm:items-center landscape-sm:gap-x-2.5 landscape-sm:gap-y-1">
                {/* Full-width top anchor block on landscape so split-screen Android Auto never clips Weather, Plate, Emblems, or Date */}
                <div className="order-1 col-span-2 grid w-full min-w-0 grid-cols-2 items-center gap-x-2 gap-y-1.5 landscape-md:order-none landscape-md:col-span-3 landscape-md:row-start-1 landscape-md:grid-cols-[1fr_auto_1fr] landscape-md:items-start landscape-md:gap-x-3 landscape-lg:order-none landscape-lg:col-span-3 landscape-lg:row-start-1 landscape-lg:grid-cols-[1fr_auto_1fr] landscape-lg:items-start landscape-lg:gap-x-4 landscape-sm:order-none landscape-sm:col-span-3 landscape-sm:row-start-1 landscape-sm:grid-cols-[1fr_auto_1fr] landscape-sm:items-start landscape-sm:gap-x-2.5">
                  {/* Left column: Weather (Row 1) */}
                  <div className="contents landscape-md:col-start-1 landscape-md:row-start-1 landscape-md:flex landscape-md:flex-col landscape-md:items-center landscape-md:gap-1.5 landscape-md:justify-self-end landscape-lg:col-start-1 landscape-lg:row-start-1 landscape-lg:flex landscape-lg:flex-col landscape-lg:items-center landscape-lg:gap-2 landscape-lg:justify-self-end landscape-car:gap-1 landscape-sm:col-start-1 landscape-sm:row-start-1 landscape-sm:flex landscape-sm:flex-col landscape-sm:items-center landscape-sm:gap-1 landscape-sm:justify-self-end">
                    <div className="col-start-1 row-start-1 flex min-w-0 justify-start landscape-md:min-h-[60px] landscape-md:items-center landscape-md:justify-center landscape-lg:min-h-[68px] landscape-lg:items-center landscape-lg:justify-center landscape-car:min-h-[52px] landscape-sm:min-h-[54px] landscape-sm:items-center landscape-sm:justify-center">
                      <button
                        type="button"
                        onClick={() => setWeatherOpen(true)}
                        data-testid="clock-weather-button"
                        aria-label={
                          weather && headerWeatherMeta
                            ? `Hava durumu ${weather.location.name} ${formatTempShort(weather.temperatureC, settings.tempUnit)} ${headerWeatherMeta.label}`
                            : 'Hava durumu detaylarını aç'
                        }
                        className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-[5px] border-2 border-[#111827] bg-gradient-to-b from-white via-[#f8fafc] to-[#e2e8f0]/70 px-2.5 text-sm font-extrabold tracking-tight text-[#0b0e14] shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-1 ring-white/30 transition-all hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 whitespace-nowrap sm:h-11 sm:gap-2 sm:px-3.5 sm:text-xl landscape-sm:h-8 landscape-sm:gap-1.5 landscape-sm:px-2.5 landscape-sm:text-[15px] landscape-lg:h-11 landscape-lg:gap-2 landscape-lg:px-3.5 landscape-lg:text-xl"
                      >
                        <WeatherIcon
                          kind={headerWeatherMeta ? headerWeatherMeta.icon : 'partly-cloudy'}
                          onLight
                          className="h-5 w-5 shrink-0 sm:h-6 sm:w-6 landscape-sm:h-[18px] landscape-sm:w-[18px] landscape-lg:h-6 landscape-lg:w-6"
                        />
                        {weather ? (
                          <span className="flex min-w-0 items-center gap-1.5 sm:gap-2 landscape-sm:gap-1.5 landscape-lg:gap-2">
                            <span className="shrink-0 font-mono font-extrabold leading-none text-[#0b0e14] tabular-nums">
                              {formatTempShort(weather.temperatureC, settings.tempUnit)}
                            </span>
                            <span className="truncate text-[13px] font-extrabold leading-none tracking-tight text-[#0b0e14] sm:text-lg landscape-sm:text-[14px] landscape-lg:text-lg">
                              {weather.location.name}
                            </span>
                          </span>
                        ) : (
                          <span className="font-extrabold leading-none text-[#0b0e14]">Hava</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Center column: Digital Clock (Row 1) + Plate-sized Date (Row 2) */}
                  <div className="contents landscape-md:col-start-2 landscape-md:row-start-1 landscape-md:flex landscape-md:flex-col landscape-md:items-center landscape-md:gap-1.5 landscape-lg:col-start-2 landscape-lg:row-start-1 landscape-lg:flex landscape-lg:flex-col landscape-lg:items-center landscape-lg:gap-2 landscape-car:gap-1 landscape-sm:col-start-2 landscape-sm:row-start-1 landscape-sm:flex landscape-sm:flex-col landscape-sm:items-center landscape-sm:gap-1">
                    <div className="col-span-2 col-start-1 row-start-2 flex justify-self-center landscape-md:min-h-[60px] landscape-md:items-center landscape-lg:min-h-[68px] landscape-lg:items-center landscape-car:min-h-[52px] landscape-sm:min-h-[54px] landscape-sm:items-center">
                      <DigitalClock />
                    </div>
                    <div className="hidden landscape-md:flex landscape-md:min-h-[56px] landscape-md:items-center landscape-md:justify-center landscape-lg:flex landscape-lg:min-h-[72px] landscape-lg:items-center landscape-lg:justify-center landscape-car:min-h-[48px] landscape-sm:flex landscape-sm:min-h-[48px] landscape-sm:items-center landscape-sm:justify-center">
                      <DateBadge />
                    </div>
                  </div>

                  {/* Right column: License Plate (Row 1) + compact START/STOP when NavCockpit hides CompassCard */}
                  <div className="contents landscape-md:col-start-3 landscape-md:row-start-1 landscape-md:flex landscape-md:flex-col landscape-md:items-center landscape-md:gap-1.5 landscape-md:justify-self-start landscape-lg:col-start-3 landscape-lg:row-start-1 landscape-lg:flex landscape-lg:flex-col landscape-lg:items-center landscape-lg:gap-2 landscape-lg:justify-self-start landscape-car:gap-1 landscape-sm:col-start-3 landscape-sm:row-start-1 landscape-sm:flex landscape-sm:flex-col landscape-sm:items-center landscape-sm:gap-1 landscape-sm:justify-self-start">
                    <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-2 landscape-md:min-h-[60px] landscape-md:items-center landscape-md:justify-center landscape-lg:min-h-[68px] landscape-lg:items-center landscape-lg:justify-center landscape-car:min-h-[52px] landscape-sm:min-h-[54px] landscape-sm:items-center landscape-sm:justify-center">
                      {settings.licensePlate.trim() && (
                        <LicensePlateBadge plate={settings.licensePlate} />
                      )}
                      {isNavCockpit && (
                        <>
                          <div className="flex items-center justify-center landscape-md:hidden landscape-lg:hidden landscape-sm:hidden">
                            {renderStartStopButton('portrait')}
                          </div>
                          <div className="hidden items-center justify-center landscape-md:flex landscape-lg:flex landscape-sm:flex">
                            {renderStartStopButton('landscape')}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Portrait Row 3: Date centered */}
                  <div className="col-span-2 col-start-1 row-start-3 flex w-full items-center justify-center pt-0.5 landscape-md:hidden landscape-lg:hidden landscape-sm:hidden">
                    <DateBadge className="justify-self-center" />
                  </div>
                </div>

                {/* Left wing: 3D Trip Computer (hidden in Navigasyon 3D) */}
                {!isNavCockpit && (
                  <div className="wing-3d-stage order-3 mt-[54px] h-full min-w-0 landscape-md:order-none landscape-md:col-start-1 landscape-md:row-start-2 landscape-md:mt-0 landscape-md:h-auto landscape-lg:order-none landscape-lg:col-start-1 landscape-lg:row-start-2 landscape-lg:mt-0 landscape-lg:h-auto landscape-sm:order-none landscape-sm:col-start-1 landscape-sm:row-start-2 landscape-sm:mt-0 landscape-sm:h-auto">
                    <div className="wing-3d-card wing-3d-left h-full min-w-0 rounded-2xl p-2.5 landscape-md:h-[196px] landscape-md:p-2 landscape-lg:h-[236px] landscape-lg:p-3 landscape-car:h-[208px] landscape-car:p-2.5 landscape-sm:h-[178px] landscape-sm:p-2">
                      <TripPanel
                        tripDistanceKm={telemetry.tripDistanceKm}
                        tripDurationSec={telemetry.tripDurationSec}
                        avgSpeedKmh={telemetry.avgSpeedKmh}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        odometerKm={odometerKm}
                        unit={settings.unit}
                        canSave={canSave}
                        justSaved={justSaved}
                        onSaveTrip={handleSaveTrip}
                        onResetTrip={resetTrip}
                      />
                    </div>
                  </div>
                )}

                {/* Center hero anchor: Speedometer Gauge (swipe left/right to switch gauges) */}
                <div
                  data-testid="gauge-swipe-area"
                  onPointerDown={handleGaugePointerDown}
                  onPointerMove={handleGaugePointerMove}
                  onPointerUp={(e) => finishGaugePointer(e, false)}
                  onPointerCancel={(e) => finishGaugePointer(e, true)}
                  className={
                    isNavCockpit
                      ? 'order-2 col-span-2 relative flex min-h-0 min-w-0 cursor-grab touch-pan-y flex-col items-center justify-center overflow-visible active:cursor-grabbing landscape-md:order-none landscape-md:col-span-3 landscape-md:col-start-1 landscape-md:row-start-2 landscape-md:h-full landscape-lg:order-none landscape-lg:col-span-3 landscape-lg:col-start-1 landscape-lg:row-start-2 landscape-lg:h-full landscape-sm:order-none landscape-sm:col-span-3 landscape-sm:col-start-1 landscape-sm:row-start-2 landscape-sm:h-full'
                      : 'order-2 col-span-2 relative flex min-h-0 min-w-0 cursor-grab touch-pan-y flex-col items-center justify-center overflow-visible active:cursor-grabbing landscape-md:order-none landscape-md:col-span-1 landscape-md:col-start-2 landscape-md:row-start-2 landscape-md:h-full landscape-lg:order-none landscape-lg:col-span-1 landscape-lg:col-start-2 landscape-lg:row-start-2 landscape-lg:h-full landscape-sm:order-none landscape-sm:col-span-1 landscape-sm:col-start-2 landscape-sm:row-start-2 landscape-sm:h-full'
                  }
                >
                  {swipeToast && (
                    <div
                      data-testid="gauge-swipe-toast"
                      role="status"
                      aria-live="polite"
                      className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-slate-300/80 bg-white/92 px-3 py-1 font-mono text-[11px] font-bold tracking-wide text-slate-900 shadow-lg backdrop-blur-md landscape-md:top-0 landscape-lg:top-0 landscape-sm:top-0 landscape-sm:text-[10px] dark:border-slate-700/80 dark:bg-slate-900/92 dark:text-slate-100"
                    >
                      {swipeToast}
                    </div>
                  )}

                  <div
                    className={`flex w-full flex-col items-center justify-center ${
                      isDraggingGauge ? '' : 'transition-transform duration-200 ease-out'
                    }`}
                    style={
                      dragOffsetX !== 0
                        ? { transform: `translate3d(${dragOffsetX.toFixed(1)}px, 0, 0)` }
                        : undefined
                    }
                  >
                    {settings.gaugeStyle === 'arc' && (
                      <ArcGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                      />
                    )}
                    {settings.gaugeStyle === 'twin' && (
                      <TwinRpmGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'viper' && (
                      <ViperCarbonGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'mustang' && (
                      <MachOneClassicGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'apex' && (
                      <ApexVisorGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'porsche' && (
                      <Gt3TripleGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'turbine' && (
                      <TurbineButterflyGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'chronograph' && (
                      <KronografDualGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'binnacle' && (
                      <BinnacleDualGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                      />
                    )}
                    {settings.gaugeStyle === 'navcockpit' && (
                      <NavCockpitGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        theme={settings.theme}
                        maxSpeedKmh={telemetry.maxSpeedKmh}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                        engineRunning={settings.engineSound && !engineSoundBlocked}
                        latitude={telemetry.latitude}
                        longitude={telemetry.longitude}
                        heading={telemetry.heading}
                        isLiveGps={telemetry.mode === 'gps'}
                        isDemo={telemetry.mode === 'demo'}
                      />
                    )}
                    {settings.gaugeStyle === 'hud' && (
                      <HudMinimalGauge
                        speedKmh={telemetry.speedKmh}
                        maxScaleKmh={settings.maxScaleKmh}
                        speedLimitKmh={effectiveSpeedLimitKmh}
                        unit={settings.unit}
                        accent={settings.accent}
                        onCycleLimit={cycleLimit}
                        statusText={statusText}
                        isAutoLimit={isAutoLimitActive}
                        roadLabel={activeRoadShortLabel}
                      />
                    )}
                  </div>

                  {/* Subtle swipe pager dots */}
                  <div className="relative z-30 mt-1 flex items-center justify-center pb-5 landscape-sm:mt-0.5 landscape-sm:pb-3">
                    <div
                      role="tablist"
                      aria-label="Kadran seçici"
                      className="flex items-center justify-center gap-1.5"
                    >
                      {GAUGE_STYLE_ORDER.map((id) => {
                        const active = settings.gaugeStyle === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            aria-label={`${GAUGE_STYLE_NAMES[id]} kadranına geç`}
                            data-testid={`gauge-dot-${id}`}
                            onClick={() => selectGaugeWithToast(id, true)}
                            className={`rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                              active
                                ? 'h-1.5 w-5 bg-sky-500 dark:bg-sky-400'
                                : 'h-1.5 w-1.5 bg-slate-400/50 hover:bg-slate-400 dark:bg-slate-600/80 dark:hover:bg-slate-400'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {telemetry.mode === 'idle' && (
                    <p className="mt-2 text-center text-[11px] text-slate-500 landscape-md:hidden landscape-lg:hidden landscape-sm:hidden dark:text-slate-400">
                      Canlı ölçüm için <strong>GPS Başlat</strong> veya masaüstü test için <strong>Demo</strong> düğmesine dokunun. Yolculuk bitiminde sürüş özeti otomatik açılır.
                    </p>
                  )}
                </div>

                {/* Right wing: Circular START/STOP above 3D Compass, Altitude, Acceleration (hidden in Navigasyon 3D) */}
                {!isNavCockpit && (
                  <div className="wing-3d-stage relative order-4 mt-[54px] h-full min-w-0 landscape-md:order-none landscape-md:col-start-3 landscape-md:row-start-2 landscape-md:mt-0 landscape-md:h-auto landscape-lg:order-none landscape-lg:col-start-3 landscape-lg:row-start-2 landscape-lg:mt-0 landscape-lg:h-auto landscape-sm:order-none landscape-sm:col-start-3 landscape-sm:row-start-2 landscape-sm:mt-0 landscape-sm:h-auto">
                    <div className="absolute bottom-full left-1/2 z-10 mb-2 flex -translate-x-1/2 items-center justify-center landscape-md:hidden landscape-lg:hidden landscape-sm:hidden">
                      {renderStartStopButton('portrait')}
                    </div>
                    <div className="absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 items-center justify-center landscape-md:mb-3 landscape-md:flex landscape-lg:mb-3.5 landscape-lg:flex landscape-sm:mb-2.5 landscape-sm:flex">
                      {renderStartStopButton('landscape')}
                    </div>
                    <div className="wing-3d-card wing-3d-right h-full min-w-0 rounded-2xl p-2.5 landscape-md:h-[196px] landscape-md:p-2 landscape-lg:h-[236px] landscape-lg:p-3 landscape-car:h-[208px] landscape-car:p-2.5 landscape-sm:h-[178px] landscape-sm:p-2">
                      <CompassCard
                        heading={telemetry.heading}
                        altitudeM={telemetry.altitudeM}
                        accelMs2={telemetry.accelMs2}
                        accuracyM={telemetry.accuracyM}
                        unit={settings.unit}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Subtle bottom handle when cockpit dock is auto-hidden */}
      {view === 'cockpit' && !hudMirror && !dockVisible && (
        <button
          type="button"
          onClick={revealDock}
          data-testid="dock-reveal-handle"
          aria-label="Kontrol şeridini göster"
          className="safe-bottom fixed bottom-0 left-1/2 z-20 flex h-4 w-28 -translate-x-1/2 items-end justify-center pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <span className="h-1 w-14 rounded-full bg-slate-400/50 transition-colors hover:bg-slate-300/80 dark:bg-slate-600/60 dark:hover:bg-slate-400/80" />
        </button>
      )}

      {/* Bottom Android Auto Glove-Friendly Dock (auto-hides on cockpit view, appears on tap for 10s) */}
      {!(hudMirror && view === 'cockpit') && (
        <nav
          aria-label="Kadran kontrolleri"
          data-testid="cockpit-dock"
          data-visible={view === 'cockpit' ? String(dockVisible) : 'true'}
          onPointerDown={view === 'cockpit' ? revealDock : undefined}
          onFocusCapture={view === 'cockpit' ? revealDock : undefined}
          className={`safe-bottom safe-x border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#090c11]/95 ${
            view === 'cockpit'
              ? `fixed inset-x-0 bottom-0 z-30 shadow-2xl transition-all duration-300 ease-out ${
                  dockVisible
                    ? 'translate-y-0 opacity-100 visible pointer-events-auto'
                    : 'translate-y-full opacity-0 invisible pointer-events-none'
                }`
              : 'shrink-0'
          }`}
        >
          <div className="mx-auto grid max-w-[1380px] grid-cols-6 gap-1 py-1.5 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:py-2 landscape-lg:py-1.5 landscape-md:py-1 landscape-sm:py-1">
            {/* Primary tracking controls */}
            <div className="contents sm:flex sm:items-center sm:gap-2">
              {telemetry.mode === 'gps' ? (
                <button
                  type="button"
                  onClick={handleStopAndSummarize}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl bg-red-500 px-1 text-white transition-colors hover:bg-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 sm:flex-row sm:gap-2 sm:px-5 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3.5 whitespace-nowrap shrink-0"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span className="text-[10px] font-semibold sm:text-sm landscape-sm:text-xs">Bitir</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startGPS}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl bg-sky-500 px-1 text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-5 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3.5 whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-4 w-4" />
                  <span className="text-[10px] font-semibold sm:hidden">GPS</span>
                  <span className="hidden text-sm font-semibold sm:inline landscape-sm:text-xs">GPS Başlat</span>
                </button>
              )}

              <button
                type="button"
                onClick={telemetry.mode === 'demo' ? handleStopAndSummarize : startDemo}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-4 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3 whitespace-nowrap shrink-0 ${
                  telemetry.mode === 'demo'
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
              >
                {telemetry.mode === 'demo' ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span className="text-[10px] font-medium sm:text-sm landscape-sm:text-xs">
                  {telemetry.mode === 'demo' ? 'Bitir' : 'Demo'}
                </span>
              </button>
            </div>

            {/* Secondary quick controls */}
            <div className="contents sm:flex sm:items-center sm:gap-2">
              <button
                type="button"
                onClick={() => setView(view === 'stats' ? 'cockpit' : 'stats')}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-4 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3 whitespace-nowrap shrink-0 ${
                  view === 'stats'
                    ? 'border-sky-500/60 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
                title="Sürüş istatistikleri"
              >
                <BarChart3 className="h-4 w-4" />
                <span className="text-[10px] font-medium sm:text-sm landscape-sm:text-xs">İstatistik</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (view !== 'cockpit') setView('cockpit');
                  else cycleGaugeStyle();
                }}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 px-1 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-4 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80"
                title="Kadran görünümünü değiştir"
              >
                <Gauge className="h-4 w-4" />
                <span className="text-[10px] font-medium sm:text-sm landscape-sm:text-xs">{gaugeStyleLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setView('cockpit');
                  setHudMirror(true);
                }}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 px-1 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-4 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80"
                title="Ön cam yansıtma (HUD ayna modu)"
              >
                <FlipHorizontal2 className="h-4 w-4" />
                <span className="text-[10px] font-medium sm:text-sm landscape-sm:text-xs">HUD</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 px-1 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-row sm:gap-2 sm:px-4 landscape-lg:min-h-[42px] landscape-md:min-h-[40px] landscape-sm:min-h-[38px] landscape-sm:px-3 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80"
              >
                <Settings className="h-4 w-4" />
                <span className="text-[10px] font-medium sm:text-sm landscape-sm:text-xs">Ayarlar</span>
              </button>
            </div>
          </div>
        </nav>
      )}

      {/* Automatic End-of-Trip Summary Modal */}
      <TripSummaryModal
        draft={summaryDraft}
        unit={settings.unit}
        accent={settings.accent}
        onSaveAndClose={() => commitDraft(false)}
        onSaveAndOpenStats={() => commitDraft(true)}
        onDismiss={dismissDraft}
      />

      {/* Weather Detail & Location Modal */}
      <WeatherModal
        open={weatherOpen}
        onClose={() => setWeatherOpen(false)}
        weather={weather}
        loading={weatherLoading}
        locating={weatherLocating}
        error={weatherError}
        speedUnit={settings.unit}
        tempUnit={settings.tempUnit}
        onChangeTempUnit={(tempUnit) => updateSettings({ tempUnit })}
        onRefresh={refreshWeather}
        onRequestLocation={requestCurrentLocation}
        onSelectCity={selectCity}
      />

      {/* Settings & Android Auto / PWA Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        trips={trips}
        onDeleteTrip={deleteTrip}
        onClearTrips={clearTrips}
        odometerKm={odometerKm}
        onResetOdometer={resetOdometer}
        wakeLockSupported={wakeLock.isSupported}
        wakeLockActive={wakeLock.isActive}
        isOnline={isOnline}
        roadLimit={roadLimit}
        roadLimitLoading={roadLimitLoading}
        roadLimitError={roadLimitError}
        effectiveSpeedLimitKmh={effectiveSpeedLimitKmh}
        onRefreshRoadLimit={refreshRoadLimit}
        onPreviewEngineSound={previewEngineSound}
      />
    </div>
  );
}
