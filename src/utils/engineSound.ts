import { ENGINE_AUDIO_PEAK_SPEED_KMH, getEngineAudioMaxRpm, RPM_IDLE } from './rpm.ts';

export type EngineSoundProfile =
  | 'v8'
  | 'viper'
  | 'mustang'
  | 'f1'
  | 'turbo'
  | 'electric'
  | 'flatplane'
  | 'rotary';

export interface EngineSoundProfileConfig {
  id: EngineSoundProfile;
  label: string;
  hint: string;
  oscMainType: OscillatorType;
  oscSubType: OscillatorType;
  oscHarmonicType: OscillatorType;
  oscWhineType: OscillatorType;
  baseHz: number;
  maxHzDelta: number;
  rpmExponent: number;
  subRatio: number;
  harmonicRatio: number;
  whineRatio: number;
  filterBaseHz: number;
  filterRangeHz: number;
  filterBoostHz: number;
  filterMaxHz: number;
  filterQBase: number;
  filterQRpm: number;
  subBaseGain: number;
  subRpmDrop: number;
  harmonicBaseGain: number;
  harmonicRpmGain: number;
  whineThreshold: number;
  whineScale: number;
  noiseBaseGain: number;
  noiseRpmGain: number;
  noiseBoostGain: number;
  distortionAmount: number;
  idleLfoHz: number;
  idlePitchDepthHz: number;
  idleFilterDepthHz: number;
  idleGainDepth: number;
  idleFloor: number;
  rpmMasterSpan: number;
}

