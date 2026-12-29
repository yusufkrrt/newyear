import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canopyRadiusAt,
  computeOrnamentScale,
  computeSpiralSlot,
  distanceBetweenSlots,
  findNextAvailableSlot,
  slotToWorldPosition,
  TREE_GEOMETRY_METRICS,
} from './treePlacement';

test('canopyRadiusAt tapers smoothly from wider bottom to narrower top', () => {
  assert.ok(canopyRadiusAt(0.15) > canopyRadiusAt(0.5));
  assert.ok(canopyRadiusAt(0.5) > canopyRadiusAt(0.85));
});

test('computeSpiralSlot stays within blueprint boundaries across all 60 slots', () => {
  for (let i = 0; i < TREE_GEOMETRY_METRICS.MAX_SLOTS; i++) {
    const s = computeSpiralSlot(i);
    assert.ok(s.tier >= 0 && s.tier <= 4);
    assert.ok(s.angle >= 0 && s.angle <= 6.2832);
    assert.ok(s.heightRatio >= 0.12 && s.heightRatio <= 0.88);
  }
});

test('slotToWorldPosition places ornaments outside canopy facing outward', () => {
  const slot = { tier: 2, angle: Math.PI / 2, heightRatio: 0.5 };
  const world = slotToWorldPosition(slot);
  assert.ok(Math.hypot(world.x, world.z) >= canopyRadiusAt(0.5) + 0.18);
  assert.equal(world.rotationY, slot.angle);
});

test('computeOrnamentScale shrinks smoothly as ornament count grows', () => {
  assert.equal(computeOrnamentScale(4), 0.72);
  assert.ok(computeOrnamentScale(24) < 0.72 && computeOrnamentScale(24) >= 0.61);
  assert.ok(computeOrnamentScale(60) < computeOrnamentScale(24));
  assert.ok(computeOrnamentScale(60) >= 0.48);
});

test('findNextAvailableSlot avoids collisions across all 60 placed ornaments', () => {
  const placed = [];
  for (let i = 0; i < TREE_GEOMETRY_METRICS.MAX_SLOTS; i++) {
    const next = findNextAvailableSlot(placed);
    const scale = computeOrnamentScale(i + 1);
    const minExpected = Math.max(0.45, 0.58 * scale);
    for (const prev of placed) {
      assert.ok(
        distanceBetweenSlots(next, prev) >= minExpected,
        `Collision at #${i + 1}: dist=${distanceBetweenSlots(next, prev).toFixed(3)} < ${minExpected.toFixed(3)}`,
      );
    }
    placed.push(next);
  }
});
