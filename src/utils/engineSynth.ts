import {
  buildExhaustDistortionCurve,
  computeEngineSoundParams,
  computeGearShiftParams,
  ENGINE_SOUND_BOOST_MULTIPLIER,
  ENGINE_SOUND_PROFILES,
  EngineSoundProfile,
} from './engineSound';
import { SHIFT_RPM_CLIMB_MS, SHIFT_RPM_DROP_MS, SHIFT_RPM_HOLD_MS } from './rpm';

export interface EngineGraph {
  ctx: BaseAudioContext;
  oscMain: OscillatorNode;
  oscSub: OscillatorNode;
  oscHarmonic: OscillatorNode;
  oscWhine: OscillatorNode;
  noiseSource: AudioBufferSourceNode;
  shaper: WaveShaperNode;
  subGain: GainNode;
  harmonicGain: GainNode;
  whineGain: GainNode;
  noiseGain: GainNode;
  noiseFilter: BiquadFilterNode;
  exhaustFilter: BiquadFilterNode;
  dcBlocker: BiquadFilterNode;
  airFilter: BiquadFilterNode;
  masterGain: GainNode;
  headroomTrim: GainNode;
  outputLimiter: DynamicsCompressorNode;
  idleLfo: OscillatorNode;
  idlePitchGain: GainNode;
  idleFilterGain: GainNode;
  idleAmpGain: GainNode;
  shiftNoiseBuffer: AudioBuffer;
  appliedProfile: EngineSoundProfile;
}

/**
 * Generates a warm pink-ish stereo noise buffer (free of harsh digital spikes)
 * at the active AudioContext sample rate (48 kHz studio standard when supported).
 */
function createNoiseBuffer(ctx: BaseAudioContext, seconds = 2): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.035) * 1.4;
    }
  }
  return buffer;
}

/**
 * Smooth pink-weighted transient buffer for silky exhaust breath / turbo BOV layers
 * instead of raw white noise that creates harsh "çat" cracks.
 */
function createSoftBreathNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.55));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      smooth = smooth * 0.78 + white * 0.22;
      data[i] = smooth * 1.5;
    }
  }
  return buffer;
}

/**
 * Triggers a silky, click-free studio gear upshift:
 * - Gentle master gain dip (soft time constant, shallow dip so no "çat" chop)
 * - Smooth cosine-like pitch glide down to next-gear ratio (no abrupt waveform jump)
 * - Warm pink-filtered exhaust breath & subtle rounded thump instead of harsh crack
 */
