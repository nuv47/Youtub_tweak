import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRateSession } from '../src/rate.js';

test('a player that reports success without changing the media still restores playback and avoids repeated calls', () => {
  const media = { playbackRate: 1 };
  const calls = [];
  const player = {
    getAvailablePlaybackRates: () => [1, 1.5],
    getPlaybackRate: () => 1,
    setPlaybackRate: value => calls.push(value)
  };
  const rate = createRateSession(player, media, 1.5, assert.fail);
  for (const event of ['loadedmetadata', 'canplay', 'playing']) rate.sync(event);
  assert.equal(media.playbackRate, 1.5);
  assert.deepEqual(calls, [1.5]);
});

test('a rejected media rate does not trigger a write loop or prevent an explicit supported choice', () => {
  let value = 1;
  const attempts = [];
  const choices = [];
  const media = {
    get playbackRate() { return value; },
    set playbackRate(next) {
      attempts.push(next);
      if (next > 2) throw new RangeError();
      value = next;
    }
  };
  const rate = createRateSession({}, media, 3, choice => choices.push(choice));
  for (const event of ['loadedmetadata', 'ratechange', 'playing']) rate.sync(event);
  assert.equal(value, 1);
  rate.select(2);
  assert.equal(value, 2);
  assert.deepEqual(choices, [2]);
  assert.deepEqual(attempts, [3, 2]);
});

test('delayed first play renews startup protection once, not on every rebuffer', () => {
  let clock = 0;
  const media = { playbackRate: 1 };
  const rate = createRateSession({}, media, 1.5, assert.fail, () => clock);
  clock = 5000;
  media.playbackRate = 1;
  rate.sync('playing');
  assert.equal(media.playbackRate, 1.5);
  clock = 7000;
  media.playbackRate = 1;
  rate.sync('playing');
  assert.equal(media.playbackRate, 1);
});
