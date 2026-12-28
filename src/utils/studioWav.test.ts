import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStudioWavFilename, encodeWav24BitPCM } from './studioWav.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

function readInt24LE(view: DataView, offset: number): number {
  const b0 = view.getUint8(offset);
  const b1 = view.getUint8(offset + 1);
  const b2 = view.getUint8(offset + 2);
  const raw = b0 | (b1 << 8) | (b2 << 16);
  return raw & 0x800000 ? raw - 0x1000000 : raw;
}

test('encodeWav24BitPCM writes valid RIFF/WAVE 48 kHz 24-bit stereo PCM header', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1.0]);
  const right = new Float32Array([0, -0.25, 0.25, -1.0]);
  const bytes = encodeWav24BitPCM([left, right], 48000, false);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  assert.equal(readAscii(bytes, 0, 4), 'RIFF');
  assert.equal(readAscii(bytes, 8, 4), 'WAVE');
  assert.equal(readAscii(bytes, 12, 4), 'fmt ');
  assert.equal(view.getUint32(16, true), 16); // PCM chunk size
  assert.equal(view.getUint16(20, true), 1); // Uncompressed PCM
  assert.equal(view.getUint16(22, true), 2); // Stereo
  assert.equal(view.getUint32(24, true), 48000); // 48 kHz
  assert.equal(view.getUint32(28, true), 48000 * 2 * 3); // byteRate = 288,000
  assert.equal(view.getUint16(32, true), 6); // blockAlign
  assert.equal(view.getUint16(34, true), 24); // 24-bit
  assert.equal(readAscii(bytes, 36, 4), 'data');
  assert.equal(view.getUint32(40, true), 4 * 2 * 3); // 24 bytes
  assert.equal(bytes.length, 44 + 24);
});

test('encodeWav24BitPCM encodes signed 24-bit samples accurately and normalizes peaks', () => {
  const left = new Float32Array([0, 0.5, -0.5]);
  const right = new Float32Array([0, -0.5, 0.5]);
  const bytes = encodeWav24BitPCM([left, right], 48000, false);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  assert.equal(readInt24LE(view, 44), 0);
  assert.equal(readInt24LE(view, 47), 0);
  assert.ok(Math.abs(readInt24LE(view, 50) - Math.round(0.5 * 0x7fffff)) <= 1);
  assert.ok(Math.abs(readInt24LE(view, 53) + Math.round(0.5 * 0x7fffff)) <= 1);

  // Hot signal (> 1.0) normalized down safely below full-scale (-1 dBFS)
  const hot = new Float32Array([1.8, -1.8]);
  const normBytes = encodeWav24BitPCM([hot, hot], 48000, true);
  const normView = new DataView(normBytes.buffer, normBytes.byteOffset, normBytes.byteLength);
  const s0 = readInt24LE(normView, 44) / 0x7fffff;
  const s1 = readInt24LE(normView, 50) / 0x7fffff;
  assert.ok(s0 > 0.85 && s0 <= 0.91);
  assert.ok(s1 < -0.85 && s1 >= -0.91);
});

test('buildStudioWavFilename formats clear profile-specific lossless WAV filename', () => {
  assert.equal(buildStudioWavFilename('v8'), 'kadran-auto-v8-48khz-24bit.wav');
  assert.equal(buildStudioWavFilename('viper'), 'kadran-auto-viper-48khz-24bit.wav');
});