export function triggerGearShift(
  graph: EngineGraph,
  profile: EngineSoundProfile,
  volume: number,
  targetParams: ReturnType<typeof computeEngineSoundParams>,
  idleParams?: ReturnType<typeof computeEngineSoundParams>,
  atTime?: number,
) {
  const p = computeGearShiftParams(profile, volume);
  const ctx = graph.ctx;
  const now = atTime ?? ctx.currentTime;
  const targetMasterGain = Math.max(0.0001, targetParams.masterGain);

  // 1) Gentle, seamless torque dip (no hard chop or sudden jump)
  const dippedMaster = Math.max(0.0001, targetMasterGain * p.cutDepth);
  graph.masterGain.gain.cancelScheduledValues(now);
  graph.masterGain.gain.setTargetAtTime(dippedMaster, now, 0.055);
  graph.masterGain.gain.setTargetAtTime(
    Math.max(0.0001, targetMasterGain * 0.86),
    now + p.cutDurationSec,
    0.11,
  );
  graph.masterGain.gain.setTargetAtTime(
    targetMasterGain,
    now + SHIFT_RPM_DROP_MS / 1000 + SHIFT_RPM_HOLD_MS / 1000,
    0.2,
  );

  // Smoothly soften filter cutoff during shift to mimic closed throttle butterfly
  const baseCutoff = Math.max(120, targetParams.filterCutoffHz);
  graph.exhaustFilter.frequency.cancelScheduledValues(now);
  graph.exhaustFilter.frequency.setTargetAtTime(
    Math.max(160, baseCutoff * 0.72),
    now,
    0.06,
  );
  graph.exhaustFilter.frequency.setTargetAtTime(baseCutoff, now + p.cutDurationSec + 0.08, 0.18);

  // 2) Smooth pitch glide to realistic next-gear ratio (floored at idle, never snaps)
  const dropEnd = now + Math.max(0.24, SHIFT_RPM_DROP_MS / 1000);
  const climbStart = dropEnd + SHIFT_RPM_HOLD_MS / 1000;

  if (targetParams.fundamentalHz > 0) {
    const scheduleSmoothGlide = (
      param: AudioParam,
      targetHz: number,
      idleHz: number,
    ) => {
      const safeTarget = Math.max(20, targetHz);
      const safeLow = Math.max(20, idleHz, safeTarget * p.pitchDropRatio);
      param.cancelScheduledValues(now);
      param.setTargetAtTime(safeLow, now, 0.11);
      param.setTargetAtTime(safeTarget, climbStart, Math.max(0.14, SHIFT_RPM_CLIMB_MS / 2600));
    };

    scheduleSmoothGlide(
      graph.oscMain.frequency,
      targetParams.fundamentalHz,
      idleParams?.fundamentalHz ?? targetParams.fundamentalHz * p.pitchDropRatio,
    );
    scheduleSmoothGlide(
      graph.oscSub.frequency,
      targetParams.subHz,
      idleParams?.subHz ?? targetParams.subHz * p.pitchDropRatio,
    );
    scheduleSmoothGlide(
      graph.oscHarmonic.frequency,
      targetParams.harmonicHz,
      idleParams?.harmonicHz ?? targetParams.harmonicHz * p.pitchDropRatio,
    );
    scheduleSmoothGlide(
      graph.oscWhine.frequency,
      targetParams.whineHz,
      idleParams?.whineHz ?? targetParams.whineHz * p.pitchDropRatio,
    );
  }

  // 3) Soft, warm exhaust breath / muted burble (replaces harsh "çat" burst)
  if (p.popGain > 0.001) {
    const src = ctx.createBufferSource();
    src.buffer = graph.shiftNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(280, p.popCutoffHz), now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(180, p.popCutoffHz * 0.42),
      now + p.popDurationSec,
    );
    filter.Q.value = 0.72;

    const gain = ctx.createGain();
    const peak = Math.min(0.45, p.popGain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.038);
    gain.gain.setTargetAtTime(0.0001, now + 0.055, Math.max(0.045, p.popDurationSec * 0.34));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(graph.headroomTrim);
    src.start(now);
    src.stop(now + p.popDurationSec + 0.14);
  }

  // 4) Velvety mechanical drivetrain cushion thump
  if (p.thudGain > 0.001) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.thudStartHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, p.thudEndHz), now + 0.16);

    const gain = ctx.createGain();
    const peak = Math.min(0.35, p.thudGain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.024);
    gain.gain.setTargetAtTime(0.0001, now + 0.04, 0.055);

    osc.connect(gain);
    gain.connect(graph.headroomTrim);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  // 5) Silky turbo blow-off valve swoosh (Turbo Spor & Wankel)
  if (p.bovGain > 0.001) {
    const bovStart = now + 0.04;
    const src = ctx.createBufferSource();
    src.buffer = graph.shiftNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.bovStartHz, bovStart);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(320, p.bovEndHz),
      bovStart + p.bovDurationSec,
    );
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    const peak = Math.min(0.32, p.bovGain);
    gain.gain.setValueAtTime(0.0001, bovStart);
    gain.gain.linearRampToValueAtTime(peak, bovStart + 0.045);
    gain.gain.setTargetAtTime(0.0001, bovStart + 0.08, Math.max(0.06, p.bovDurationSec * 0.35));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(graph.headroomTrim);
    src.start(bovStart);
    src.stop(bovStart + p.bovDurationSec + 0.16);
  }

  // 6) Smooth electric inverter shift chime (Elektrikli Hiper)
  if (p.chirpGain > 0.001) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.chirpStartHz, now);
    osc.frequency.exponentialRampToValueAtTime(p.chirpEndHz, now + 0.15);

    const gain = ctx.createGain();
    const peak = Math.min(0.28, p.chirpGain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.032);
    gain.gain.setTargetAtTime(0.0001, now + 0.06, 0.055);

    osc.connect(gain);
    gain.connect(graph.headroomTrim);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}

