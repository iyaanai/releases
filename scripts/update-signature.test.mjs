// node --test "scripts/*.test.mjs" (tasks 6.4 and 6.5, ADR-075)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testKeys, testProgram } from './test-keys.mjs';
import { carriesAuthenticode, parsePublicKey, SignatureError, signedVersion, verifyUpdateSignature } from './update-signature.mjs';

const file = Buffer.from('an installer');
const b64 = (text) => Buffer.from(text).toString('base64');

test('accepts an installer signed for its version with the key the app ships', () => {
  const { pub, signFile } = testKeys();
  assert.equal(signedVersion(signFile(file, '1.1.0')), '1.1.0');
  assert.equal(verifyUpdateSignature(file, signFile(file, '1.1.0'), pub, '1.1.0'), true);
});

test('refuses a changed installer, another key, and a changed trusted comment', () => {
  const { pub, signFile } = testKeys();
  const signature = signFile(file, '1.1.0');
  assert.throws(() => verifyUpdateSignature(Buffer.from('an installer!'), signature, pub, '1.1.0'), /does not match/);
  assert.throws(() => verifyUpdateSignature(file, testKeys().signFile(file, '1.1.0'), pub, '1.1.0'), /another update key/);
  const text = Buffer.from(signature, 'base64').toString('utf8').replace('version:1.1.0', 'version:1.2.0');
  assert.throws(() => verifyUpdateSignature(file, b64(text), pub, '1.2.0'), /trusted comment was changed/);
});

test('refuses an older genuine installer under a newer version, and one signed for no version', () => {
  const { pub, signFile } = testKeys();
  assert.throws(() => verifyUpdateSignature(file, signFile(file, '1.0.0'), pub, '1.1.0'), /signed for version 1\.0\.0, not 1\.1\.0/);
  assert.throws(() => verifyUpdateSignature(file, signFile(file), pub, '1.1.0'), /signed for version \(none\)/);
});

test('reads only keys and signatures', () => {
  assert.throws(() => parsePublicKey('nonsense'), SignatureError);
  assert.throws(() => signedVersion(b64('nonsense')), SignatureError);
});

test('tells a program that carries Authenticode from one that doesn’t', () => {
  assert.equal(carriesAuthenticode(testProgram('x')), false);
  assert.equal(carriesAuthenticode(testProgram('x', { signed: true })), true);
  assert.throws(() => carriesAuthenticode(Buffer.from('not a program')), SignatureError);
  assert.throws(() => carriesAuthenticode(Buffer.alloc(300)), SignatureError);
});
