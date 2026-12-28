import { useCallback, useEffect, useState } from 'react';
import { CockpitSettings, DARK_BG_PRESETS, TripRecord } from '../types';

const SETTINGS_KEY = 'kadran_auto_settings_v1';
const AUTO_GPS_MIGRATION_KEY = 'kadran_auto_gps_default_v2';
const AUTO_LIMIT_MIGRATION_KEY = 'kadran_auto_limit_default_v1';
const ODOMETER_KEY = 'kadran_auto_odometer_km_v1';
const TRIPS_KEY = 'kadran_auto_trips_v1';

const DEFAULT_SETTINGS: CockpitSettings = {
  unit: 'kmh',
  tempUnit: 'c',
  gaugeStyle: 'arc',
  accent: 'sky',
  theme: 'dark',
  darkBg: 'oled',
  speedLimitKmh: 90,
  autoSpeedLimit: true,
  audioAlert: true,
  engineSound: true,
  engineSoundVolume: 0.6,
  engineSoundProfile: 'v8',
  calibrationPct: 0,
  maxScaleKmh: 220,
  autoStartGps: true,
  keepScreenAwake: false,
  licensePlate: '',
};

function readInitialSettings(): CockpitSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const merged: CockpitSettings = raw
      ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
      : { ...DEFAULT_SETTINGS };

    if (!window.localStorage.getItem(AUTO_GPS_MIGRATION_KEY)) {
      merged.autoStartGps = true;
      window.localStorage.setItem(AUTO_GPS_MIGRATION_KEY, '1');
    }
    if (!window.localStorage.getItem(AUTO_LIMIT_MIGRATION_KEY)) {
      merged.autoSpeedLimit = true;
      window.localStorage.setItem(AUTO_LIMIT_MIGRATION_KEY, '1');
    }
    const rawStyle = merged.gaugeStyle as string;
    if (rawStyle === 'sport') merged.gaugeStyle = 'porsche';
    if (rawStyle === 'bar') merged.gaugeStyle = 'turbine';
    if (!merged.darkBg || !(merged.darkBg in DARK_BG_PRESETS)) {
      merged.darkBg = 'oled';
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<CockpitSettings>(readInitialSettings);

  const [odometerKm, setOdometerKm] = useState<number>(() => {
    try {
      const val = Number(window.localStorage.getItem(ODOMETER_KEY) ?? '0');
      return Number.isFinite(val) && val >= 0 ? val : 0;
    } catch {
      return 0;
    }
  });

  const [trips, setTrips] = useState<TripRecord[]>(() => {
    try {
      const raw = window.localStorage.getItem(TRIPS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      const bgMeta = DARK_BG_PRESETS[settings.darkBg]?.metaColor ?? '#060709';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bgMeta);
    } else {
      root.classList.remove('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f4f5f7');
    }
  }, [settings.theme, settings.darkBg]);

  const updateSettings = useCallback((patch: Partial<CockpitSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addOdometerDelta = useCallback((deltaKm: number) => {
    if (deltaKm <= 0 || !Number.isFinite(deltaKm)) return;
    setOdometerKm((prev) => {
      const next = prev + deltaKm;
      try {
        window.localStorage.setItem(ODOMETER_KEY, next.toFixed(4));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const resetOdometer = useCallback(() => {
    setOdometerKm(0);
    try {
      window.localStorage.setItem(ODOMETER_KEY, '0');
    } catch {
      // ignore
    }
  }, []);

  const saveTrip = useCallback((trip: Omit<TripRecord, 'id' | 'dateISO'>) => {
    const record: TripRecord = {
      ...trip,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dateISO: new Date().toISOString(),
    };
    setTrips((prev) => {
      const next = [record, ...prev].slice(0, 30);
      try {
        window.localStorage.setItem(TRIPS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    return record;
  }, []);

  const deleteTrip = useCallback((id: string) => {
    setTrips((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        window.localStorage.setItem(TRIPS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearTrips = useCallback(() => {
    setTrips([]);
    try {
      window.localStorage.removeItem(TRIPS_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    settings,
    updateSettings,
    odometerKm,
    addOdometerDelta,
    resetOdometer,
    trips,
    saveTrip,
    deleteTrip,
    clearTrips,
  };
}
