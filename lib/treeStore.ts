'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  BLUEPRINT_LIMITS,
  FrameStyle,
  LightTheme,
  PhotoOrnament,
  sanitizeCaption,
  sanitizeTreeName,
  SnowIntensity,
  StarStyle,
  UserTreeProfile,
  validateNewOrnamentInput,
  validateOrnamentCoordinates,
  validateTreeName,
} from './ornamentValidation';
import { TreeSlot } from './treePlacement';

export const DEFAULT_TREE_PROFILE_SETTINGS: Omit<UserTreeProfile, 'ownerId'> = {
  treeName: 'Benim Yılbaşı Ağacım',
  lightTheme: 'warm-gold',
  snowIntensity: 'gentle',
  starStyle: 'classic-gold',
};

function generateOrnamentId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `orn_${Date.now().toString(36)}_${rand}`;
}

export async function ensureAndLoadUserTree(
  uid: string,
  displayName?: string | null,
): Promise<UserTreeProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      ownerId: String(data.ownerId ?? uid),
      treeName: String(data.treeName ?? DEFAULT_TREE_PROFILE_SETTINGS.treeName),
      lightTheme: (data.lightTheme as LightTheme) ?? DEFAULT_TREE_PROFILE_SETTINGS.lightTheme,
      snowIntensity:
        (data.snowIntensity as SnowIntensity) ?? DEFAULT_TREE_PROFILE_SETTINGS.snowIntensity,
      starStyle: (data.starStyle as StarStyle) ?? DEFAULT_TREE_PROFILE_SETTINGS.starStyle,
    };
  }

  const firstName = displayName?.trim().split(/\s+/)[0];
  const initialName = sanitizeTreeName(
    firstName ? `${firstName} — Yılbaşı Ağacım` : DEFAULT_TREE_PROFILE_SETTINGS.treeName,
  );

  const newProfile: UserTreeProfile = {
    ownerId: uid,
    treeName: initialName || DEFAULT_TREE_PROFILE_SETTINGS.treeName,
    lightTheme: DEFAULT_TREE_PROFILE_SETTINGS.lightTheme,
    snowIntensity: DEFAULT_TREE_PROFILE_SETTINGS.snowIntensity,
    starStyle: DEFAULT_TREE_PROFILE_SETTINGS.starStyle,
  };

  try {
    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return newProfile;
}