export const ENGINE_SOUND_PROFILES: Record<EngineSoundProfile, EngineSoundProfileConfig> = {
  v8: {
    id: 'v8',
    label: 'V8 Yarış',
    hint: 'Derin kükreme',
    oscMainType: 'sawtooth',
    oscSubType: 'triangle',
    oscHarmonicType: 'sawtooth',
    oscWhineType: 'sine',
    baseHz: 52,
    maxHzDelta: 196,
    rpmExponent: 0.92,
    subRatio: 0.5,
    harmonicRatio: 1.995,
    whineRatio: 3.5,
    filterBaseHz: 185,
    filterRangeHz: 2350,
    filterBoostHz: 520,
    filterMaxHz: 3600,
    filterQBase: 1.8,
    filterQRpm: 2.1,
    subBaseGain: 0.34,
    subRpmDrop: 0.08,
    harmonicBaseGain: 0.08,
    harmonicRpmGain: 0.36,
    whineThreshold: 0.18,
    whineScale: 0.095,
    noiseBaseGain: 0.03,
    noiseRpmGain: 0.13,
    noiseBoostGain: 0.05,
    distortionAmount: 14,
    idleLfoHz: 4.2,
    idlePitchDepthHz: 3.8,
    idleFilterDepthHz: 68,
    idleGainDepth: 0.022,
    idleFloor: 0.13,
    rpmMasterSpan: 0.48,
  },
  viper: {
    id: 'viper',
    label: 'Viper GTS V10',
    hint: '8.0L ham V10 homurtusu',
    oscMainType: 'sawtooth',
    oscSubType: 'triangle',
    oscHarmonicType: 'sawtooth',
    oscWhineType: 'sawtooth',
    baseHz: 46,
    maxHzDelta: 248,
    rpmExponent: 0.91,
    subRatio: 0.503,
    harmonicRatio: 2.5,
    whineRatio: 3.75,
    filterBaseHz: 215,
    filterRangeHz: 2850,
    filterBoostHz: 690,
    filterMaxHz: 4400,
    filterQBase: 2.3,
    filterQRpm: 2.5,
    subBaseGain: 0.36,
    subRpmDrop: 0.07,
    harmonicBaseGain: 0.14,
    harmonicRpmGain: 0.4,
    whineThreshold: 0.14,
    whineScale: 0.12,
    noiseBaseGain: 0.042,
    noiseRpmGain: 0.18,
    noiseBoostGain: 0.075,
    distortionAmount: 24,
    idleLfoHz: 5.2,
    idlePitchDepthHz: 4.8,
    idleFilterDepthHz: 84,
    idleGainDepth: 0.028,
    idleFloor: 0.14,
    rpmMasterSpan: 0.5,
  },
  mustang: {
    id: 'mustang',
    label: 'Mustang Mach 1',
    hint: 'Klasik Amerikan V8',
    oscMainType: 'sawtooth',
    oscSubType: 'triangle',
    oscHarmonicType: 'square',
    oscWhineType: 'sine',
    baseHz: 39,
    maxHzDelta: 176,
    rpmExponent: 0.93,
    subRatio: 0.495,
    harmonicRatio: 1.5,
    whineRatio: 3.0,
    filterBaseHz: 165,
    filterRangeHz: 2050,
    filterBoostHz: 490,
    filterMaxHz: 3250,
    filterQBase: 1.9,
    filterQRpm: 1.9,
    subBaseGain: 0.44,
    subRpmDrop: 0.09,
    harmonicBaseGain: 0.11,
    harmonicRpmGain: 0.34,
    whineThreshold: 0.2,
    whineScale: 0.085,
    noiseBaseGain: 0.036,
    noiseRpmGain: 0.15,
    noiseBoostGain: 0.06,
    distortionAmount: 21,
    idleLfoHz: 3.1,
    idlePitchDepthHz: 5.8,
    idleFilterDepthHz: 94,
    idleGainDepth: 0.036,
    idleFloor: 0.145,
    rpmMasterSpan: 0.49,
  },
  f1: {
    id: 'f1',
    label: 'F1 V10',
    hint: 'Tiz devir çığlığı',
    oscMainType: 'sawtooth',
    oscSubType: 'sawtooth',
    oscHarmonicType: 'sawtooth',
    oscWhineType: 'sine',
    baseHz: 112,
    maxHzDelta: 372,
    rpmExponent: 1.0,
    subRatio: 0.5,
    harmonicRatio: 2.5,
    whineRatio: 4.0,
    filterBaseHz: 520,
    filterRangeHz: 3600,
    filterBoostHz: 680,
    filterMaxHz: 5200,
    filterQBase: 2.8,
    filterQRpm: 2.6,
    subBaseGain: 0.16,
    subRpmDrop: 0.06,
    harmonicBaseGain: 0.16,
    harmonicRpmGain: 0.42,
    whineThreshold: 0.08,
    whineScale: 0.16,
    noiseBaseGain: 0.025,
    noiseRpmGain: 0.16,
    noiseBoostGain: 0.06,
    distortionAmount: 20,
    idleLfoHz: 7.6,
    idlePitchDepthHz: 5.5,
    idleFilterDepthHz: 95,
    idleGainDepth: 0.018,
    idleFloor: 0.12,
    rpmMasterSpan: 0.46,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo Spor',
    hint: 'Islık ve gürleme',
    oscMainType: 'square',
    oscSubType: 'triangle',
    oscHarmonicType: 'sawtooth',
    oscWhineType: 'sine',
    baseHz: 64,
    maxHzDelta: 224,
    rpmExponent: 0.9,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    whineRatio: 7.2,
    filterBaseHz: 220,
    filterRangeHz: 2550,
    filterBoostHz: 620,
    filterMaxHz: 4200,
    filterQBase: 2.4,
    filterQRpm: 2.5,
    subBaseGain: 0.3,
    subRpmDrop: 0.06,
    harmonicBaseGain: 0.1,
    harmonicRpmGain: 0.32,
    whineThreshold: 0.06,
    whineScale: 0.19,
    noiseBaseGain: 0.05,
    noiseRpmGain: 0.2,
    noiseBoostGain: 0.08,
    distortionAmount: 16,
    idleLfoHz: 3.6,
    idlePitchDepthHz: 3.1,
    idleFilterDepthHz: 58,
    idleGainDepth: 0.024,
    idleFloor: 0.13,
    rpmMasterSpan: 0.47,
  },
  electric: {
    id: 'electric',
    label: 'Elektrikli Hiper',
    hint: 'Fütüristik ıslık',
    oscMainType: 'sine',
    oscSubType: 'triangle',
    oscHarmonicType: 'sine',
    oscWhineType: 'triangle',
    baseHz: 120,
    maxHzDelta: 620,
    rpmExponent: 1.05,
    subRatio: 0.5,
    harmonicRatio: 2.0,
    whineRatio: 3.0,
    filterBaseHz: 680,
    filterRangeHz: 3800,
    filterBoostHz: 450,
    filterMaxHz: 5400,
    filterQBase: 1.4,
    filterQRpm: 1.2,
    subBaseGain: 0.14,
    subRpmDrop: 0.04,
    harmonicBaseGain: 0.14,
    harmonicRpmGain: 0.28,
    whineThreshold: 0.02,
    whineScale: 0.18,
    noiseBaseGain: 0.008,
    noiseRpmGain: 0.04,
    noiseBoostGain: 0.02,
    distortionAmount: 0,
    idleLfoHz: 2.1,
    idlePitchDepthHz: 1.4,
    idleFilterDepthHz: 24,
    idleGainDepth: 0.008,
    idleFloor: 0.1,
    rpmMasterSpan: 0.48,
  },
  flatplane: {
    id: 'flatplane',
    label: 'Hırçın V12',
    hint: 'Vahşi hırlama',
    oscMainType: 'sawtooth',
    oscSubType: 'square',
    oscHarmonicType: 'sawtooth',
    oscWhineType: 'sawtooth',
    baseHz: 58,
    maxHzDelta: 310,
    rpmExponent: 0.88,
    subRatio: 0.498,
    harmonicRatio: 2.99,
    whineRatio: 4.5,
    filterBaseHz: 240,
    filterRangeHz: 3450,
    filterBoostHz: 780,
    filterMaxHz: 4900,
    filterQBase: 2.9,
    filterQRpm: 2.8,
    subBaseGain: 0.36,
    subRpmDrop: 0.05,
    harmonicBaseGain: 0.18,
    harmonicRpmGain: 0.46,
    whineThreshold: 0.12,
    whineScale: 0.14,
    noiseBaseGain: 0.055,
    noiseRpmGain: 0.22,
    noiseBoostGain: 0.095,
    distortionAmount: 32,
    idleLfoHz: 6.2,
    idlePitchDepthHz: 6.4,
    idleFilterDepthHz: 112,
    idleGainDepth: 0.03,
    idleFloor: 0.14,
    rpmMasterSpan: 0.49,
  },
  rotary: {
    id: 'rotary',
    label: 'Wankel Hırıltı',
    hint: 'Çift rotor brap-brap',
    oscMainType: 'sawtooth',
    oscSubType: 'sawtooth',
    oscHarmonicType: 'square',
    oscWhineType: 'sine',
    baseHz: 78,
    maxHzDelta: 345,
    rpmExponent: 0.94,
    subRatio: 0.502,
    harmonicRatio: 1.333,
    whineRatio: 5.2,
    filterBaseHz: 340,
    filterRangeHz: 3200,
    filterBoostHz: 720,
    filterMaxHz: 4800,
    filterQBase: 3.4,
    filterQRpm: 2.9,
    subBaseGain: 0.24,
    subRpmDrop: 0.04,
    harmonicBaseGain: 0.22,
    harmonicRpmGain: 0.4,
    whineThreshold: 0.1,
    whineScale: 0.15,
    noiseBaseGain: 0.048,
    noiseRpmGain: 0.2,
    noiseBoostGain: 0.085,
    distortionAmount: 28,
    idleLfoHz: 9.2,
    idlePitchDepthHz: 7.2,
    idleFilterDepthHz: 118,
    idleGainDepth: 0.036,
    idleFloor: 0.14,
    rpmMasterSpan: 0.48,
  },
};

