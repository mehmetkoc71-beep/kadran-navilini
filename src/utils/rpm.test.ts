import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRpmTicks,
  calculateRpmFromSpeed,
  calculateRpmFromSpeedAndGear,
  computeIdleRpmJitter,
  computeShiftDisplayRpm,
  computeShiftRpmRatio,
  ENGINE_AUDIO_PEAK_SPEED_KMH,
  getEngineAudioMaxRpm,
  getGearRpmMultiplier,
  getRpmScale,
  isRpmInRedline,
  RPM_DIAL_MAX,
  RPM_GEAR_MULTIPLIER_STEP,
  RPM_GPS_MULTIPLIER,
  RPM_IDLE,
  RPM_MIN_GPS_MULTIPLIER,
  SHIFT_RPM_DROP_MS,
  SHIFT_RPM_HOLD_MS,
  SHIFT_RPM_TOTAL_MS,
} from './rpm.ts';

test('calculateRpmFromSpeed rests at 850 RPM idle and climbs at 20x GPS speed', () => {
  assert.equal(RPM_GPS_MULTIPLIER, 20);
  assert.equal(RPM_IDLE, 850);
  assert.equal(calculateRpmFromSpeed(0), 850);
  assert.equal(calculateRpmFromSpeed(-15), 850);
  assert.equal(calculateRpmFromSpeed(Number.NaN), 850);
  assert.equal(calculateRpmFromSpeed(Number.POSITIVE_INFINITY), 850);
  assert.equal(calculateRpmFromSpeed(20), 1250);
  assert.equal(calculateRpmFromSpeed(50), 1850);
  assert.equal(calculateRpmFromSpeed(80), 2450);
  assert.equal(calculateRpmFromSpeed(100), 2850);
  assert.equal(calculateRpmFromSpeed(160), 4050);
  assert.equal(calculateRpmFromSpeed(220), 5250);
});

test('getRpmScale exposes full 5,000 RPM dial scale with redline at 4,000 RPM', () => {
  assert.equal(RPM_DIAL_MAX, 5000);
  const s180 = getRpmScale(180);
  const s220 = getRpmScale(220);
  const s260 = getRpmScale(260);
  const fallback = getRpmScale(0);

  for (const s of [s180, s220, s260, fallback]) {
    assert.equal(s.maxRpm, 5000);
    assert.equal(s.redlineStartRpm, 4000);
    assert.equal(s.majorStepRpm, 500);
    assert.equal(s.minorStepRpm, 250);
    assert.equal(s.labelStepRpm, 1000);
  }
});

test('getEngineAudioMaxRpm peaks exactly at 220 km/h across all dial scales', () => {
  assert.equal(ENGINE_AUDIO_PEAK_SPEED_KMH, 220);
  assert.equal(getEngineAudioMaxRpm(180), 5250);
  assert.equal(getEngineAudioMaxRpm(220), 5250);
  assert.equal(getEngineAudioMaxRpm(260), 5250);
  assert.equal(getEngineAudioMaxRpm(0), 5250);
});

test('buildRpmTicks produces x100 labels from 0 to 50 and marks redline zone at 40+', () => {
  const ticks = buildRpmTicks(220);
  assert.equal(ticks[0].rpm, 0);
  assert.equal(ticks[0].label, '0');
  assert.equal(ticks[0].inRedline, false);

  const minorTick = ticks.find((t) => t.rpm === 250);
  assert.ok(minorTick);
  assert.equal(minorTick.major, false);
  assert.equal(minorTick.label, null);

  const labeled = ticks.filter((t) => t.label !== null).map((t) => t.label);
  assert.deepEqual(labeled, ['0', '10', '20', '30', '40', '50']);

  const tick3500 = ticks.find((t) => t.rpm === 3500);
  assert.ok(tick3500);
  assert.equal(tick3500.major, true);
  assert.equal(tick3500.inRedline, false);

  const tick4000 = ticks.find((t) => t.rpm === 4000);
  assert.ok(tick4000);
  assert.equal(tick4000.label, '40');
  assert.equal(tick4000.inRedline, true);

  const lastTick = ticks[ticks.length - 1];
  assert.equal(lastTick.rpm, 5000);
  assert.equal(lastTick.label, '50');
  assert.equal(lastTick.inRedline, true);
});

