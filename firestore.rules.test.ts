import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'),
);

test('rules use version 2 and lead with global default-deny catch-all', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  const denyIdx = rulesText.indexOf('match /{document=**}');
  const usersIdx = rulesText.indexOf('match /users/{userId}');
  assert.ok(denyIdx > 0 && denyIdx < usersIdx);
});

test('Dirty Dozen #1 & #2: forbids user enumeration and restricts tree reads to owner or accepted viewer', () => {
  assert.match(rulesText, /allow list:\s*if false;/);
  assert.match(rulesText, /\(request\.auth\.uid == userId \|\| isAcceptedViewer\(userId\)\)/);
});

test('Dirty Dozen #3 & #4: viewer grant requires atomic getAfter accepted invite and prevents canContribute self-escalation', () => {
  assert.match(
    rulesText,
    /getAfter\(\/databases\/\$\(database\)\/documents\/groupInvites\/\$\(data\.invitationId\)\)\.data\.status == 'accepted'/,
  );
  assert.match(
    rulesText,
    /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(existing\(\)\.inviterUid\)\/viewers\/\$\(request\.auth\.uid\)\)/,
  );
  assert.match(
    rulesText,
    /get\(\/databases\/\$\(database\)\/documents\/groups\/\$\(data\.groupId\)\)\.data\.allowContributions == true/,
  );
});

test('Dirty Dozen #5: ornament create/update/delete enforce owner or verified collaborative contributor identity', () => {
  const ornamentsBlock = rulesText.slice(
    rulesText.indexOf('match /ornaments/{ornamentId}'),
    rulesText.indexOf('match /viewers/{viewerUid}'),
  );
  assert.match(ornamentsBlock, /isValidPhotoOrnament\(incoming\(\), userId\)/);
  assert.match(ornamentsBlock, /isAcceptedContributor\(userId\)/);
  assert.match(ornamentsBlock, /incoming\(\)\.contributorUid == request\.auth\.uid/);
  assert.match(ornamentsBlock, /existing\(\)\.contributorUid == request\.auth\.uid/);
});

test('Dirty Dozen #6, #7, #8: invites require verified email, scoped list query, and group ownership Master Gate', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(
    rulesText,
    /resource\.data\.inviterUid == request\.auth\.uid\s*\|\|\s*resource\.data\.inviteeEmail == authEmailLower\(\)/,
  );
  assert.match(
    rulesText,
    /get\(\/databases\/\$\(database\)\/documents\/groups\/\$\(incoming\(\)\.groupId\)\)\.data\.ownerId == request\.auth\.uid/,
  );
});

test('Dirty Dozen #9, #10, #11, #12: terminal invite locking, blueprint maxLength sync, year bounds, and server timestamps', () => {
  assert.match(rulesText, /existing\(\)\.status == 'pending'/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /data\.year >= 2020 && data\.year <= 2100/);
  assert.ok(
    rulesText.includes(`data.name.size() <= ${blueprint.entities.TreeGroup.properties.name.maxLength}`),
  );
  assert.ok(
    rulesText.includes(`data.caption.size() <= ${blueprint.entities.PhotoOrnament.properties.caption.maxLength}`),
  );
  assert.ok(
    rulesText.includes(`data.imageDataUrl.size() <= ${blueprint.entities.PhotoOrnament.properties.imageDataUrl.maxLength}`),
  );
});
