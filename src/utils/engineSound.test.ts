import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExhaustDistortionCurve,
  computeEngineAudioCurve,
  computeEngineSoundParams,
  computeGearShiftParams,
  ENGINE_AUDIO_RAMP_KNEE_KMH,
  ENGINE_SOUND_BOOST_MULTIPLIER,
  ENGINE_SOUND_PROFILE_ORDER,
  ENGINE_SOUND_PROFILES,
  evaluateGearShift,
  STUDIO_BIT_DEPTH,
  STUDIO_SAMPLE_RATE,
} from './engineSound.ts';

test('computeEngineSoundParams rises monotonically with RPM across all profiles', () => {
  for (const profile of ENGINE_SOUND_PROFILE_ORDER) {
    const idle = computeEngineSoundParams(850, 220, 0, 0.6, profile);
    const cruise = computeEngineSoundParams(2450, 220, 0, 0.6, profile);
    const peak220 = computeEngineSoundParams(5250, 220, 0, 0.6, profile);

    assert.equal(idle.profile, profile);
    assert.equal(idle.normalizedRpm, 0);
    assert.equal(peak220.normalizedRpm, 1);
    assert.ok(idle.fundamentalHz < cruise.fundamentalHz);
    assert.ok(cruise.fundamentalHz < peak220.fundamentalHz);
    assert.ok(idle.filterCutoffHz < cruise.filterCutoffHz);
    assert.ok(cruise.filterCutoffHz < peak220.filterCutoffHz);
    assert.ok(idle.masterGain < cruise.masterGain);
    assert.ok(cruise.masterGain < peak220.masterGain);
    assert.ok(peak220.whineGain > idle.whineGain);
  }
});

test('all 8 engine profiles have distinct sonic characteristics', () => {
  assert.equal(ENGINE_SOUND_PROFILE_ORDER.length, 8);
  const v8 = computeEngineSoundParams(3600, 220, 1, 0.6, 'v8');
  const viper = computeEngineSoundParams(3600, 220, 1, 0.6, 'viper');
  const mustang = computeEngineSoundParams(3600, 220, 1, 0.6, 'mustang');
  const f1 = computeEngineSoundParams(3600, 220, 1, 0.6, 'f1');
  const turbo = computeEngineSoundParams(3600, 220, 1, 0.6, 'turbo');
  const ev = computeEngineSoundParams(3600, 220, 1, 0.6, 'electric');
  const v12 = computeEngineSoundParams(3600, 220, 1, 0.6, 'flatplane');
  const rotary = computeEngineSoundParams(3600, 220, 1, 0.6, 'rotary');

  assert.ok(f1.fundamentalHz > v8.fundamentalHz * 1.5);
  assert.ok(turbo.whineHz > v8.whineHz * 1.8);
  assert.ok(ev.noiseGain < v8.noiseGain);
  assert.equal(ENGINE_SOUND_PROFILES.electric.distortionAmount, 0);
  assert.ok(ENGINE_SOUND_PROFILES.f1.distortionAmount > ENGINE_SOUND_PROFILES.v8.distortionAmount);
  // Viper GTS V10 has higher peak harmonic rasp and distortion than standard V8
  assert.ok(viper.fundamentalHz > mustang.fundamentalHz);
  assert.ok(ENGINE_SOUND_PROFILES.viper.distortionAmount > ENGINE_SOUND_PROFILES.v8.distortionAmount);
  // Mustang Mach 1 V8 has deeper bass sub gain and slower lopier cammed idle than V8 race
  assert.ok(mustang.subGain > v8.subGain);
  assert.ok(ENGINE_SOUND_PROFILES.mustang.idleLfoHz < ENGINE_SOUND_PROFILES.v8.idleLfoHz);
  assert.ok(ENGINE_SOUND_PROFILES.mustang.idlePitchDepthHz > ENGINE_SOUND_PROFILES.v8.idlePitchDepthHz);
  // Growling new profiles have heavier exhaust distortion and nastier idle chop
  assert.ok(ENGINE_SOUND_PROFILES.flatplane.distortionAmount > ENGINE_SOUND_PROFILES.f1.distortionAmount);
  assert.ok(ENGINE_SOUND_PROFILES.rotary.idleLfoHz > ENGINE_SOUND_PROFILES.flatplane.idleLfoHz);
  assert.ok(v12.filterQ > v8.filterQ);
  assert.ok(rotary.harmonicGain > v8.harmonicGain * 0.8);
});

