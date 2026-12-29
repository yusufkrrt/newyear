import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  isValidId,
  sanitizeCaption,
  sanitizeTreeName,
  validateCaption,
  validateFrameStyle,
  validateImageDataUrl,
  validateNewOrnamentInput,
  validateTreeName,
} from './ornamentValidation';

const SAMPLE_VALID_DATA_URL = 'data:image/jpeg;base64,' + 'A'.repeat(64);

test('isValidId enforces alphanumeric/hyphen/underscore and max 128 chars', () => {
  assert.equal(isValidId('user_123-ABC'), true);
  assert.equal(isValidId(''), false);
  assert.equal(isValidId('../etc/passwd'), false);
  assert.equal(isValidId('a'.repeat(129)), false);
});

test('validateTreeName rejects empty and oversized names', () => {
  assert.equal(validateTreeName('   ').valid, false);
  assert.equal(validateTreeName('Ailemizin 2027 Ağacı').valid, true);
  assert.equal(validateTreeName('a'.repeat(BLUEPRINT_LIMITS.TREE_NAME_MAX + 1)).valid, false);
  assert.equal(sanitizeTreeName('  Kış Masalı  '), 'Kış Masalı');
});

test('validateCaption allows optional caption up to 80 chars and rejects overflow', () => {
  assert.equal(validateCaption('').valid, true);
  assert.equal(validateCaption('Yılbaşı gecesi sıcak çikolata keyfi').valid, true);
  assert.equal(validateCaption('x'.repeat(BLUEPRINT_LIMITS.CAPTION_MAX + 1)).valid, false);
  assert.equal(sanitizeCaption('x'.repeat(100)).length, BLUEPRINT_LIMITS.CAPTION_MAX);
});

test('validateImageDataUrl strictly validates MIME prefix, base64 alphabet, and max length', () => {
  assert.equal(validateImageDataUrl('').valid, false);
  assert.equal(validateImageDataUrl('https://evil.example/photo.jpg').valid, false);
  assert.equal(validateImageDataUrl(SAMPLE_VALID_DATA_URL).valid, true);
});

test('validateFrameStyle accepts only enum values', () => {
  assert.equal(validateFrameStyle('gold'), true);
  assert.equal(validateFrameStyle('polaroid'), true);
  assert.equal(validateFrameStyle('ruby'), true);
  assert.equal(validateFrameStyle('frost'), true);
  assert.equal(validateFrameStyle('neon-plastic'), false);
});

test('validateNewOrnamentInput validates complete ornament payload end-to-end', () => {
  const ok = validateNewOrnamentInput({
    ownerId: 'uid_abc123',
    caption: 'İlk kar hatırası',
    imageDataUrl: SAMPLE_VALID_DATA_URL,
    frameStyle: 'polaroid',
    tier: 2,
    angle: 1.57,
    heightRatio: 0.45,
  });
  assert.equal(ok.valid, true);
});
