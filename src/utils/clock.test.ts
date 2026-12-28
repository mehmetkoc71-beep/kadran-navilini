import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDigitalClockParts } from './clock';

test('formatDigitalClockParts zero-pads hours, minutes, and seconds', () => {
  const d = new Date(2026, 0, 5, 4, 7, 9); // Monday, 5 Jan 2026 04:07:09 local
  const parts = formatDigitalClockParts(d);

  assert.equal(parts.hours, '04');
  assert.equal(parts.minutes, '07');
  assert.equal(parts.seconds, '09');
  assert.equal(parts.dateLabel, '5 Ocak · Pazartesi');
  assert.equal(parts.dateShortLabel, '5 Oca Pzt');
  assert.equal(parts.ariaLabel, 'Saat 04:07:09, 5 Ocak Pazartesi');
  assert.equal(parts.isoDateTime, d.toISOString());
});

test('formatDigitalClockParts handles midnight and late evening Turkish names', () => {
  const midnight = new Date(2026, 11, 23, 0, 0, 0); // Wednesday, 23 Dec 2026
  const mParts = formatDigitalClockParts(midnight);
  assert.equal(mParts.hours, '00');
  assert.equal(mParts.minutes, '00');
  assert.equal(mParts.seconds, '00');
  assert.equal(mParts.dateLabel, '23 Aralık · Çarşamba');
  assert.equal(mParts.dateShortLabel, '23 Ara Çar');

  const evening = new Date(2026, 7, 15, 23, 59, 58); // Saturday, 15 Aug 2026
  const eParts = formatDigitalClockParts(evening);
  assert.equal(eParts.hours, '23');
  assert.equal(eParts.minutes, '59');
  assert.equal(eParts.seconds, '58');
  assert.equal(eParts.dateLabel, '15 Ağustos · Cumartesi');
  assert.equal(eParts.dateShortLabel, '15 Ağu Cmt');
});