test('computeEngineSoundParams boosts presence on positive acceleration and respects volume=0', () => {
  const steady = computeEngineSoundParams(2600, 220, 0, 0.6, 'v8');
  const accel = computeEngineSoundParams(2600, 220, 2.5, 0.6, 'v8');
  const muted = computeEngineSoundParams(4600, 220, 2.5, 0, 'f1');

  assert.ok(accel.filterCutoffHz > steady.filterCutoffHz);
  assert.ok(accel.masterGain > steady.masterGain);
  assert.ok(accel.noiseGain > steady.noiseGain);
  assert.equal(muted.masterGain, 0);
});

test('computeEngineSoundParams clamps invalid and extreme values safely', () => {
  const bad = computeEngineSoundParams(Number.NaN, 220, Number.POSITIVE_INFINITY, 2);
  const over = computeEngineSoundParams(9999, 220, -20, 1);
  const neg = computeEngineSoundParams(-500, 220, 0, -1);

  assert.equal(bad.normalizedRpm, 0);
  assert.equal(over.normalizedRpm, 1);
  assert.equal(neg.normalizedRpm, 0);
  assert.equal(neg.masterGain, 0);
  assert.equal(ENGINE_SOUND_BOOST_MULTIPLIER, 3);
  assert.ok(over.filterCutoffHz <= 3600);
  assert.ok(
    over.masterGain >= 0.58 * ENGINE_SOUND_BOOST_MULTIPLIER &&
      over.masterGain <= 0.72 * ENGINE_SOUND_BOOST_MULTIPLIER + 1e-6,
  );
  const fullThrottle = computeEngineSoundParams(5250, 220, 4, 1);
  assert.ok(
    fullThrottle.masterGain > 0.65 * ENGINE_SOUND_BOOST_MULTIPLIER &&
      fullThrottle.masterGain <= 0.72 * ENGINE_SOUND_BOOST_MULTIPLIER + 1e-6,
  );
});

test('buildExhaustDistortionCurve returns finite odd-symmetric curve', () => {
  const curve = buildExhaustDistortionCurve(14, 128);
  assert.equal(curve.length, 128);
  assert.ok(curve.every((v) => Number.isFinite(v)));
  assert.ok(curve[0] < 0);
  assert.ok(curve[127] > 0);
});

test('idle rölanti modulation is full at 850 RPM (0 km/h) and fades out cleanly under acceleration', () => {
  const idle = computeEngineSoundParams(850, 220, 0, 0.6, 'v8');
  const pullingAway = computeEngineSoundParams(1150, 220, 0.5, 0.6, 'v8');
  const cruise = computeEngineSoundParams(3250, 220, 0, 0.6, 'v8');

  assert.equal(idle.idleFactor, 1);
  assert.ok(idle.idlePitchDepthHz > 3);
  assert.ok(idle.idleFilterDepthHz > 50);
  assert.ok(idle.idleGainDepth > 0.01 * ENGINE_SOUND_BOOST_MULTIPLIER);
  assert.ok(idle.masterGain > 0.07 * ENGINE_SOUND_BOOST_MULTIPLIER);

  assert.ok(pullingAway.idleFactor > 0 && pullingAway.idleFactor < 1);
  assert.ok(pullingAway.idlePitchDepthHz < idle.idlePitchDepthHz);

  assert.equal(cruise.idleFactor, 0);
  assert.equal(cruise.idlePitchDepthHz, 0);
  assert.equal(cruise.idleFilterDepthHz, 0);
  assert.equal(cruise.idleGainDepth, 0);
});

test('evaluateGearShift triggers upshift every 30 km/h and prevents GPS jitter spam', () => {
  // 0 -> 29.9 stays in gear 1
  assert.deepEqual(evaluateGearShift(0, 1), { nextGear: 1, didUpshift: false, didDownshift: false });
  assert.deepEqual(evaluateGearShift(29.9, 1), { nextGear: 1, didUpshift: false, didDownshift: false });

  // Crossing 30, 60, 90 km/h triggers upshift
  assert.deepEqual(evaluateGearShift(30, 1), { nextGear: 2, didUpshift: true, didDownshift: false });
  assert.deepEqual(evaluateGearShift(60.5, 2), { nextGear: 3, didUpshift: true, didDownshift: false });
  assert.deepEqual(evaluateGearShift(91, 3), { nextGear: 4, didUpshift: true, didDownshift: false });

  // Minor jitter just below 30 km/h does not downshift (hysteresis = 3 km/h -> threshold 27)
  assert.deepEqual(evaluateGearShift(29.2, 2), { nextGear: 2, didUpshift: false, didDownshift: false });
  assert.deepEqual(evaluateGearShift(30.4, 2), { nextGear: 2, didUpshift: false, didDownshift: false });

  // Dropping past hysteresis cleanly downshifts so climbing back past 30 shifts again
  assert.deepEqual(evaluateGearShift(26.5, 2), { nextGear: 1, didUpshift: false, didDownshift: true });
  assert.deepEqual(evaluateGearShift(30.1, 1), { nextGear: 2, didUpshift: true, didDownshift: false });

  // Full stop resets cleanly to gear 1
  assert.deepEqual(evaluateGearShift(0, 5), { nextGear: 1, didUpshift: false, didDownshift: true });
});