export const ENGINE_SOUND_PROFILE_ORDER: readonly EngineSoundProfile[] = [
  'v8',
  'viper',
  'mustang',
  'f1',
  'turbo',
  'electric',
  'flatplane',
  'rotary',
];

export interface EngineSoundParams {
  profile: EngineSoundProfile;
  normalizedRpm: number; // 0..1
  throttleBoost: number; // 0..1 derived from positive acceleration
  fundamentalHz: number;
  subHz: number;
  harmonicHz: number;
  whineHz: number;
  filterCutoffHz: number;
  filterQ: number;
  noiseCutoffHz: number;
  subGain: number;
  harmonicGain: number;
  whineGain: number;
  noiseGain: number;
  masterGain: number;
  idleFactor: number; // 1.0 at 0 km/h (full rölanti lope), fading smoothly to 0 by ~14% RPM
  idleLfoHz: number;
  idlePitchDepthHz: number;
  idleFilterDepthHz: number;
  idleGainDepth: number;
}

export const ENGINE_AUDIO_RAMP_KNEE_KMH = 120;
export const ENGINE_SOUND_BOOST_MULTIPLIER = 3;
export const STUDIO_SAMPLE_RATE = 48000;
export const STUDIO_BIT_DEPTH = 24;

/**
 * Two-stage progressive engine audio curve:
 * - 0..120 km/h: gentle, relaxed climb so 60–70 km/h never screams (~10–12% intensity).
 * - 120..220 km/h: over 2× faster surge into full 100% peak roar.
 */
