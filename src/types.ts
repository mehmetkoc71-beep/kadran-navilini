import type { EngineSoundProfile } from './utils/engineSound';

export type SpeedUnit = 'kmh' | 'mph';
export type TempUnit = 'c' | 'f';
export type GaugeStyle =
  | 'arc'
  | 'twin'
  | 'viper'
  | 'mustang'
  | 'apex'
  | 'porsche'
  | 'turbine'
  | 'chronograph'
  | 'binnacle'
  | 'navcockpit'
  | 'hud';
export type AccentId =
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'neonGreen'
  | 'neonYellow'
  | 'neonCyan'
  | 'neonPink';
export type TrackingMode = 'idle' | 'gps' | 'demo';
export type ThemeMode = 'dark' | 'light';
export type DarkBgId =
  | 'oled'
  | 'midnight'
  | 'carbon'
  | 'slate'
  | 'emerald'
  | 'crimson'
  | 'amber'
  | 'violet';
export type AppView = 'cockpit' | 'stats';

export interface DarkBgPreset {
  id: DarkBgId;
  label: string;
  metaColor: string;
  preview: string;
}

export const DARK_BG_ORDER: readonly DarkBgId[] = [
  'oled',
  'midnight',
  'carbon',
  'slate',
  'emerald',
  'crimson',
  'amber',
  'violet',
];

export const DARK_BG_PRESETS: Record<DarkBgId, DarkBgPreset> = {
  oled: {
    id: 'oled',
    label: 'OLED Siyah',
    metaColor: '#060709',
    preview: '#060709',
  },
  midnight: {
    id: 'midnight',
    label: 'Gece Lacivert',
    metaColor: '#071124',
    preview: 'radial-gradient(circle at 50% 35%, #163366 0%, #071124 72%, #030712 100%)',
  },
  carbon: {
    id: 'carbon',
    label: 'Karbon Dokulu',
    metaColor: '#0d1117',
    preview:
      'repeating-linear-gradient(45deg, #161d29 0 3px, #0b0f16 3px 6px)',
  },
  slate: {
    id: 'slate',
    label: 'Antrasit Metal',
    metaColor: '#131820',
    preview: 'radial-gradient(circle at 50% 32%, #334155 0%, #171e29 68%, #0b0f17 100%)',
  },
  emerald: {
    id: 'emerald',
    label: 'İngiliz Yeşili',
    metaColor: '#051410',
    preview: 'radial-gradient(circle at 50% 35%, #0f4739 0%, #061c17 68%, #030b09 100%)',
  },
  crimson: {
    id: 'crimson',
    label: 'Kızıl Yarış',
    metaColor: '#140609',
    preview: 'radial-gradient(circle at 50% 35%, #5b1322 0%, #1f070c 68%, #0a0305 100%)',
  },
  amber: {
    id: 'amber',
    label: 'Kehribar Kokpit',
    metaColor: '#140b05',
    preview: 'radial-gradient(circle at 50% 35%, #5c310d 0%, #201105 68%, #0b0603 100%)',
  },
  violet: {
    id: 'violet',
    label: 'Kuzey Moru',
    metaColor: '#0b0618',
    preview: 'radial-gradient(circle at 50% 35%, #37206e 0%, #140b2c 68%, #070410 100%)',
  },
};

export interface AccentPreset {
  id: AccentId;
  label: string;
  primary: string;
  soft: string;
  textClass: string;
  bgClass: string;
  ringClass: string;
  isNeon?: boolean;
}

export const ACCENT_PRESETS: Record<AccentId, AccentPreset> = {
  sky: {
    id: 'sky',
    label: 'Mavi',
    primary: '#38bdf8',
    soft: 'rgba(56, 189, 248, 0.16)',
    textClass: 'text-sky-600 dark:text-sky-400',
    bgClass: 'bg-sky-500',
    ringClass: 'focus-visible:ring-sky-500',
  },
  emerald: {
    id: 'emerald',
    label: 'Yeşil',
    primary: '#10b981',
    soft: 'rgba(16, 185, 129, 0.16)',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    bgClass: 'bg-emerald-500',
    ringClass: 'focus-visible:ring-emerald-500',
  },
  amber: {
    id: 'amber',
    label: 'Kehribar',
    primary: '#f59e0b',
    soft: 'rgba(245, 158, 11, 0.16)',
    textClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-500',
    ringClass: 'focus-visible:ring-amber-500',
  },
  rose: {
    id: 'rose',
    label: 'Kırmızı',
    primary: '#f43f5e',
    soft: 'rgba(244, 63, 94, 0.16)',
    textClass: 'text-rose-600 dark:text-rose-400',
    bgClass: 'bg-rose-500',
    ringClass: 'focus-visible:ring-rose-500',
  },
  neonGreen: {
    id: 'neonGreen',
    label: 'Neon Yeşil',
    primary: '#39ff14',
    soft: 'rgba(57, 255, 20, 0.2)',
    textClass: 'text-lime-600 dark:text-[#39ff14]',
    bgClass: 'bg-[#39ff14]',
    ringClass: 'focus-visible:ring-[#39ff14]',
    isNeon: true,
  },
  neonYellow: {
    id: 'neonYellow',
    label: 'Neon Sarı',
    primary: '#f6ff00',
    soft: 'rgba(246, 255, 0, 0.2)',
    textClass: 'text-yellow-600 dark:text-[#f6ff00]',
    bgClass: 'bg-[#f6ff00]',
    ringClass: 'focus-visible:ring-[#f6ff00]',
    isNeon: true,
  },
  neonCyan: {
    id: 'neonCyan',
    label: 'Neon Turkuaz',
    primary: '#00f5ff',
    soft: 'rgba(0, 245, 255, 0.2)',
    textClass: 'text-cyan-600 dark:text-[#00f5ff]',
    bgClass: 'bg-[#00f5ff]',
    ringClass: 'focus-visible:ring-[#00f5ff]',
    isNeon: true,
  },
  neonPink: {
    id: 'neonPink',
    label: 'Neon Pembe',
    primary: '#ff2bd6',
    soft: 'rgba(255, 43, 214, 0.2)',
    textClass: 'text-fuchsia-600 dark:text-[#ff2bd6]',
    bgClass: 'bg-[#ff2bd6]',
    ringClass: 'focus-visible:ring-[#ff2bd6]',
    isNeon: true,
  },
};