test('isRpmInRedline triggers at 4,000 RPM (80% of 5,000 scale)', () => {
  assert.equal(isRpmInRedline(0, 220), false);
  assert.equal(isRpmInRedline(3999, 220), false);
  assert.equal(isRpmInRedline(4000, 220), true);
  assert.equal(isRpmInRedline(5000, 220), true);
});

test('computeIdleRpmJitter stays bounded within ±48 RPM and oscillates around zero', () => {
  assert.equal(computeIdleRpmJitter(Number.NaN), 0);
  const samples = Array.from({ length: 40 }, (_, i) => computeIdleRpmJitter(i * 0.05));
  assert.ok(samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 48.01));
  assert.ok(samples.some((v) => v > 15));
  assert.ok(samples.some((v) => v < -15));
});

test('computeShiftDisplayRpm drops gradually to idle rölanti on upshift and climbs back', () => {
  const target = 2850;
  assert.equal(computeShiftRpmRatio(-1), 1);
  assert.equal(computeShiftRpmRatio(0), 1);
  // Gradual cosine descent: still high early, ~0.5 halfway, 0 at bottom
  assert.ok(computeShiftRpmRatio(SHIFT_RPM_DROP_MS * 0.25) > 0.8);
  const midDrop = computeShiftRpmRatio(SHIFT_RPM_DROP_MS * 0.5);
  assert.ok(midDrop > 0.45 && midDrop < 0.55);
  assert.ok(computeShiftRpmRatio(SHIFT_RPM_DROP_MS * 0.75) < 0.2);
  assert.equal(computeShiftRpmRatio(SHIFT_RPM_DROP_MS + SHIFT_RPM_HOLD_MS / 2), 0);
  assert.equal(computeShiftDisplayRpm(target, SHIFT_RPM_DROP_MS + 10), RPM_IDLE);
  const midClimb = computeShiftDisplayRpm(target, SHIFT_RPM_DROP_MS + SHIFT_RPM_HOLD_MS + 230);
  assert.ok(midClimb > RPM_IDLE && midClimb < target);
  assert.equal(computeShiftDisplayRpm(target, SHIFT_RPM_TOTAL_MS), target);
});

test('getGearRpmMultiplier steps 20x down by 3x on each upshift with a 5x floor', () => {
  assert.equal(RPM_GEAR_MULTIPLIER_STEP, 3);
  assert.equal(RPM_MIN_GPS_MULTIPLIER, 5);
  assert.equal(getGearRpmMultiplier(Number.NaN), 20);
  assert.equal(getGearRpmMultiplier(0), 20);
  assert.equal(getGearRpmMultiplier(1), 20);
  assert.equal(getGearRpmMultiplier(2), 17);
  assert.equal(getGearRpmMultiplier(3), 14);
  assert.equal(getGearRpmMultiplier(4), 11);
  assert.equal(getGearRpmMultiplier(5), 8);
  assert.equal(getGearRpmMultiplier(6), 5);
  assert.equal(getGearRpmMultiplier(7), 5);
  assert.equal(getGearRpmMultiplier(12), 5);
  assert.equal(getGearRpmMultiplier(2.9), 17);
});

test('calculateRpmFromSpeedAndGear drops RPM by 3x per km/h at every gear upshift boundary', () => {
  assert.equal(calculateRpmFromSpeedAndGear(0, 1), 850);
  assert.equal(calculateRpmFromSpeedAndGear(20, 1), 1250);
  // 1 -> 2 at 30 km/h: 20x (1450) -> 17x (1360)
  assert.ok(calculateRpmFromSpeedAndGear(30, 2) < calculateRpmFromSpeedAndGear(30, 1));
  assert.equal(calculateRpmFromSpeedAndGear(30, 2), 1360);
  // 2 -> 3 at 60 km/h: 17x (1870) -> 14x (1690)
  assert.equal(calculateRpmFromSpeedAndGear(60, 3), 1690);
  // 4 -> 5 at 120 km/h: 11x (2170) -> 8x (1810)
  assert.equal(calculateRpmFromSpeedAndGear(120, 5), 1810);
  // 5 -> 6 at 150 km/h: 8x (2050) -> 5x (1600)
  assert.equal(calculateRpmFromSpeedAndGear(150, 6), 1600);
  // 220 km/h in 8th gear stays clamped at 5x floor
  assert.equal(calculateRpmFromSpeedAndGear(220, 8), 1950);
});
