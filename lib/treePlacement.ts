export interface TreeSlot {
  tier: number;
  angle: number;
  heightRatio: number;
}

export interface WorldPlacement {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  tiltX: number;
}

export const TREE_GEOMETRY_METRICS = {
  CANOPY_BASE_Y: 1.05,
  CANOPY_TOP_Y: 5.55,
  BASE_RADIUS: 2.24,
  TOP_RADIUS: 0.3,
  ORNAMENT_RADIAL_OFFSET: 0.19,
  MAX_SLOTS: 60,
} as const;

const TWO_PI = Math.PI * 2;

/**
 * Area-proportional rings distributed along the tapered pine silhouette.
 * Wider lower branches hold more photos; narrow upper branches hold fewer
 * so frames never crowd near the star topper even at 60 photos.
 */
const RING_LAYOUT: {
  heightRatio: number;
  count: number;
  tier: number;
  phase: number;
  step: number;
}[] = [
  { heightRatio: 0.15, count: 15, tier: 0, phase: 0.18, step: 4 },
  { heightRatio: 0.28, count: 13, tier: 1, phase: 0.44, step: 5 },
  { heightRatio: 0.41, count: 11, tier: 2, phase: 0.12, step: 4 },
  { heightRatio: 0.54, count: 9, tier: 3, phase: 0.52, step: 4 },
  { heightRatio: 0.67, count: 7, tier: 3, phase: 0.26, step: 3 },
  { heightRatio: 0.8, count: 5, tier: 4, phase: 0.64, step: 2 },
];

function buildInterleavedSlotTable(): TreeSlot[] {
  const perRing: TreeSlot[][] = RING_LAYOUT.map((ring) => {
    const slots: TreeSlot[] = [];
    for (let k = 0; k < ring.count; k++) {
      // Coprime stride permutation within each ring guarantees all slots are unique and spread around 360°
      const permuted = (k * ring.step) % ring.count;
      const rawAngle = (ring.phase + (permuted / ring.count) * TWO_PI) % TWO_PI;
      const angle = Number((rawAngle < 0 ? rawAngle + TWO_PI : rawAngle).toFixed(4));
      // Subtle organic vertical stagger while keeping clear separation between adjacent rings
      const hJitter = ((k % 3) - 1) * 0.011;
      const heightRatio = Number(
        Math.max(0.13, Math.min(0.86, ring.heightRatio + hJitter)).toFixed(4),
      );
      slots.push({ tier: ring.tier, angle, heightRatio });
    }
    return slots;
  });

  // Round-robin across rings (starting from eye-level mid-lower tiers) so even small collections look balanced
  const ringOrder = [1, 2, 0, 3, 4, 5];
  const result: TreeSlot[] = [];
  const cursors = RING_LAYOUT.map(() => 0);

  while (result.length < TREE_GEOMETRY_METRICS.MAX_SLOTS) {
    let addedInPass = false;
    for (const rIdx of ringOrder) {
      const c = cursors[rIdx];
      if (c < perRing[rIdx].length) {
        result.push(perRing[rIdx][c]);
        cursors[rIdx] = c + 1;
        addedInPass = true;
        if (result.length >= TREE_GEOMETRY_METRICS.MAX_SLOTS) break;
      }
    }
    if (!addedInPass) break;
  }

  return result;
}

const INTERLEAVED_SLOTS = buildInterleavedSlotTable();

/**
 * Dynamically scales ornament frame size as photo count grows:
 * refined, smaller heirloom proportions against the grand tree (0.72 for small collections),
 * tapering smoothly down to 0.50 so up to 60 photos hang cleanly without overlapping.
 */
export function computeOrnamentScale(totalOrnaments: number): number {
  const count = Math.max(1, totalOrnaments);
  if (count <= 10) return 0.72;
  if (count <= 24) {
    const t = (count - 10) / 14;
    return Number((0.72 - t * 0.09).toFixed(3)); // 0.72 -> 0.63
  }
  if (count <= 42) {
    const t = (count - 24) / 18;
    return Number((0.63 - t * 0.07).toFixed(3)); // 0.63 -> 0.56
  }
  const t = Math.min(1, (count - 42) / 18);
  return Number((0.56 - t * 0.06).toFixed(3)); // 0.56 -> 0.50
}

export function canopyRadiusAt(heightRatio: number): number {
  const clamped = Math.max(0.12, Math.min(0.88, heightRatio));
  const linear =
    TREE_GEOMETRY_METRICS.BASE_RADIUS * (1 - clamped) +
    TREE_GEOMETRY_METRICS.TOP_RADIUS * clamped;
  const tierWave = Math.sin(clamped * Math.PI * 8) * 0.055;
  return Math.max(0.32, linear + tierWave);
}

export function slotToWorldPosition(slot: TreeSlot): WorldPlacement {
  const clampedH = Math.max(0.12, Math.min(0.88, slot.heightRatio));
  const y =
    TREE_GEOMETRY_METRICS.CANOPY_BASE_Y +
    clampedH * (TREE_GEOMETRY_METRICS.CANOPY_TOP_Y - TREE_GEOMETRY_METRICS.CANOPY_BASE_Y);
  const r = canopyRadiusAt(clampedH) + TREE_GEOMETRY_METRICS.ORNAMENT_RADIAL_OFFSET;
  const x = Math.sin(slot.angle) * r;
  const z = Math.cos(slot.angle) * r;
  return { x, y, z, rotationY: slot.angle, tiltX: -0.15 };
}

export function computeSpiralSlot(slotIndex: number): TreeSlot {
  const idx =
    ((slotIndex % INTERLEAVED_SLOTS.length) + INTERLEAVED_SLOTS.length) %
    INTERLEAVED_SLOTS.length;
  return INTERLEAVED_SLOTS[idx];
}

export function distanceBetweenSlots(a: TreeSlot, b: TreeSlot): number {
  const pa = slotToWorldPosition(a);
  const pb = slotToWorldPosition(b);
  return Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z);
}

export function findNextAvailableSlot(
  existingSlots: readonly TreeSlot[],
  startOffset = 0,
): TreeSlot {
  const projectedCount = existingSlots.length + 1;
  const scale = computeOrnamentScale(projectedCount);
  const minSeparation = Math.max(0.46, 0.72 * scale);

  let bestCandidate = computeSpiralSlot(startOffset);
  let bestMinDist = -1;

  for (let i = 0; i < INTERLEAVED_SLOTS.length; i++) {
    const candidate = computeSpiralSlot(startOffset + i);
    if (existingSlots.length === 0) return candidate;

    let minDist = Infinity;
    for (const occupied of existingSlots) {
      const dist = distanceBetweenSlots(candidate, occupied);
      if (dist < minDist) minDist = dist;
    }

    if (minDist >= minSeparation) return candidate;
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      bestCandidate = candidate;
    }
  }
  return bestCandidate;
}
