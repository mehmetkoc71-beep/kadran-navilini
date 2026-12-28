export const RPM_GPS_MULTIPLIER = 20;
export const RPM_GEAR_MULTIPLIER_STEP = 3;
export const RPM_MIN_GPS_MULTIPLIER = 5;
export const RPM_IDLE = 850;
export const RPM_SCALE_MULTIPLIER = 10;
export const RPM_DIAL_MAX = 5000;
export const RPM_REDLINE_START = 4000;
export const ENGINE_AUDIO_PEAK_SPEED_KMH = 220;

export interface RpmScaleConfig {
  maxRpm: number;
  redlineStartRpm: number;
  minorStepRpm: number;
  majorStepRpm: number;
  labelStepRpm: number;
}

export interface RpmTick {
  rpm: number;
  ratio: number;
  major: boolean;
  label: string | null;
  inRedline: boolean;
}

/**
 * Steps the tachometer RPM-per-km/h multiplier down by 3x on each upshift:
 * Gear 1 -> 20x, Gear 2 -> 17x, Gear 3 -> 14x, Gear 4 -> 11x, Gear 5 -> 8x, Gear 6+ -> 5x floor.
 */
export function getGearRpmMultiplier(gear: number): number {
  if (!Number.isFinite(gear) || gear <= 1) return RPM_GPS_MULTIPLIER;
  const stepDown = (Math.floor(gear) - 1) * RPM_GEAR_MULTIPLIER_STEP;
  return Math.max(RPM_MIN_GPS_MULTIPLIER, RPM_GPS_MULTIPLIER - stepDown);
}

/**
 * Calculates tachometer RPM from GPS speed with a realistic 850 dev/dk idle floor
 * and configurable RPM per km/h progression.
 */
export function calculateRpmFromSpeed(
  speedKmh: number,
  multiplier: number = RPM_GPS_MULTIPLIER,
  idleRpm: number = RPM_IDLE,
): number {
  const safeIdle = Number.isFinite(idleRpm) && idleRpm >= 0 ? idleRpm : RPM_IDLE;
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) return Math.round(safeIdle);
  if (!Number.isFinite(multiplier) || multiplier <= 0) return Math.round(safeIdle);
  return Math.round(safeIdle + speedKmh * multiplier);
}

/**
 * Calculates tachometer display RPM using the stepped gear multiplier
 * so the 20x speed factor drops gradually on each upshift.
 */
export function calculateRpmFromSpeedAndGear(
  speedKmh: number,
  gear: number,
  idleRpm: number = RPM_IDLE,
): number {
  return calculateRpmFromSpeed(speedKmh, getGearRpmMultiplier(gear), idleRpm);
}

/**
 * Tachometer dial scale fixed to 5,000 dev/dk (labels 0..50 x100)
 * with redline beginning at 4,000 dev/dk.
 */
export function getRpmScale(_maxScaleKmh?: number): RpmScaleConfig {
  return {
    maxRpm: RPM_DIAL_MAX,
    redlineStartRpm: RPM_REDLINE_START,
    minorStepRpm: 250,
    majorStepRpm: 500,
    labelStepRpm: 1000,
  };
}

/**
 * Syncs engine sound peak (100% loudness & pitch) to 220 km/h regardless of dial maxScaleKmh.
 */
export function getEngineAudioMaxRpm(_maxScaleKmh?: number): number {
  return calculateRpmFromSpeed(ENGINE_AUDIO_PEAK_SPEED_KMH);
}

/**
 * Builds evenly spaced tick marks and x100 dial labels from 0 up to 50 (5,000 RPM).
 */
export function buildRpmTicks(maxScaleKmh?: number): RpmTick[] {
  const scale = getRpmScale(maxScaleKmh);
  const ticks: RpmTick[] = [];

  for (let rpm = 0; rpm <= scale.maxRpm; rpm += scale.minorStepRpm) {
    const major = rpm % scale.majorStepRpm === 0;
    const showLabel = rpm % scale.labelStepRpm === 0;
    ticks.push({
      rpm,
      ratio: rpm / scale.maxRpm,
      major,
      label: showLabel ? String(rpm / 100) : null,
      inRedline: rpm >= scale.redlineStartRpm,
    });
  }

  return ticks;
}

export function isRpmInRedline(rpm: number, maxScaleKmh?: number): boolean {
  if (!Number.isFinite(rpm) || rpm <= 0) return false;
  return rpm >= getRpmScale(maxScaleKmh).redlineStartRpm;
}

/**
 * Produces a subtle, multi-frequency mechanical idle vibration (±48 RPM peak)
 * so the tachometer needle feels alive while parked at idle (rölanti).
 */
export function computeIdleRpmJitter(timeSec: number): number {
  if (!Number.isFinite(timeSec)) return 0;
  return (
    Math.sin(timeSec * 14.5) * 24 +
    Math.sin(timeSec * 31.3) * 14 +
    Math.sin(timeSec * 53.7) * 10
  );
}

export const SHIFT_RPM_DROP_MS = 380;
export const SHIFT_RPM_HOLD_MS = 110;
export const SHIFT_RPM_CLIMB_MS = 460;
export const SHIFT_RPM_TOTAL_MS = SHIFT_RPM_DROP_MS + SHIFT_RPM_HOLD_MS + SHIFT_RPM_CLIMB_MS;

/**
 * Returns a 0..1 multiplier for tachometer RPM during an upshift:
 * - 0..380 ms: smooth, gradual cosine descent down to 0 (idle rölanti)
 * - 380..490 ms: brief settle at idle
 * - 490..950 ms: smooth cosine climb back up to 1 (live target RPM)
 */
export function computeShiftRpmRatio(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs >= SHIFT_RPM_TOTAL_MS) {
    return 1;
  }
  if (elapsedMs < SHIFT_RPM_DROP_MS) {
    const u = elapsedMs / SHIFT_RPM_DROP_MS;
    return 0.5 * (1 + Math.cos(Math.PI * u));
  }
  if (elapsedMs < SHIFT_RPM_DROP_MS + SHIFT_RPM_HOLD_MS) {
    return 0;
  }
  const u = (elapsedMs - SHIFT_RPM_DROP_MS - SHIFT_RPM_HOLD_MS) / SHIFT_RPM_CLIMB_MS;
  return 0.5 * (1 - Math.cos(Math.PI * u));
}

export function computeShiftDisplayRpm(
  targetRpm: number,
  elapsedMs: number,
  idleRpm: number = RPM_IDLE,
): number {
  const safeIdle = Number.isFinite(idleRpm) && idleRpm >= 0 ? idleRpm : RPM_IDLE;
  const safeTarget = Number.isFinite(targetRpm) ? Math.max(safeIdle, targetRpm) : safeIdle;
  return safeIdle + (safeTarget - safeIdle) * computeShiftRpmRatio(elapsedMs);
}
