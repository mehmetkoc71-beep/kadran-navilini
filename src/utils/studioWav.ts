import {
  computeEngineSoundParams,
  EngineSoundProfile,
  STUDIO_BIT_DEPTH,
  STUDIO_SAMPLE_RATE,
} from './engineSound.ts';
import { applyParamsToGraph, createEngineGraph, triggerGearShift } from './engineSynth.ts';
import { getEngineAudioMaxRpm, RPM_IDLE } from './rpm.ts';

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Encodes floating-point audio channels ([-1, 1]) into a genuine, lossless
 * RIFF/WAVE 24-bit signed little-endian PCM file at the given sample rate (default 48,000 Hz).
 * Applies safe -1.0 dBFS peak headroom normalization and subtle TPDF dithering.
 */
export function encodeWav24BitPCM(
  channels: readonly Float32Array[],
  sampleRate: number = STUDIO_SAMPLE_RATE,
  normalize = true,
): Uint8Array {
  const numChannels = Math.max(1, channels.length);
  const frameCount = channels[0]?.length ?? 0;
  const safeRate =
    Number.isFinite(sampleRate) && sampleRate > 0 ? Math.round(sampleRate) : STUDIO_SAMPLE_RATE;
  const bytesPerSample = STUDIO_BIT_DEPTH / 8; // 3 bytes for 24-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = safeRate * blockAlign;
  const dataSize = frameCount * blockAlign;

  let peak = 0;
  if (normalize && frameCount > 0) {
    for (let ch = 0; ch < numChannels; ch++) {
      const data = channels[ch];
      for (let i = 0; i < frameCount; i++) {
        const abs = Math.abs(data[i] || 0);
        if (abs > peak) peak = abs;
      }
    }
  }
  const targetPeak = 0.8912509381; // -1.0 dBFS studio headroom
  const gainScale = normalize && peak > targetPeak ? targetPeak / peak : 1;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk (uncompressed PCM)
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk length
  view.setUint16(20, 1, true); // AudioFormat 1 = uncompressed PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, safeRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, STUDIO_BIT_DEPTH, true);

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const maxPos = 0x7fffff; // 8,388,607
  const minNeg = -0x800000; // -8,388,608
  let offset = 44;

  for (let i = 0; i < frameCount; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const raw = (channels[ch]?.[i] ?? 0) * gainScale;
      const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
      // Subtle TPDF dither (±1 LSB) for clean 24-bit studio mastering
      const dither = normalize ? (Math.random() - Math.random()) / 8388608 : 0;
      const scaled = Math.round(Math.max(-1, Math.min(1, clamped + dither)) * maxPos);
      const sample = Math.max(minNeg, Math.min(maxPos, scaled));
      const unsigned = sample < 0 ? sample + 0x1000000 : sample;
      view.setUint8(offset, unsigned & 0xff);
      view.setUint8(offset + 1, (unsigned >> 8) & 0xff);
      view.setUint8(offset + 2, (unsigned >> 16) & 0xff);
      offset += 3;
    }
  }

  return new Uint8Array(buffer);
}

export function buildStudioWavFilename(profile: EngineSoundProfile): string {
  return `kadran-auto-${profile}-48khz-24bit.wav`;
}

/**
 * Renders a genuine 4-second stereo 48,000 Hz / 24-bit lossless WAV showcase
 * of the selected engine profile using OfflineAudioContext:
 * idle rölanti -> smooth acceleration -> silky upshift -> steady cruise fade-out.
 */
export async function renderEngineStudioWav(
  profile: EngineSoundProfile,
  volume: number = 0.75,
  durationSec: number = 4,
): Promise<Blob> {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0.25 ? durationSec : 4;
  const frameCount = Math.round(STUDIO_SAMPLE_RATE * safeDuration);
  const offline = new OfflineAudioContext(2, frameCount, STUDIO_SAMPLE_RATE);
  const graph = createEngineGraph(offline, profile);

  const pIdle = computeEngineSoundParams(RPM_IDLE, 220, 0, volume, profile);
  const pMid = computeEngineSoundParams(
    Math.round(getEngineAudioMaxRpm(220) * 0.56),
    220,
    1.8,
    volume,
    profile,
  );
  const pHigh = computeEngineSoundParams(
    Math.round(getEngineAudioMaxRpm(220) * 0.86),
    220,
    2.8,
    volume,
    profile,
  );
  const pCruise = computeEngineSoundParams(
    Math.round(getEngineAudioMaxRpm(220) * 0.62),
    220,
    0.4,
    volume,
    profile,
  );

  // Smooth studio showcase timeline scaled safely to duration
  const tMid = safeDuration * 0.1625;
  const tHigh = safeDuration * 0.3375;
  const tShift = safeDuration * 0.5125;
  const tCruise = safeDuration * 0.6875;
  const tFade = Math.max(0, safeDuration - Math.min(0.55, safeDuration * 0.2));

  applyParamsToGraph(graph, pIdle, Math.min(0.08, tMid), false, 0);
  applyParamsToGraph(graph, pMid, Math.min(0.45, Math.max(0.05, tHigh - tMid)), false, tMid);
  applyParamsToGraph(graph, pHigh, Math.min(0.5, Math.max(0.05, tShift - tHigh)), false, tHigh);
  triggerGearShift(graph, profile, volume, pCruise, pIdle, tShift);
  applyParamsToGraph(graph, pCruise, Math.min(0.35, Math.max(0.05, tFade - tCruise)), false, tCruise);
  graph.masterGain.gain.setTargetAtTime(0.0001, tFade, Math.min(0.16, safeDuration * 0.05));
  graph.idleAmpGain.gain.setTargetAtTime(0, tFade, Math.min(0.12, safeDuration * 0.04));

  const rendered = await offline.startRendering();
  const left = rendered.getChannelData(0);
  const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;
  const wavBytes = encodeWav24BitPCM([left, right], STUDIO_SAMPLE_RATE, true);
  return new Blob([wavBytes.slice()], { type: 'audio/wav' });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
