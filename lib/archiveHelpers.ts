import { BLUEPRINT_LIMITS, PhotoOrnament, ValidationResult } from './ornamentValidation';

export const DEFAULT_ARCHIVE_YEAR = 2026;

export function getDefaultArchiveYear(): number {
  const nowYear = new Date().getFullYear();
  if (nowYear >= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN && nowYear <= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX) {
    return nowYear;
  }
  return DEFAULT_ARCHIVE_YEAR;
}

export function validateArchiveYear(year: number): ValidationResult {
  if (!Number.isInteger(year)) {
    return { valid: false, error: 'Geçerli bir yıl tam sayısı girin.' };
  }
  if (year < BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN || year > BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX) {
    return {
      valid: false,
      error: `Yıl ${BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN} ile ${BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX} arasında olmalıdır.`,
    };
  }
  return { valid: true };
}

export function resolveOrnamentYear(
  ornament: Pick<PhotoOrnament, 'year' | 'createdAtMs'>,
  fallbackYear = DEFAULT_ARCHIVE_YEAR,
): number {
  if (
    typeof ornament.year === 'number' &&
    Number.isInteger(ornament.year) &&
    ornament.year >= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN &&
    ornament.year <= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX
  ) {
    return ornament.year;
  }
  if (Number.isFinite(ornament.createdAtMs) && ornament.createdAtMs > 0) {
    const derived = new Date(ornament.createdAtMs).getFullYear();
    if (
      derived >= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN &&
      derived <= BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX
    ) {
      return derived;
    }
  }
  return fallbackYear;
}

export function collectAvailableYears(
  ornaments: readonly Pick<PhotoOrnament, 'year' | 'createdAtMs'>[],
  extraYears: readonly number[] = [],
  currentYear = getDefaultArchiveYear(),
): number[] {
  const set = new Set<number>([currentYear]);
  for (const y of extraYears) {
    if (validateArchiveYear(y).valid) set.add(y);
  }
  for (const orn of ornaments) {
    set.add(resolveOrnamentYear(orn, currentYear));
  }
  return Array.from(set).sort((a, b) => b - a);
}

export function filterOrnamentsByYear<T extends Pick<PhotoOrnament, 'year' | 'createdAtMs'>>(
  ornaments: readonly T[],
  year: number,
  fallbackYear = DEFAULT_ARCHIVE_YEAR,
): T[] {
  return ornaments.filter((orn) => resolveOrnamentYear(orn, fallbackYear) === year);
}

export function getAdjacentOrnamentId(
  ornaments: readonly { id: string }[],
  currentId: string | null,
  direction: -1 | 1,
): string | null {
  if (!currentId || ornaments.length <= 1) return null;
  const idx = ornaments.findIndex((item) => item.id === currentId);
  if (idx === -1) return null;
  const nextIndex = (idx + direction + ornaments.length) % ornaments.length;
  return ornaments[nextIndex]?.id ?? null;
}

/**
 * Determines whether the active user may edit or remove a specific ornament:
 * - On own tree: always editable.
 * - On a shared collaborative tree: editable ONLY if the current user contributed that photo.
 * - On a read-only shared tree: never editable.
 */
export function canUserEditOrnament(params: {
  ornament: Pick<PhotoOrnament, 'ownerId' | 'contributorUid'>;
  currentUid: string | null;
  isViewingSharedTree: boolean;
  canContributeToSharedTree: boolean;
}): boolean {
  if (!params.isViewingSharedTree) return true;
  if (!params.canContributeToSharedTree || !params.currentUid) return false;
  return params.ornament.contributorUid === params.currentUid;
}