/**
 * Plays a refined, crack-free starter motor cranking sequence (marş sesi).
 */
export function playStarterSound(
  graph: EngineGraph,
  profile: EngineSoundProfile,
  volume: number,
  targetParams: ReturnType<typeof computeEngineSoundParams>,
) {
  const safeVol =
    (Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0) *
    ENGINE_SOUND_BOOST_MULTIPLIER;
  if (safeVol <= 0.001) return;

  const ctx = graph.ctx;
  const now = ctx.currentTime;

  graph.masterGain.gain.cancelScheduledValues(now);
  graph.masterGain.gain.setTargetAtTime(0.0001, now, 0.025);

  if (profile === 'electric') {
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(180, now);
    oscA.frequency.exponentialRampToValueAtTime(760, now + 0.55);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(360, now);
    oscB.frequency.exponentialRampToValueAtTime(1140, now + 0.55);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.45, 0.22 * safeVol), now + 0.16);
    g.gain.setTargetAtTime(0.0001, now + 0.45, 0.12);

    oscA.connect(g);
    oscB.connect(g);
    g.connect(graph.headroomTrim);
    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.85);
    oscB.stop(now + 0.85);

    graph.masterGain.gain.setTargetAtTime(Math.max(0.0001, targetParams.masterGain), now + 0.34, 0.16);
    graph.oscMain.frequency.setTargetAtTime(targetParams.fundamentalHz, now + 0.25, 0.14);
    graph.oscSub.frequency.setTargetAtTime(targetParams.subHz, now + 0.25, 0.14);
    graph.oscHarmonic.frequency.setTargetAtTime(targetParams.harmonicHz, now + 0.25, 0.14);
    graph.oscWhine.frequency.setTargetAtTime(targetParams.whineHz, now + 0.25, 0.14);
    return;
  }

  const whirOsc = ctx.createOscillator();
  whirOsc.type = 'sawtooth';
  whirOsc.frequency.setValueAtTime(240, now);
  whirOsc.frequency.linearRampToValueAtTime(320, now + 0.16);
  whirOsc.frequency.linearRampToValueAtTime(275, now + 0.24);
  whirOsc.frequency.linearRampToValueAtTime(355, now + 0.42);
  whirOsc.frequency.exponentialRampToValueAtTime(520, now + 0.56);

  const whirFilter = ctx.createBiquadFilter();
  whirFilter.type = 'bandpass';
  whirFilter.frequency.setValueAtTime(720, now);
  whirFilter.Q.value = 1.9;

  const whirGain = ctx.createGain();
  whirGain.gain.setValueAtTime(0.0001, now);
  whirGain.gain.linearRampToValueAtTime(Math.min(0.32, 0.14 * safeVol), now + 0.06);
  whirGain.gain.setTargetAtTime(0.0001, now + 0.42, 0.08);

  whirOsc.connect(whirFilter);
  whirFilter.connect(whirGain);
  whirGain.connect(graph.headroomTrim);
  whirOsc.start(now);
  whirOsc.stop(now + 0.65);

  const crankTimes = [0.02, 0.17, 0.31];
  for (const offset of crankTimes) {
    const t = now + offset;
    const chug = ctx.createOscillator();
    chug.type = 'sawtooth';
    chug.frequency.setValueAtTime(64, t);
    chug.frequency.exponentialRampToValueAtTime(118, t + 0.065);
    chug.frequency.exponentialRampToValueAtTime(52, t + 0.13);

    const chugFilter = ctx.createBiquadFilter();
    chugFilter.type = 'lowpass';
    chugFilter.frequency.setValueAtTime(380, t);
    chugFilter.Q.value = 1.6;

    const chugGain = ctx.createGain();
    chugGain.gain.setValueAtTime(0.0001, t);
    chugGain.gain.linearRampToValueAtTime(Math.min(0.42, 0.22 * safeVol), t + 0.032);
    chugGain.gain.setTargetAtTime(0.0001, t + 0.06, 0.04);

    chug.connect(chugFilter);
    chugFilter.connect(chugGain);
    chugGain.connect(graph.headroomTrim);
    chug.start(t);
    chug.stop(t + 0.18);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = graph.shiftNoiseBuffer;
    const nFilt = ctx.createBiquadFilter();
    nFilt.type = 'lowpass';
    nFilt.frequency.setValueAtTime(480, t);
    nFilt.Q.value = 0.8;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.linearRampToValueAtTime(Math.min(0.24, 0.1 * safeVol), t + 0.028);
    nGain.gain.setTargetAtTime(0.0001, t + 0.05, 0.038);
    nSrc.connect(nFilt);
    nFilt.connect(nGain);
    nGain.connect(graph.headroomTrim);
    nSrc.start(t);
    nSrc.stop(t + 0.16);
  }

  const catchTime = now + 0.44;
  const barkSrc = ctx.createBufferSource();
  barkSrc.buffer = graph.shiftNoiseBuffer;
  const barkFilter = ctx.createBiquadFilter();
  barkFilter.type = 'lowpass';
  barkFilter.frequency.setValueAtTime(profile === 'f1' ? 1150 : 660, catchTime);
  barkFilter.frequency.exponentialRampToValueAtTime(320, catchTime + 0.26);
  barkFilter.Q.value = 0.9;
  const barkGain = ctx.createGain();
  barkGain.gain.setValueAtTime(0.0001, catchTime);
  barkGain.gain.linearRampToValueAtTime(Math.min(0.38, 0.2 * safeVol), catchTime + 0.04);
  barkGain.gain.setTargetAtTime(0.0001, catchTime + 0.08, 0.085);
  barkSrc.connect(barkFilter);
  barkFilter.connect(barkGain);
  barkGain.connect(graph.headroomTrim);
  barkSrc.start(catchTime);
  barkSrc.stop(catchTime + 0.34);

  const flareParams = computeEngineSoundParams(2450, 220, 2.5, volume, profile);
  graph.oscMain.frequency.cancelScheduledValues(now);
  graph.oscSub.frequency.cancelScheduledValues(now);
  graph.oscHarmonic.frequency.cancelScheduledValues(now);
  graph.oscWhine.frequency.cancelScheduledValues(now);

  graph.oscMain.frequency.setTargetAtTime(flareParams.fundamentalHz, catchTime, 0.055);
  graph.oscMain.frequency.setTargetAtTime(targetParams.fundamentalHz, catchTime + 0.28, 0.22);

  graph.oscSub.frequency.setTargetAtTime(flareParams.subHz, catchTime, 0.055);
  graph.oscSub.frequency.setTargetAtTime(targetParams.subHz, catchTime + 0.28, 0.22);

  graph.oscHarmonic.frequency.setTargetAtTime(flareParams.harmonicHz, catchTime, 0.055);
  graph.oscHarmonic.frequency.setTargetAtTime(targetParams.harmonicHz, catchTime + 0.28, 0.22);

  graph.oscWhine.frequency.setTargetAtTime(flareParams.whineHz, catchTime, 0.055);
  graph.oscWhine.frequency.setTargetAtTime(targetParams.whineHz, catchTime + 0.28, 0.22);

  graph.exhaustFilter.frequency.setTargetAtTime(flareParams.filterCutoffHz, catchTime, 0.065);
  graph.exhaustFilter.frequency.setTargetAtTime(targetParams.filterCutoffHz, catchTime + 0.28, 0.22);

  graph.masterGain.gain.setTargetAtTime(Math.max(0.0001, flareParams.masterGain), catchTime, 0.055);
  graph.masterGain.gain.setTargetAtTime(Math.max(0.0001, targetParams.masterGain), catchTime + 0.28, 0.22);
}

