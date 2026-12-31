export type LightTheme = 'warm-gold' | 'festive-multi' | 'aurora-frost';
export type SnowIntensity = 'off' | 'gentle' | 'heavy';
export type StarStyle = 'classic-gold' | 'crystal-ice';
export type FrameStyle = 'gold' | 'polaroid' | 'ruby' | 'frost';

export interface UserTreeProfile {
  ownerId: string;
  treeName: string;
  lightTheme: LightTheme;
  snowIntensity: SnowIntensity;
  starStyle: StarStyle;
}

export interface PhotoOrnament {
  id: string;
  ownerId: string;
  contributorUid?: string;
  contributorName?: string;
  year?: number;
  caption: string;
  imageDataUrl: string;
  frameStyle: FrameStyle;
  tier: number;
  angle: number;
  heightRatio: number;
  createdAtMs: number;
}

export const BLUEPRINT_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  TREE_NAME_MIN: 1,
  TREE_NAME_MAX: 60,
  GROUP_NAME_MIN: 1,
  GROUP_NAME_MAX: 60,
  CONTRIBUTOR_NAME_MAX: 60,
  EMAIL_MIN: 5,
  EMAIL_MAX: 120,
  EMAIL_PATTERN: /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/,
  CAPTION_MAX: 80,
  IMAGE_DATA_URL_MIN: 30,
  IMAGE_DATA_URL_MAX: 160000,
  IMAGE_DATA_URL_PATTERN: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
  MAX_ORNAMENTS_PER_TREE: 60,
  MAX_BATCH_UPLOAD_COUNT: 12,
  ARCHIVE_YEAR_MIN: 2020,
  ARCHIVE_YEAR_MAX: 2100,
  TIER_MIN: 0,
  TIER_MAX: 4,
  ANGLE_MIN: 0,
  ANGLE_MAX: 6.2832,
  HEIGHT_RATIO_MIN: 0.12,
  HEIGHT_RATIO_MAX: 0.88,
} as const;

export const ALLOWED_FRAME_STYLES: readonly FrameStyle[] = [
  'gold',
  'polaroid',
  'ruby',
  'frost',
];

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function isValidId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.ID_MAX_LENGTH &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function validateTreeName(name: string): ValidationResult {
  const trimmed = name.trim();
  if (trimmed.length < BLUEPRINT_LIMITS.TREE_NAME_MIN) {
    return { valid: false, error: 'Ağaç adı boş bırakılamaz.' };
  }
  if (trimmed.length > BLUEPRINT_LIMITS.TREE_NAME_MAX) {
    return {
      valid: false,
      error: `Ağaç adı en fazla ${BLUEPRINT_LIMITS.TREE_NAME_MAX} karakter olabilir.`,
    };
  }
  return { valid: true };
}

export function sanitizeTreeName(name: string): string {
  return name.trim().slice(0, BLUEPRINT_LIMITS.TREE_NAME_MAX);
}

export function validateCaption(caption: string): ValidationResult {
  if (typeof caption !== 'string') {
    return { valid: false, error: 'Not geçerli bir metin olmalıdır.' };
  }
  if (caption.trim().length > BLUEPRINT_LIMITS.CAPTION_MAX) {
    return {
      valid: false,
      error: `Anı notu en fazla ${BLUEPRINT_LIMITS.CAPTION_MAX} karakter olabilir.`,
    };
  }
  return { valid: true };
}

export function sanitizeCaption(caption: string): string {
  return caption.trim().slice(0, BLUEPRINT_LIMITS.CAPTION_MAX);
}

export function validateFrameStyle(style: string): style is FrameStyle {
  return (ALLOWED_FRAME_STYLES as readonly string[]).includes(style);
}

export function validateImageDataUrl(dataUrl: string): ValidationResult {
  if (typeof dataUrl !== 'string' || dataUrl.length < BLUEPRINT_LIMITS.IMAGE_DATA_URL_MIN) {
    return { valid: false, error: 'Lütfen ağaca eklemek için bir fotoğraf seçin.' };
  }
  if (dataUrl.length > BLUEPRINT_LIMITS.IMAGE_DATA_URL_MAX) {
    return {
      valid: false,
      error: 'Fotoğraf boyutu sınırı aşıyor. Lütfen daha küçük bir görsel seçin.',
    };
  }
  if (!BLUEPRINT_LIMITS.IMAGE_DATA_URL_PATTERN.test(dataUrl)) {
    return {
      valid: false,
      error: 'Yalnızca JPEG, PNG veya WebP görselleri desteklenir.',
    };
  }
  return { valid: true };
}

export function validateOrnamentCoordinates(
  tier: number,
  angle: number,
  heightRatio: number,
): ValidationResult {
  if (
    !Number.isFinite(tier) ||
    tier < BLUEPRINT_LIMITS.TIER_MIN ||
    tier > BLUEPRINT_LIMITS.TIER_MAX
  ) {
    return { valid: false, error: 'Geçersiz dal katmanı.' };
  }
  if (
    !Number.isFinite(angle) ||
    angle < BLUEPRINT_LIMITS.ANGLE_MIN ||
    angle > BLUEPRINT_LIMITS.ANGLE_MAX
  ) {
    return { valid: false, error: 'Geçersiz ağaç açısı.' };
  }
  if (
    !Number.isFinite(heightRatio) ||
    heightRatio < BLUEPRINT_LIMITS.HEIGHT_RATIO_MIN ||
    heightRatio > BLUEPRINT_LIMITS.HEIGHT_RATIO_MAX
  ) {
    return { valid: false, error: 'Geçersiz ağaç yüksekliği.' };
  }
  return { valid: true };
}

export function sanitizeContributorName(name: string): string {
  return name.trim().slice(0, BLUEPRINT_LIMITS.CONTRIBUTOR_NAME_MAX);
}

export function validateNewOrnamentInput(input: {
  ownerId: string;
  contributorUid?: string;
  contributorName?: string;
  year?: number;
  caption: string;
  imageDataUrl: string;
  frameStyle: string;
  tier: number;
  angle: number;
  heightRatio: number;
}): ValidationResult {
  if (!isValidId(input.ownerId)) {
    return { valid: false, error: 'Geçersiz kullanıcı kimliği.' };
  }
  if (input.contributorUid !== undefined && !isValidId(input.contributorUid)) {
    return { valid: false, error: 'Geçersiz katılımcı kimliği.' };
  }
  if (
    input.contributorName !== undefined &&
    input.contributorName.trim().length > BLUEPRINT_LIMITS.CONTRIBUTOR_NAME_MAX
  ) {
    return { valid: false, error: 'Katılımcı adı çok uzun.' };
  }
  if (
    input.year !== undefined &&
    (!Number.isInteger(input.year) ||
      input.year < BLUEPRINT_LIMITS.ARCHIVE_YEAR_MIN ||
      input.year > BLUEPRINT_LIMITS.ARCHIVE_YEAR_MAX)
  ) {
    return { valid: false, error: 'Geçersiz arşiv yılı.' };
  }
  const imgCheck = validateImageDataUrl(input.imageDataUrl);
  if (!imgCheck.valid) return imgCheck;

  const captionCheck = validateCaption(input.caption);
  if (!captionCheck.valid) return captionCheck;

  if (!validateFrameStyle(input.frameStyle)) {
    return { valid: false, error: 'Geçersiz çerçeve stili.' };
  }

  return validateOrnamentCoordinates(input.tier, input.angle, input.heightRatio);
}