export function computeEngineAudioCurve(normalizedRpm: number): number {
  const x = Number.isFinite(normalizedRpm) ? Math.max(0, Math.min(1, normalizedRpm)) : 0;
  const knee = Math.max(0.1, Math.min(0.9, ENGINE_AUDIO_RAMP_KNEE_KMH / ENGINE_AUDIO_PEAK_SPEED_KMH));
  const kneeLevel = 0.28;

  if (x <= knee) {
    return kneeLevel * Math.pow(x / knee, 1.55);
  }
  const u = (x - knee) / (1 - knee);
  return kneeLevel + (1 - kneeLevel) * (0.55 * u + 0.45 * u * u);
}

/**
 * Computes Web Audio synthesizer parameters for the selected motorsport engine profile
 * driven by tachometer RPM and live acceleration.
 */
export function computeEngineSoundParams(
  rpm: number,
  maxScaleKmh: number,
  accelMs2: number,
  volume: number = 0.6,
  profile: EngineSoundProfile = 'v8',
): EngineSoundParams {
  const cfg = ENGINE_SOUND_PROFILES[profile] ?? ENGINE_SOUND_PROFILES.v8;
  const safeRpm = Number.isFinite(rpm) && rpm > RPM_IDLE ? rpm : RPM_IDLE;
  const safeVol = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
  const maxRpm = getEngineAudioMaxRpm(maxScaleKmh);
  const rpmSpan = Math.max(1, maxRpm - RPM_IDLE);

  const normalizedRpm = Math.max(0, Math.min(1, (safeRpm - RPM_IDLE) / rpmSpan));
  const audioCurve = computeEngineAudioCurve(normalizedRpm);
  const safeAccel = Number.isFinite(accelMs2) ? Math.max(-4, Math.min(6, accelMs2)) : 0;
  const throttleBoost = Math.max(0, Math.min(1, safeAccel / 3.2));

  const rpmCurve = Math.pow(audioCurve, cfg.rpmExponent);

  const fundamentalHz = cfg.baseHz + rpmCurve * cfg.maxHzDelta;
  const subHz = fundamentalHz * cfg.subRatio;
  const harmonicHz = fundamentalHz * cfg.harmonicRatio;
  const whineHz = fundamentalHz * cfg.whineRatio;

  const filterCutoffHz = Math.min(
    cfg.filterMaxHz,
    cfg.filterBaseHz +
      Math.pow(audioCurve, 1.15) * cfg.filterRangeHz +
      throttleBoost * cfg.filterBoostHz * (0.35 + 0.65 * audioCurve),
  );
  const filterQ = cfg.filterQBase + audioCurve * cfg.filterQRpm + throttleBoost * 0.45;

  const noiseCutoffHz = 320 + audioCurve * 2100 + throttleBoost * 340;

  const subGain = Math.max(0.05, cfg.subBaseGain - audioCurve * cfg.subRpmDrop);
  const harmonicGain =
    cfg.harmonicBaseGain + Math.pow(audioCurve, 1.05) * cfg.harmonicRpmGain + throttleBoost * 0.04;
  const whineGain = Math.pow(Math.max(0, audioCurve - cfg.whineThreshold * 0.65), 1.35) * cfg.whineScale;
  const noiseGain = cfg.noiseBaseGain + audioCurve * cfg.noiseRpmGain + throttleBoost * cfg.noiseBoostGain;

  const idleFactor = Math.max(0, Math.min(1, 1 - normalizedRpm / 0.14));
  const idleLfoHz = cfg.idleLfoHz;
  const idlePitchDepthHz = cfg.idlePitchDepthHz * idleFactor;
  const idleFilterDepthHz = cfg.idleFilterDepthHz * idleFactor;
  const idleGainDepth = cfg.idleGainDepth * idleFactor * safeVol * ENGINE_SOUND_BOOST_MULTIPLIER;

  const accelGainBoost = throttleBoost * (0.04 + 0.06 * audioCurve);
  const rawMaster = cfg.idleFloor + audioCurve * cfg.rpmMasterSpan + accelGainBoost;
  const masterGain = Math.min(0.72, rawMaster) * safeVol * ENGINE_SOUND_BOOST_MULTIPLIER;

  return {
    profile: cfg.id,
    normalizedRpm,
    throttleBoost,
    fundamentalHz,
    subHz,
    harmonicHz,
    whineHz,
    filterCutoffHz,
    filterQ,
    noiseCutoffHz,
    subGain,
    harmonicGain,
    whineGain,
    noiseGain,
    masterGain,
    idleFactor,
    idleLfoHz,
    idlePitchDepthHz,
    idleFilterDepthHz,
    idleGainDepth,
  };
}

