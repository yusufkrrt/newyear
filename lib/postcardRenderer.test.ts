import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPostcardFilename,
  computeContainRect,
  POSTCARD_THEMES,
  wrapPostcardLines,
} from './postcardRenderer';

test('computeContainRect fits landscape and portrait photos without cropping or distortion', () => {
  const landscape = computeContainRect(1600, 900, 100, 100, 800, 800);
  assert.equal(landscape.width, 800);
  assert.equal(landscape.height, 450);
  assert.equal(landscape.x, 100);
  assert.equal(landscape.y, 275);

  const portrait = computeContainRect(600, 1200, 100, 100, 800, 800);
  assert.equal(portrait.height, 800);
  assert.equal(portrait.width, 400);
  assert.equal(portrait.x, 300);
  assert.equal(portrait.y, 100);
});

test('wrapPostcardLines wraps long wishes cleanly within max lines', () => {
  const lines = wrapPostcardLines(
    'Yeni yılın sıcak anılarla, huzurla, sağlıkla ve tüm sevdiklerinle dolup taşsın.',
    28,
    4,
  );
  assert.ok(lines.length >= 2 && lines.length <= 4);
  for (const line of lines) {
    assert.ok(line.length <= 28);
  }
});

test('buildPostcardFilename generates clean year and theme filename', () => {
  assert.equal(
    buildPostcardFilename(2026, 'parchment'),
    'ani-cami-kartpostal-2026-parchment.png',
  );
  assert.ok(Object.keys(POSTCARD_THEMES).includes('midnight-pine'));
  assert.ok(Object.keys(POSTCARD_THEMES).includes('burgundy-velvet'));
});
