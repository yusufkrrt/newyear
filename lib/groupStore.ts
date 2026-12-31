'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  GroupInvite,
  hasDuplicateActiveInvite,
  InviteStatus,
  normalizeEmail,
  sanitizeGroupName,
  TreeGroup,
  validateGroupName,
  validateInviteEmail,
} from './groupValidation';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function mapInviteDoc(id: string, data: Record<string, unknown>): GroupInvite {
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  return {
    id,
    groupId: String(data.groupId ?? ''),
    groupName: String(data.groupName ?? ''),
    inviterUid: String(data.inviterUid ?? ''),
    inviterName: String(data.inviterName ?? ''),
    inviteeEmail: String(data.inviteeEmail ?? ''),
    allowContributions: data.allowContributions === true,
    status: (data.status as InviteStatus) ?? 'pending',
    acceptedByUid: String(data.acceptedByUid ?? ''),
    createdAtMs: createdTs,
  };
}

export async function loadOwnedGroups(uid: string): Promise<TreeGroup[]> {
  const path = 'groups';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdTs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          ownerName: String(data.ownerName ?? 'Kullanıcı'),
          name: String(data.name ?? 'Grubum'),
          allowContributions: data.allowContributions === true,
          createdAtMs: createdTs,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPrivateGroup(
  uid: string,
  ownerName: string,
  rawGroupName: string,
  allowContributions = false,
): Promise<TreeGroup> {
  const check = validateGroupName(rawGroupName);
  if (!check.valid) throw new Error(check.error);

  const cleanName = sanitizeGroupName(rawGroupName);
  const cleanOwnerName = sanitizeGroupName(ownerName || 'Kullanıcı') || 'Kullanıcı';
  const groupId = generateId('grp');
  const path = `groups/${groupId}`;

  try {
    await setDoc(doc(db, 'groups', groupId), {
      ownerId: uid,
      ownerName: cleanOwnerName,
      name: cleanName,
      allowContributions: Boolean(allowContributions),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: groupId,
    ownerId: uid,
    ownerName: cleanOwnerName,
    name: cleanName,
    allowContributions: Boolean(allowContributions),
    createdAtMs: Date.now(),
  };
}

/**
 * Toggles collaborative photo contribution permission on an owned group
 * and atomically synchronizes pending/accepted invites and active viewer grants.
 */
export async function toggleGroupContributions(
  ownerUid: string,
  groupId: string,
  allowContributions: boolean,
  allGroups: readonly TreeGroup[],
  allSentInvites: readonly GroupInvite[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', groupId), {
    allowContributions,
    updatedAt: serverTimestamp(),
  });

  const groupInvites = allSentInvites.filter(
    (inv) => inv.groupId === groupId && (inv.status === 'pending' || inv.status === 'accepted'),
  );

  const affectedViewerUids = new Set<string>();
  for (const inv of groupInvites) {
    batch.update(doc(db, 'groupInvites', inv.id), {
      allowContributions,
      updatedAt: serverTimestamp(),
    });
    if (inv.status === 'accepted' && inv.acceptedByUid) {
      affectedViewerUids.add(inv.acceptedByUid);
    }
  }

  for (const viewerUid of affectedViewerUids) {
    // Check if the viewer still has another collaborative group from the same owner
    const hasOtherCollaborativeGroup = allSentInvites.some((other) => {
      if (other.groupId === groupId) return false;
      if (other.status !== 'accepted' || other.acceptedByUid !== viewerUid) return false;
      const otherGroup = allGroups.find((g) => g.id === other.groupId);
      return otherGroup ? otherGroup.allowContributions : other.allowContributions;
    });
    const effectiveCanContribute = allowContributions || hasOtherCollaborativeGroup;
    batch.update(doc(db, 'users', ownerUid, 'viewers', viewerUid), {
      canContribute: effectiveCanContribute,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function loadSentInvites(uid: string): Promise<GroupInvite[]> {
  const path = 'groupInvites';
  try {
    const q = query(collection(db, path), where('inviterUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapInviteDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadIncomingInvites(userEmail: string): Promise<GroupInvite[]> {
  const cleanEmail = normalizeEmail(userEmail);
  if (!cleanEmail) return [];
  const path = 'groupInvites';
  try {
    const q = query(collection(db, path), where('inviteeEmail', '==', cleanEmail), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapInviteDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendGroupEmailInvite(params: {
  uid: string;
  inviterName: string;
  inviterEmail: string | null;
  group: TreeGroup;
  inviteeEmail: string;
  existingSentInvites: readonly GroupInvite[];
}): Promise<GroupInvite> {
  const emailCheck = validateInviteEmail(params.inviteeEmail, params.inviterEmail);
  if (!emailCheck.valid) throw new Error(emailCheck.error);

  if (hasDuplicateActiveInvite(params.existingSentInvites, params.group.id, params.inviteeEmail)) {
    throw new Error('Bu e-posta adresine bu grup için zaten aktif bir davet gönderilmiş.');
  }

  const normalizedEmail = normalizeEmail(params.inviteeEmail);
  const cleanInviterName = sanitizeGroupName(params.inviterName || 'Kullanıcı') || 'Kullanıcı';
  const inviteId = generateId('inv');
  const path = `groupInvites/${inviteId}`;

  try {
    await setDoc(doc(db, 'groupInvites', inviteId), {
      groupId: params.group.id,
      groupName: params.group.name,
      inviterUid: params.uid,
      inviterName: cleanInviterName,
      inviteeEmail: normalizedEmail,
      allowContributions: Boolean(params.group.allowContributions),
      status: 'pending',
      acceptedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: inviteId,
    groupId: params.group.id,
    groupName: params.group.name,
    inviterUid: params.uid,
    inviterName: cleanInviterName,
    inviteeEmail: normalizedEmail,
    allowContributions: Boolean(params.group.allowContributions),
    status: 'pending',
    acceptedByUid: '',
    createdAtMs: Date.now(),
  };
}

/**
 * Atomically accepts a pending group invite AND creates the viewer/contributor grant
 * under /users/{inviterUid}/viewers/{viewerUid}.
 */
export async function acceptGroupInvite(viewerUid: string, invite: GroupInvite): Promise<void> {
  const batch = writeBatch(db);
  const inviteRef = doc(db, 'groupInvites', invite.id);
  const viewerRef = doc(db, 'users', invite.inviterUid, 'viewers', viewerUid);

  batch.update(inviteRef, {
    status: 'accepted',
    acceptedByUid: viewerUid,
    updatedAt: serverTimestamp(),
  });

  batch.set(viewerRef, {
    ownerId: invite.inviterUid,
    viewerUid,
    groupId: invite.groupId,
    invitationId: invite.id,
    canContribute: Boolean(invite.allowContributions),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groupInvites/${invite.id}`);
  }
}

export async function declineGroupInvite(inviteId: string): Promise<void> {
  const path = `groupInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'groupInvites', inviteId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Removes an invitation from a group and immediately revokes the viewer grant if the user
 * no longer has any other accepted invite to the owner's tree.
 */
export async function revokeGroupInvite(
  inviterUid: string,
  invite: GroupInvite,
  allSentInvites: readonly GroupInvite[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groupInvites', invite.id));

  if (invite.acceptedByUid) {
    const stillAcceptedElsewhere = allSentInvites.some(
      (other) =>
        other.id !== invite.id &&
        other.status === 'accepted' &&
        other.acceptedByUid === invite.acceptedByUid,
    );
    if (!stillAcceptedElsewhere) {
      batch.delete(doc(db, 'users', inviterUid, 'viewers', invite.acceptedByUid));
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groupInvites/${invite.id}`);
  }
}

export async function leaveAcceptedInvite(
  viewerUid: string,
  invite: GroupInvite,
  allIncomingInvites: readonly GroupInvite[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groupInvites', invite.id));

  const stillAcceptedElsewhere = allIncomingInvites.some(
    (other) =>
      other.id !== invite.id &&
      other.inviterUid === invite.inviterUid &&
      other.status === 'accepted' &&
      other.acceptedByUid === viewerUid,
  );
  if (!stillAcceptedElsewhere) {
    batch.delete(doc(db, 'users', invite.inviterUid, 'viewers', viewerUid));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groupInvites/${invite.id}`);
  }
}

export async function deletePrivateGroup(
  ownerUid: string,
  groupId: string,
  allSentInvites: readonly GroupInvite[],
): Promise<void> {
  const groupInvites = allSentInvites.filter((inv) => inv.groupId === groupId);
  const remainingAccepted = allSentInvites.filter(
    (inv) => inv.groupId !== groupId && inv.status === 'accepted',
  );

  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', groupId));

  const viewersToRevoke = new Set<string>();
  for (const inv of groupInvites) {
    batch.delete(doc(db, 'groupInvites', inv.id));
    if (inv.acceptedByUid) {
      const stillAccepted = remainingAccepted.some(
        (other) => other.acceptedByUid === inv.acceptedByUid,
      );
      if (!stillAccepted) {
        viewersToRevoke.add(inv.acceptedByUid);
      }
    }
  }

  for (const viewerUid of viewersToRevoke) {
    batch.delete(doc(db, 'users', ownerUid, 'viewers', viewerUid));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}`);
  }
}

export async function removeGroupQuick(groupId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}`);
  }
}
