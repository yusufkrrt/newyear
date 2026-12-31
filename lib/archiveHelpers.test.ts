import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUserEditOrnament,
  collectAvailableYears,
  filterOrnamentsByYear,
  getAdjacentOrnamentId,
  resolveOrnamentYear,
  validateArchiveYear,
} from './archiveHelpers';

test('validateArchiveYear enforces integer bounds 2020..2100', () => {
  assert.equal(validateArchiveYear(2026).valid, true);
  assert.equal(validateArchiveYear(2020).valid, true);
  assert.equal(validateArchiveYear(2019).valid, false);
  assert.equal(validateArchiveYear(2101).valid, false);
  assert.equal(validateArchiveYear(2025.5).valid, false);
});

test('resolveOrnamentYear uses explicit year and falls back gracefully for legacy ornaments', () => {
  assert.equal(resolveOrnamentYear({ year: 2024, createdAtMs: Date.UTC(2026, 11, 20) }), 2024);
  assert.equal(resolveOrnamentYear({ createdAtMs: Date.UTC(2025, 11, 25) }), 2025);
  assert.equal(resolveOrnamentYear({ createdAtMs: 0 }, 2026), 2026);
});

test('collectAvailableYears and filterOrnamentsByYear partition memories cleanly by year', () => {
  const ornaments = [
    { id: 'a', year: 2026, createdAtMs: Date.UTC(2026, 11, 1) },
    { id: 'b', year: 2025, createdAtMs: Date.UTC(2025, 11, 1) },
    { id: 'c', year: 2026, createdAtMs: Date.UTC(2026, 11, 5) },
  ];
  assert.deepEqual(collectAvailableYears(ornaments, [2024], 2026), [2026, 2025, 2024]);
  assert.deepEqual(
    filterOrnamentsByYear(ornaments, 2026).map((o) => o.id),
    ['a', 'c'],
  );
  assert.deepEqual(
    filterOrnamentsByYear(ornaments, 2025).map((o) => o.id),
    ['b'],
  );
});

test('getAdjacentOrnamentId wraps cleanly forward and backward', () => {
  const list = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.equal(getAdjacentOrnamentId(list, 'p1', 1), 'p2');
  assert.equal(getAdjacentOrnamentId(list, 'p3', 1), 'p1');
  assert.equal(getAdjacentOrnamentId(list, 'p1', -1), 'p3');
  assert.equal(getAdjacentOrnamentId([{ id: 'only' }], 'only', 1), null);
});

test('canUserEditOrnament permits owner always and shared contributor only on their own photos', () => {
  assert.equal(
    canUserEditOrnament({
      ornament: { ownerId: 'owner1', contributorUid: 'friend1' },
      currentUid: 'owner1',
      isViewingSharedTree: false,
      canContributeToSharedTree: false,
    }),
    true,
  );
  assert.equal(
    canUserEditOrnament({
      ornament: { ownerId: 'owner1', contributorUid: 'friend1' },
      currentUid: 'friend1',
      isViewingSharedTree: true,
      canContributeToSharedTree: true,
    }),
    true,
  );
  assert.equal(
    canUserEditOrnament({
      ornament: { ownerId: 'owner1', contributorUid: 'owner1' },
      currentUid: 'friend1',
      isViewingSharedTree: true,
      canContributeToSharedTree: true,
    }),
    false,
  );
  assert.equal(
    canUserEditOrnament({
      ornament: { ownerId: 'owner1', contributorUid: 'friend1' },
      currentUid: 'friend1',
      isViewingSharedTree: true,
      canContributeToSharedTree: false,
    }),
    false,
  );
});
