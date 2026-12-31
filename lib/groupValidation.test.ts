import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canContributeToOwnerTree,
  canViewOwnerTree,
  GroupInvite,
  hasDuplicateActiveInvite,
  normalizeEmail,
  validateGroupName,
  validateInviteEmail,
} from './groupValidation';

const SAMPLE_INVITES: GroupInvite[] = [
  {
    id: 'inv_1',
    groupId: 'grp_1',
    groupName: 'Ailemiz',
    inviterUid: 'owner_a',
    inviterName: 'Elif',
    inviteeEmail: 'ayse@gmail.com',
    allowContributions: true,
    status: 'pending',
    acceptedByUid: '',
    createdAtMs: 1000,
  },
  {
    id: 'inv_2',
    groupId: 'grp_2',
    groupName: 'Üniversite',
    inviterUid: 'owner_b',
    inviterName: 'Mert',
    inviteeEmail: 'ayse@gmail.com',
    allowContributions: false,
    status: 'accepted',
    acceptedByUid: 'user_ayse',
    createdAtMs: 2000,
  },
  {
    id: 'inv_3',
    groupId: 'grp_3',
    groupName: 'Ortak Aile Çamı',
    inviterUid: 'owner_c',
    inviterName: 'Kerem',
    inviteeEmail: 'ayse@gmail.com',
    allowContributions: true,
    status: 'accepted',
    acceptedByUid: 'user_ayse',
    createdAtMs: 3000,
  },
];

test('validateGroupName rejects empty and oversized group names', () => {
  assert.equal(validateGroupName('   ').valid, false);
  assert.equal(validateGroupName('Yılbaşı Ekibimiz').valid, true);
  assert.equal(validateGroupName('x'.repeat(61)).valid, false);
});

test('validateInviteEmail enforces email format and prevents self-invite', () => {
  assert.equal(validateInviteEmail('invalid-email').valid, false);
  assert.equal(validateInviteEmail('  Friend@Gmail.com ').valid, true);
  assert.equal(normalizeEmail('  Friend@Gmail.com '), 'friend@gmail.com');
  assert.equal(validateInviteEmail('me@gmail.com', 'ME@gmail.com').valid, false);
});

test('hasDuplicateActiveInvite prevents duplicate pending or accepted email invites in the same group', () => {
  assert.equal(hasDuplicateActiveInvite(SAMPLE_INVITES, 'grp_1', 'AYSE@gmail.com'), true);
  assert.equal(hasDuplicateActiveInvite(SAMPLE_INVITES, 'grp_1', 'other@gmail.com'), false);
  assert.equal(hasDuplicateActiveInvite(SAMPLE_INVITES, 'grp_other', 'ayse@gmail.com'), false);
});

test('canViewOwnerTree grants access ONLY to owner or accepted invitee, never pending invitees', () => {
  assert.equal(canViewOwnerTree('owner_a', 'owner_a', SAMPLE_INVITES), true);
  assert.equal(canViewOwnerTree('user_ayse', 'owner_a', SAMPLE_INVITES), false); // pending -> denied
  assert.equal(canViewOwnerTree('user_ayse', 'owner_b', SAMPLE_INVITES), true); // accepted -> allowed
  assert.equal(canViewOwnerTree('stranger', 'owner_b', SAMPLE_INVITES), false);
});

test('canContributeToOwnerTree grants write access ONLY to owner or accepted collaborative invitees', () => {
  assert.equal(canContributeToOwnerTree('owner_b', 'owner_b', SAMPLE_INVITES), true);
  assert.equal(canContributeToOwnerTree('user_ayse', 'owner_a', SAMPLE_INVITES), false); // pending
  assert.equal(canContributeToOwnerTree('user_ayse', 'owner_b', SAMPLE_INVITES), false); // read-only
  assert.equal(canContributeToOwnerTree('user_ayse', 'owner_c', SAMPLE_INVITES), true); // accepted + collaborative
});