export function applyProfileToGraph(graph: EngineGraph, profile: EngineSoundProfile) {
  const cfg = ENGINE_SOUND_PROFILES[profile] ?? ENGINE_SOUND_PROFILES.v8;
  graph.oscMain.type = cfg.oscMainType;
  graph.oscSub.type = cfg.oscSubType;
  graph.oscHarmonic.type = cfg.oscHarmonicType;
  graph.oscWhine.type = cfg.oscWhineType;
  graph.shaper.curve = buildExhaustDistortionCurve(cfg.distortionAmount);
  graph.appliedProfile = cfg.id;
}

export function createEngineGraph(ctx: BaseAudioContext, profile: EngineSoundProfile): EngineGraph {
  const cfg = ENGINE_SOUND_PROFILES[profile] ?? ENGINE_SOUND_PROFILES.v8;

  const oscMain = ctx.createOscillator();
  oscMain.type = cfg.oscMainType;
  oscMain.frequency.value = cfg.baseHz;

  const oscSub = ctx.createOscillator();
  oscSub.type = cfg.oscSubType;
  oscSub.frequency.value = cfg.baseHz * cfg.subRatio;

  const oscHarmonic = ctx.createOscillator();
  oscHarmonic.type = cfg.oscHarmonicType;
  oscHarmonic.frequency.value = cfg.baseHz * cfg.harmonicRatio;

  const oscWhine = ctx.createOscillator();
  oscWhine.type = cfg.oscWhineType;
  oscWhine.frequency.value = cfg.baseHz * cfg.whineRatio;

  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = createNoiseBuffer(ctx, 2);
  noiseSource.loop = true;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 340;
  noiseFilter.Q.value = 1.1;

  const mainGain = ctx.createGain();
  mainGain.gain.value = 0.4;

  const subGain = ctx.createGain();
  subGain.gain.value = cfg.subBaseGain;

  const harmonicGain = ctx.createGain();
  harmonicGain.gain.value = cfg.harmonicBaseGain;

  const whineGain = ctx.createGain();
  whineGain.gain.value = 0;

  const noiseGain = ctx.createGain();
  noiseGain.gain.value = cfg.noiseBaseGain;

  const mixBus = ctx.createGain();
  mixBus.gain.value = 0.85;

  // 4x oversampling prevents digital aliasing fuzz at 48 kHz studio playback
  const shaper = ctx.createWaveShaper();
  shaper.curve = buildExhaustDistortionCurve(cfg.distortionAmount);
  shaper.oversample = '4x';

  const exhaustFilter = ctx.createBiquadFilter();
  exhaustFilter.type = 'lowpass';
  exhaustFilter.frequency.value = cfg.filterBaseHz;
  exhaustFilter.Q.value = cfg.filterQBase;

  // Studio mastering chain: DC blocker -> gentle compressor -> headroom trim -> air polish -> soft limiter
  const dcBlocker = ctx.createBiquadFilter();
  dcBlocker.type = 'highpass';
  dcBlocker.frequency.value = 24;
  dcBlocker.Q.value = 0.707;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.16;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.0001;

  // 2x (+6.02 dB) clean studio output boost (raised from 0.48 -> 0.96)
  const headroomTrim = ctx.createGain();
  headroomTrim.gain.value = 0.96;

  const airFilter = ctx.createBiquadFilter();
  airFilter.type = 'lowpass';
  airFilter.frequency.value = Math.min(14500, ctx.sampleRate * 0.42);
  airFilter.Q.value = 0.65;

  const outputLimiter = ctx.createDynamicsCompressor();
  outputLimiter.threshold.value = -2.0;
  outputLimiter.knee.value = 12;
  outputLimiter.ratio.value = 12;
  outputLimiter.attack.value = 0.008;
  outputLimiter.release.value = 0.16;

  const idleLfo = ctx.createOscillator();
  idleLfo.type = 'triangle';
  idleLfo.frequency.value = cfg.idleLfoHz;

  const idlePitchGain = ctx.createGain();
  idlePitchGain.gain.value = cfg.idlePitchDepthHz;

  const idleSubPitchGain = ctx.createGain();
  idleSubPitchGain.gain.value = cfg.idlePitchDepthHz * 0.5;

  const idleFilterGain = ctx.createGain();
  idleFilterGain.gain.value = cfg.idleFilterDepthHz;

  const idleAmpGain = ctx.createGain();
  idleAmpGain.gain.value = cfg.idleGainDepth;

  idleLfo.connect(idlePitchGain);
  idlePitchGain.connect(oscMain.frequency);

  idleLfo.connect(idleSubPitchGain);
  idleSubPitchGain.connect(oscSub.frequency);

  idleLfo.connect(idleFilterGain);
  idleFilterGain.connect(exhaustFilter.frequency);

  idleLfo.connect(idleAmpGain);
  idleAmpGain.connect(masterGain.gain);

  oscMain.connect(mainGain);
  mainGain.connect(mixBus);

  oscSub.connect(subGain);
  subGain.connect(mixBus);

  oscHarmonic.connect(harmonicGain);
  harmonicGain.connect(mixBus);

  oscWhine.connect(whineGain);
  whineGain.connect(exhaustFilter);

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(exhaustFilter);

  mixBus.connect(shaper);
  shaper.connect(exhaustFilter);
  exhaustFilter.connect(dcBlocker);
  dcBlocker.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(headroomTrim);
  headroomTrim.connect(airFilter);
  airFilter.connect(outputLimiter);
  outputLimiter.connect(ctx.destination);

  oscMain.start();
  oscSub.start();
  oscHarmonic.start();
  oscWhine.start();
  noiseSource.start();
  idleLfo.start();

  return {
    ctx,
    oscMain,
    oscSub,
    oscHarmonic,
    oscWhine,
    noiseSource,
    shaper,
    subGain,
    harmonicGain,
    whineGain,
    noiseGain,
    noiseFilter,
    exhaustFilter,
    dcBlocker,
    airFilter,
    masterGain,
    headroomTrim,
    outputLimiter,
    idleLfo,
    idlePitchGain,
    idleFilterGain,
    idleAmpGain,
    shiftNoiseBuffer: createSoftBreathNoiseBuffer(ctx),
    appliedProfile: cfg.id,
  };
}