test('computeGearShiftParams gives each profile its signature shift sound and respects volume=0', () => {
  const v8 = computeGearShiftParams('v8', 0.6);
  const viper = computeGearShiftParams('viper', 0.6);
  const mustang = computeGearShiftParams('mustang', 0.6);
  const f1 = computeGearShiftParams('f1', 0.6);
  const turbo = computeGearShiftParams('turbo', 0.6);
  const ev = computeGearShiftParams('electric', 0.6);
  const v12 = computeGearShiftParams('flatplane', 0.6);
  const rotary = computeGearShiftParams('rotary', 0.6);
  const muted = computeGearShiftParams('turbo', 0);

  assert.ok(v8.popGain > 0 && v8.thudGain > 0);
  assert.ok(viper.popGain > v8.popGain && viper.popCutoffHz > mustang.popCutoffHz);
  assert.ok(mustang.thudGain > v8.thudGain && mustang.popCutoffHz < v8.popCutoffHz);
  assert.ok(f1.cutDurationSec < v8.cutDurationSec);
  assert.ok(f1.popCutoffHz > v8.popCutoffHz);
  assert.ok(turbo.bovGain > 0 && v8.bovGain === 0);
  assert.ok(ev.chirpGain > 0 && ev.popGain === 0 && ev.bovGain === 0);
  assert.ok(v12.popGain > v8.popGain);
  assert.ok(rotary.bovGain > 0 && rotary.popGain > turbo.popGain);
  assert.equal(muted.popGain, 0);
  assert.equal(muted.bovGain, 0);
  assert.equal(muted.thudGain, 0);
  assert.equal(muted.chirpGain, 0);

  // Smooth zero-crack shift envelope checks (no harsh cut-out or clipping pop)
  assert.equal(STUDIO_SAMPLE_RATE, 48000);
  assert.equal(STUDIO_BIT_DEPTH, 24);
  for (const profile of ENGINE_SOUND_PROFILE_ORDER) {
    const p = computeGearShiftParams(profile, 1);
    assert.ok(p.cutDepth >= 0.6, `${profile} cutDepth should stay smooth (>=0.6)`);
    assert.ok(p.popGain <= 0.45, `${profile} popGain must not clip limiter`);
    assert.ok(p.thudGain <= 0.36, `${profile} thudGain must stay rounded`);
    assert.ok(p.bovGain <= 0.4, `${profile} bovGain must not clip limiter`);
  }
});

test('computeEngineAudioCurve keeps 60–70 km/h calm and ramps over 2x faster after 120 km/h', () => {
  assert.equal(ENGINE_AUDIO_RAMP_KNEE_KMH, 120);
  const at0 = computeEngineAudioCurve(0);
  const at60 = computeEngineAudioCurve(60 / 220);
  const at70 = computeEngineAudioCurve(70 / 220);
  const at120 = computeEngineAudioCurve(120 / 220);
  const at170 = computeEngineAudioCurve(170 / 220);
  const at220 = computeEngineAudioCurve(1);

  assert.equal(at0, 0);
  assert.equal(at220, 1);
  // Calm city cruise at 60–70 km/h (well under 15% intensity)
  assert.ok(at60 < 0.12);
  assert.ok(at70 < 0.14);
  assert.ok(at60 < at70 && at70 < at120 && at120 < at170 && at170 < at220);

  // Average gain per km/h above 120 km/h must be more than 2x faster than 60->120 km/h
  const slopeLow = (at120 - at60) / 60;
  const slopeHigh = (at220 - at120) / 100;
  assert.ok(slopeHigh > slopeLow * 2.1);

  // Master gain at 70 km/h stays much closer to idle than to peak
  const idle = computeEngineSoundParams(850, 220, 0, 0.6, 'v8');
  const city70 = computeEngineSoundParams(850 + 70 * 20, 220, 0, 0.6, 'v8');
  const highway180 = computeEngineSoundParams(850 + 180 * 20, 220, 0, 0.6, 'v8');
  const peak220 = computeEngineSoundParams(5250, 220, 0, 0.6, 'v8');
  assert.ok(city70.masterGain - idle.masterGain < (peak220.masterGain - highway180.masterGain));
});