/**
 * Generates a warm soft-clipping WaveShaper curve for subtle exhaust grit.
 */
export function buildExhaustDistortionCurve(amount: number = 14, samples: number = 256): Float32Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const k = Math.max(0, amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export const GEAR_SHIFT_STEP_KMH = 30;
export const GEAR_SHIFT_HYSTERESIS_KMH = 3;

export interface GearShiftEvaluation {
  nextGear: number;
  didUpshift: boolean;
  didDownshift: boolean;
}

/**
 * Evaluates gear transitions every `stepKmh` (default 30 km/h).
 * Uses hysteresis on downshifts so slight GPS jitter near a 30 km/h boundary
 * does not repeatedly re-trigger upshift sounds.
 */
export function evaluateGearShift(
  speedKmh: number,
  lastGear: number,
  stepKmh: number = GEAR_SHIFT_STEP_KMH,
  downshiftHysteresisKmh: number = GEAR_SHIFT_HYSTERESIS_KMH,
): GearShiftEvaluation {
  const safeSpeed = Number.isFinite(speedKmh) && speedKmh > 0 ? speedKmh : 0;
  const safeStep = Number.isFinite(stepKmh) && stepKmh > 0 ? stepKmh : GEAR_SHIFT_STEP_KMH;
  const safeLast = Number.isFinite(lastGear) && lastGear >= 1 ? Math.floor(lastGear) : 1;
  const rawGear = Math.floor(safeSpeed / safeStep) + 1;

  if (rawGear > safeLast) {
    return { nextGear: rawGear, didUpshift: true, didDownshift: false };
  }

  if (rawGear < safeLast) {
    if (safeSpeed === 0) {
      return { nextGear: 1, didUpshift: false, didDownshift: safeLast > 1 };
    }
    const downshiftThreshold = (safeLast - 1) * safeStep - Math.max(0, downshiftHysteresisKmh);
    if (safeSpeed <= downshiftThreshold) {
      return { nextGear: rawGear, didUpshift: false, didDownshift: true };
    }
  }

  return { nextGear: safeLast, didUpshift: false, didDownshift: false };
}

export interface GearShiftParams {
  profile: EngineSoundProfile;
  cutDurationSec: number;
  cutDepth: number; // multiplier on masterGain during shift cut (0..1)
  pitchDropRatio: number; // multiplier on oscillator frequencies during shift (0..1)
  popGain: number;
  popCutoffHz: number;
  popDurationSec: number;
  thudGain: number;
  thudStartHz: number;
  thudEndHz: number;
  bovGain: number; // turbo blow-off valve hiss
  bovStartHz: number;
  bovEndHz: number;
  bovDurationSec: number;
  chirpGain: number; // electric inverter shift pulse
  chirpStartHz: number;
  chirpEndHz: number;
}

/**
 * Returns profile-specific synthesis parameters for a silky, zero-crack studio upshift.
 * Gains are pre-balanced for the 3x boost and soft-knee limiter so transitions sound warm
 * and refined rather than producing a harsh "çat" transient.
 */
export function computeGearShiftParams(
  profile: EngineSoundProfile = 'v8',
  volume: number = 0.6,
): GearShiftParams {
  const safeVol =
    (Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0) *
    ENGINE_SOUND_BOOST_MULTIPLIER;

  switch (profile) {
    case 'viper':
      return {
        profile: 'viper',
        cutDurationSec: 0.145,
        cutDepth: 0.62,
        pitchDropRatio: 0.8,
        popGain: 0.13 * safeVol,
        popCutoffHz: 920,
        popDurationSec: 0.22,
        thudGain: 0.095 * safeVol,
        thudStartHz: 112,
        thudEndHz: 44,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'mustang':
      return {
        profile: 'mustang',
        cutDurationSec: 0.165,
        cutDepth: 0.64,
        pitchDropRatio: 0.82,
        popGain: 0.12 * safeVol,
        popCutoffHz: 620,
        popDurationSec: 0.24,
        thudGain: 0.115 * safeVol,
        thudStartHz: 98,
        thudEndHz: 38,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'f1':
      return {
        profile: 'f1',
        cutDurationSec: 0.115,
        cutDepth: 0.66,
        pitchDropRatio: 0.81,
        popGain: 0.1 * safeVol,
        popCutoffHz: 1280,
        popDurationSec: 0.15,
        thudGain: 0.06 * safeVol,
        thudStartHz: 138,
        thudEndHz: 62,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'turbo':
      return {
        profile: 'turbo',
        cutDurationSec: 0.175,
        cutDepth: 0.65,
        pitchDropRatio: 0.83,
        popGain: 0.085 * safeVol,
        popCutoffHz: 860,
        popDurationSec: 0.19,
        thudGain: 0.075 * safeVol,
        thudStartHz: 112,
        thudEndHz: 46,
        bovGain: 0.125 * safeVol,
        bovStartHz: 2800,
        bovEndHz: 880,
        bovDurationSec: 0.34,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'electric':
      return {
        profile: 'electric',
        cutDurationSec: 0.11,
        cutDepth: 0.78,
        pitchDropRatio: 0.88,
        popGain: 0,
        popCutoffHz: 0,
        popDurationSec: 0,
        thudGain: 0.04 * safeVol,
        thudStartHz: 155,
        thudEndHz: 78,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0.085 * safeVol,
        chirpStartHz: 520,
        chirpEndHz: 960,
      };
    case 'flatplane':
      return {
        profile: 'flatplane',
        cutDurationSec: 0.135,
        cutDepth: 0.6,
        pitchDropRatio: 0.79,
        popGain: 0.145 * safeVol,
        popCutoffHz: 1050,
        popDurationSec: 0.22,
        thudGain: 0.1 * safeVol,
        thudStartHz: 124,
        thudEndHz: 46,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'rotary':
      return {
        profile: 'rotary',
        cutDurationSec: 0.13,
        cutDepth: 0.62,
        pitchDropRatio: 0.8,
        popGain: 0.125 * safeVol,
        popCutoffHz: 1180,
        popDurationSec: 0.19,
        thudGain: 0.07 * safeVol,
        thudStartHz: 148,
        thudEndHz: 58,
        bovGain: 0.08 * safeVol,
        bovStartHz: 2400,
        bovEndHz: 960,
        bovDurationSec: 0.22,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
    case 'v8':
    default:
      return {
        profile: 'v8',
        cutDurationSec: 0.155,
        cutDepth: 0.63,
        pitchDropRatio: 0.82,
        popGain: 0.11 * safeVol,
        popCutoffHz: 720,
        popDurationSec: 0.21,
        thudGain: 0.085 * safeVol,
        thudStartHz: 106,
        thudEndHz: 42,
        bovGain: 0,
        bovStartHz: 0,
        bovEndHz: 0,
        bovDurationSec: 0,
        chirpGain: 0,
        chirpStartHz: 0,
        chirpEndHz: 0,
      };
  }
}