export async function loadViewerCanContribute(
  ownerUid: string,
  viewerUid: string,
): Promise<boolean> {
  const path = `users/${ownerUid}/viewers/${viewerUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', ownerUid, 'viewers', viewerUid));
    if (!snap.exists()) return false;
    return snap.data().canContribute === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadSharedOwnerTree(
  ownerUid: string,
  viewerUid?: string,
): Promise<{ profile: UserTreeProfile; ornaments: PhotoOrnament[]; canContribute: boolean }> {
  const path = `users/${ownerUid}`;
  const ref = doc(db, 'users', ownerUid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error('Bu kullanıcının yılbaşı ağacı henüz oluşturulmamış.');
  }

  const data = snap.data();
  const profile: UserTreeProfile = {
    ownerId: String(data.ownerId ?? ownerUid),
    treeName: String(data.treeName ?? 'Paylaşılan Yılbaşı Ağacı'),
    lightTheme: (data.lightTheme as LightTheme) ?? DEFAULT_TREE_PROFILE_SETTINGS.lightTheme,
    snowIntensity:
      (data.snowIntensity as SnowIntensity) ?? DEFAULT_TREE_PROFILE_SETTINGS.snowIntensity,
    starStyle: (data.starStyle as StarStyle) ?? DEFAULT_TREE_PROFILE_SETTINGS.starStyle,
  };

  const [ornaments, canContribute] = await Promise.all([
    loadUserOrnaments(ownerUid),
    viewerUid ? loadViewerCanContribute(ownerUid, viewerUid) : Promise.resolve(false),
  ]);
  return { profile, ornaments, canContribute };
}

export async function updateUserTreeSettings(
  uid: string,
  updates: Partial<Pick<UserTreeProfile, 'treeName' | 'lightTheme' | 'snowIntensity' | 'starStyle'>>,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.treeName !== undefined) {
    const check = validateTreeName(updates.treeName);
    if (!check.valid) throw new Error(check.error);
    payload.treeName = sanitizeTreeName(updates.treeName);
  }
  if (updates.lightTheme !== undefined) payload.lightTheme = updates.lightTheme;
  if (updates.snowIntensity !== undefined) payload.snowIntensity = updates.snowIntensity;
  if (updates.starStyle !== undefined) payload.starStyle = updates.starStyle;

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserOrnaments(ownerUid: string): Promise<PhotoOrnament[]> {
  const path = `users/${ownerUid}/ornaments`;
  try {
    const q = query(
      collection(db, 'users', ownerUid, 'ornaments'),
      where('ownerId', '==', ownerUid),
      orderBy('createdAt', 'asc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      const parsedYear =
        typeof data.year === 'number' && Number.isInteger(data.year) ? data.year : undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ownerUid),
        contributorUid:
          typeof data.contributorUid === 'string' && data.contributorUid.length > 0
            ? data.contributorUid
            : String(data.ownerId ?? ownerUid),
        contributorName:
          typeof data.contributorName === 'string' ? data.contributorName : undefined,
        year: parsedYear,
        caption: String(data.caption ?? ''),
        imageDataUrl: String(data.imageDataUrl ?? ''),
        frameStyle: (data.frameStyle as FrameStyle) ?? 'gold',
        tier: Number(data.tier ?? 0),
        angle: Number(data.angle ?? 0),
        heightRatio: Number(data.heightRatio ?? 0.4),
        createdAtMs: createdTs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPhotoOrnament(
  treeOwnerUid: string,
  params: {
    caption: string;
    imageDataUrl: string;
    frameStyle: FrameStyle;
    slot: TreeSlot;
    year: number;
    contributorUid?: string;
    contributorName?: string;
  },
): Promise<PhotoOrnament> {
  const cleanCaption = sanitizeCaption(params.caption);
  const actualContributorUid = params.contributorUid || treeOwnerUid;
  const cleanContributorName = (params.contributorName ?? '').trim().slice(0, BLUEPRINT_LIMITS.CONTRIBUTOR_NAME_MAX);
  const validation = validateNewOrnamentInput({
    ownerId: treeOwnerUid,
    contributorUid: actualContributorUid,
    contributorName: cleanContributorName,
    year: params.year,
    caption: cleanCaption,
    imageDataUrl: params.imageDataUrl,
    frameStyle: params.frameStyle,
    tier: params.slot.tier,
    angle: params.slot.angle,
    heightRatio: params.slot.heightRatio,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'Geçersiz süsleme verisi.');
  }

  const ornamentId = generateOrnamentId();
  const path = `users/${treeOwnerUid}/ornaments/${ornamentId}`;
  const ref = doc(db, 'users', treeOwnerUid, 'ornaments', ornamentId);

  try {
    await setDoc(ref, {
      ownerId: treeOwnerUid,
      contributorUid: actualContributorUid,
      contributorName: cleanContributorName,
      year: params.year,
      caption: cleanCaption,
      imageDataUrl: params.imageDataUrl,
      frameStyle: params.frameStyle,
      tier: params.slot.tier,
      angle: params.slot.angle,
      heightRatio: params.slot.heightRatio,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ornamentId,
    ownerId: treeOwnerUid,
    contributorUid: actualContributorUid,
    contributorName: cleanContributorName || undefined,
    year: params.year,
    caption: cleanCaption,
    imageDataUrl: params.imageDataUrl,
    frameStyle: params.frameStyle,
    tier: params.slot.tier,
    angle: params.slot.angle,
    heightRatio: params.slot.heightRatio,
    createdAtMs: Date.now(),
  };
}

export async function updateOrnamentDetails(
  uid: string,
  ornamentId: string,
  details: { caption: string; frameStyle: FrameStyle },
): Promise<void> {
  const path = `users/${uid}/ornaments/${ornamentId}`;
  const ref = doc(db, 'users', uid, 'ornaments', ornamentId);
  try {
    await updateDoc(ref, {
      caption: sanitizeCaption(details.caption),
      frameStyle: details.frameStyle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function repositionOrnament(
  uid: string,
  ornamentId: string,
  slot: TreeSlot,
): Promise<void> {
  const check = validateOrnamentCoordinates(slot.tier, slot.angle, slot.heightRatio);
  if (!check.valid) throw new Error(check.error);

  const path = `users/${uid}/ornaments/${ornamentId}`;
  const ref = doc(db, 'users', uid, 'ornaments', ornamentId);
  try {
    await updateDoc(ref, {
      tier: slot.tier,
      angle: slot.angle,
      heightRatio: slot.heightRatio,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePhotoOrnament(uid: string, ornamentId: string): Promise<void> {
  const path = `users/${uid}/ornaments/${ornamentId}`;
  const ref = doc(db, 'users', uid, 'ornaments', ornamentId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