export const SPEED_LIMIT_PRESETS_KMH = [50, 70, 80, 90, 110, 120, 140, 0] as const;

export interface SpeedSample {
  t: number;
  speedKmh: number;
}

export interface TripRecord {
  id: string;
  dateISO: string;
  startedAtISO?: string;
  distanceKm: number;
  durationSec: number;
  movingDurationSec?: number;
  overLimitSec?: number;
  speedLimitKmh?: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  source: 'gps' | 'demo';
  samples?: SpeedSample[];
}

export interface TripSummaryDraft {
  startedAtISO: string;
  endedAtISO: string;
  distanceKm: number;
  durationSec: number;
  movingDurationSec: number;
  overLimitSec: number;
  speedLimitKmh: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  source: 'gps' | 'demo';
  samples: SpeedSample[];
}

export interface CockpitSettings {
  unit: SpeedUnit;
  tempUnit: TempUnit;
  gaugeStyle: GaugeStyle;
  accent: AccentId;
  theme: ThemeMode;
  darkBg: DarkBgId;
  speedLimitKmh: number; // 0 means disabled
  autoSpeedLimit: boolean;
  audioAlert: boolean;
  engineSound: boolean;
  engineSoundVolume: number; // 0.1 to 1.0
  engineSoundProfile: EngineSoundProfile;
  calibrationPct: number; // -5 to +5
  maxScaleKmh: number; // 180, 220, 260
  autoStartGps: boolean;
  keepScreenAwake: boolean;
  licensePlate: string;
}

export interface TelemetryState {
  mode: TrackingMode;
  speedKmh: number;
  heading: number | null;
  altitudeM: number | null;
  accuracyM: number | null;
  accelMs2: number;
  latitude: number | null;
  longitude: number | null;
  tripDistanceKm: number;
  tripDurationSec: number;
  movingDurationSec: number;
  overLimitSec: number;
  startedAtISO: string | null;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  samples: SpeedSample[];
  tripSamples: SpeedSample[];
  gpsError: string | null;
  gpsStatus: 'ready' | 'searching' | 'locked' | 'error' | 'demo';
  lastUpdateTs: number | null;
}

export const KMH_TO_MPH = 0.621371;
export const KM_TO_MI = 0.621371;
export const M_TO_FT = 3.28084;

export function convertSpeed(speedKmh: number, unit: SpeedUnit): number {
  const val = unit === 'mph' ? speedKmh * KMH_TO_MPH : speedKmh;
  return Math.max(0, val);
}

export function convertDistance(distanceKm: number, unit: SpeedUnit): number {
  return unit === 'mph' ? distanceKm * KM_TO_MI : distanceKm;
}

export function convertAltitude(altitudeM: number, unit: SpeedUnit): number {
  return unit === 'mph' ? altitudeM * M_TO_FT : altitudeM;
}

export function unitLabel(unit: SpeedUnit): string {
  return unit === 'mph' ? 'mph' : 'km/s';
}

export function distanceLabel(unit: SpeedUnit): string {
  return unit === 'mph' ? 'mil' : 'km';
}

export function altitudeLabel(unit: SpeedUnit): string {
  return unit === 'mph' ? 'ft' : 'm';
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatDurationLong(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs} sa ${mins} dk`;
  }
  if (mins > 0) {
    return `${mins} dk ${secs} sn`;
  }
  return `${secs} sn`;
}

export function downsampleSamples(samples: SpeedSample[], maxPoints = 60): SpeedSample[] {
  if (samples.length <= maxPoints) return samples;
  const step = (samples.length - 1) / (maxPoints - 1);
  const result: SpeedSample[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.round(i * step);
    result.push(samples[Math.min(idx, samples.length - 1)]);
  }
  return result;
}

export function headingToTurkish(deg: number | null): string {
  if (deg === null || Number.isNaN(deg)) return '—';
  const normalized = ((deg % 360) + 360) % 360;
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const idx = Math.round(normalized / 45) % 8;
  return dirs[idx];
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
