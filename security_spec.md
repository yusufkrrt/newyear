# Security Specification — Anı Çamı (Invite-Only Group Visibility & Private 3D Trees)

## 1. Data Invariants

1. **Zero Unauthorized Tree Visibility**: By default, no user may read another user's `/users/{userId}` or `/users/{userId}/ornaments/{ornamentId}`. Read-only access is granted **exclusively** if `/users/{userId}/viewers/{request.auth.uid}` exists.
2. **Invite-Acceptance Atomicity**: A `/users/{ownerId}/viewers/{viewerUid}` document can ONLY be created when `viewerUid == request.auth.uid` AND a matching `/groupInvites/{invitationId}` created by `ownerId` for `request.auth.token.email.lower()` transitions atomically (`getAfter`) to `status == 'accepted'`.
3. **Read-Only Guest Access**: Accepted viewers can NEVER create, update, or delete the owner's tree settings or photo ornaments.
4. **Instant Revocation**: Deleting `/users/{ownerId}/viewers/{viewerUid}` (by the owner removing a member or the member leaving) immediately revokes all read access to `ownerId`'s tree and ornaments.
5. **No User Enumeration & Strict Invite Isolation**: `allow list` on `/users` is unconditionally `false`. `/groupInvites` can ONLY be read or listed by the `inviterUid` or the verified user whose lowercase email equals `inviteeEmail`.
6. **Terminal Invitation State Locking**: Once an invitation reaches `'accepted'` or `'declined'`, its status cannot be mutated again.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Action | Expected Result |
|---|---------------|-------------|------------------------------|-----------------|
| 1 | Uninvited Cross-User Tree Read | `/users/victimUid` | Uninvited user attempts `get` on `/users/victimUid` | `PERMISSION_DENIED` |
| 2 | User Directory Enumeration | `/users` | Attacker attempts `list` on `/users` | `PERMISSION_DENIED` |
| 3 | Premature Access While Pending | `/users/victimUid/ornaments` | Invited user with `status: 'pending'` lists ornaments before accepting | `PERMISSION_DENIED` |
| 4 | Forged Viewer Grant Injection | `/users/victimUid/viewers/attackerUid` | Attacker creates viewer grant without a valid accepted invite from `victimUid` | `PERMISSION_DENIED` |
| 5 | Accepted Viewer Write Escalation | `/users/victimUid/ornaments/orn1` | Accepted viewer attempts `create`, `update`, or `delete` on victim's ornament | `PERMISSION_DENIED` |
| 6 | Unverified Email Invite Spoof | `/groupInvites/inv1` | User with `email_verified: false` tries to accept someone else's email invite | `PERMISSION_DENIED` |
| 7 | Other User's Invite Snooping | `/groupInvites` | Attacker queries or gets an invite belonging to neither their UID nor email | `PERMISSION_DENIED` |
| 8 | Group Hijack / Foreign Invite Creation | `/groupInvites/inv2` | Attacker creates invite referencing a `groupId` owned by `victimUid` | `PERMISSION_DENIED` |
| 9 | Shadow / Ghost Field Injection | `/groups/grp1` | Valid group payload + `{ "isAdmin": true }` | `PERMISSION_DENIED` |
| 10 | Terminal Invite State Replay | `/groupInvites/inv1` | Invitee tries to flip a `'declined'` invite back to `'accepted'` | `PERMISSION_DENIED` |
| 11 | Backdated Timestamp & Immutable Hijack | `/users/attackerUid/ornaments/orn1` | Client sends old `createdAt` or mutates `ownerId`/`imageDataUrl` | `PERMISSION_DENIED` |
| 12 | Oversized Payload / ID Poisoning | `/users/attackerUid/ornaments/bad$id` | Invalid ID regex or `imageDataUrl` > 160000 chars or `caption` > 80 chars | `PERMISSION_DENIED` |