export function disposeGraph(graph: EngineGraph) {
  try {
    graph.oscMain.stop();
    graph.oscSub.stop();
    graph.oscHarmonic.stop();
    graph.oscWhine.stop();
    graph.noiseSource.stop();
    graph.idleLfo.stop();
  } catch {
    // ignore if already stopped
  }
  if ('close' in graph.ctx && typeof graph.ctx.close === 'function') {
    try {
      void graph.ctx.close().catch(() => {});
    } catch {
      // ignore
    }
  }
}

export function applyParamsToGraph(
  graph: EngineGraph,
  params: ReturnType<typeof computeEngineSoundParams>,
  tc = 0.08,
  inShiftCut = false,
  atTime?: number,
) {
  const now = atTime ?? graph.ctx.currentTime;
  if (!inShiftCut) {
    graph.oscMain.frequency.setTargetAtTime(params.fundamentalHz, now, tc);
    graph.oscSub.frequency.setTargetAtTime(params.subHz, now, tc);
    graph.oscHarmonic.frequency.setTargetAtTime(params.harmonicHz, now, tc);
    graph.oscWhine.frequency.setTargetAtTime(params.whineHz, now, tc);
    graph.masterGain.gain.setTargetAtTime(Math.max(0.0001, params.masterGain), now, 0.1);
    graph.exhaustFilter.frequency.setTargetAtTime(params.filterCutoffHz, now, tc);
  }

  graph.exhaustFilter.Q.setTargetAtTime(params.filterQ, now, tc);
  graph.noiseFilter.frequency.setTargetAtTime(params.noiseCutoffHz, now, tc);

  graph.subGain.gain.setTargetAtTime(params.subGain, now, tc);
  graph.harmonicGain.gain.setTargetAtTime(params.harmonicGain, now, tc);
  graph.whineGain.gain.setTargetAtTime(params.whineGain, now, tc);
  graph.noiseGain.gain.setTargetAtTime(params.noiseGain, now, tc);

  graph.idleLfo.frequency.setTargetAtTime(params.idleLfoHz, now, 0.12);
  graph.idlePitchGain.gain.setTargetAtTime(params.idlePitchDepthHz, now, 0.12);
  graph.idleFilterGain.gain.setTargetAtTime(params.idleFilterDepthHz, now, 0.12);
  graph.idleAmpGain.gain.setTargetAtTime(params.idleGainDepth, now, 0.12);
}
