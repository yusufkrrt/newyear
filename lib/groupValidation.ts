import { BLUEPRINT_LIMITS, ValidationResult } from './ornamentValidation';

export type InviteStatus = 'pending' | 'accepted' | 'declined';

export interface TreeGroup {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  allowContributions: boolean;
  createdAtMs: number;
}

export interface GroupInvite {
  id: string;
  groupId: string;
  groupName: string;
  inviterUid: string;
  inviterName: string;
  inviteeEmail: string;
  allowContributions: boolean;
  status: InviteStatus;
  acceptedByUid: string;
  createdAtMs: number;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateGroupName(name: string): ValidationResult {
  const trimmed = name.trim();
  if (trimmed.length < BLUEPRINT_LIMITS.GROUP_NAME_MIN) {
    return { valid: false, error: 'Grup adı boş bırakılamaz.' };
  }
  if (trimmed.length > BLUEPRINT_LIMITS.GROUP_NAME_MAX) {
    return {
      valid: false,
      error: `Grup adı en fazla ${BLUEPRINT_LIMITS.GROUP_NAME_MAX} karakter olabilir.`,
    };
  }
  return { valid: true };
}

export function sanitizeGroupName(name: string): string {
  return name.trim().slice(0, BLUEPRINT_LIMITS.GROUP_NAME_MAX);
}

export function validateInviteEmail(
  rawEmail: string,
  currentUserEmail?: string | null,
): ValidationResult {
  const normalized = normalizeEmail(rawEmail);
  if (normalized.length < BLUEPRINT_LIMITS.EMAIL_MIN) {
    return { valid: false, error: 'Lütfen geçerli bir e-posta adresi girin.' };
  }
  if (normalized.length > BLUEPRINT_LIMITS.EMAIL_MAX) {
    return { valid: false, error: 'E-posta adresi çok uzun.' };
  }
  if (!BLUEPRINT_LIMITS.EMAIL_PATTERN.test(normalized)) {
    return { valid: false, error: 'Geçerli bir e-posta formatı girin (örn: ad@gmail.com).' };
  }
  if (currentUserEmail && normalized === normalizeEmail(currentUserEmail)) {
    return { valid: false, error: 'Kendi e-posta adresinizi davet edemezsiniz.' };
  }
  return { valid: true };
}

export function hasDuplicateActiveInvite(
  existingInvites: readonly GroupInvite[],
  groupId: string,
  rawEmail: string,
): boolean {
  const target = normalizeEmail(rawEmail);
  return existingInvites.some(
    (inv) =>
      inv.groupId === groupId &&
      normalizeEmail(inv.inviteeEmail) === target &&
      (inv.status === 'pending' || inv.status === 'accepted'),
  );
}

export function canViewOwnerTree(
  currentUid: string | null,
  targetOwnerId: string,
  incomingInvites: readonly GroupInvite[],
): boolean {
  if (!currentUid) return false;
  if (currentUid === targetOwnerId) return true;
  return incomingInvites.some(
    (inv) =>
      inv.inviterUid === targetOwnerId &&
      inv.status === 'accepted' &&
      inv.acceptedByUid === currentUid,
  );
}

export function canContributeToOwnerTree(
  currentUid: string | null,
  targetOwnerId: string,
  incomingInvites: readonly GroupInvite[],
): boolean {
  if (!currentUid) return false;
  if (currentUid === targetOwnerId) return true;
  return incomingInvites.some(
    (inv) =>
      inv.inviterUid === targetOwnerId &&
      inv.status === 'accepted' &&
      inv.acceptedByUid === currentUid &&
      inv.allowContributions === true,
  );
}
