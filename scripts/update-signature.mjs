// Checks update signatures as the app's updater does (ADR-036), in Node with no dependency. Tauri's keys and
// signatures are minisign's, base64-encoded once more.
import { createHash, createPublicKey, verify } from 'node:crypto';

export class SignatureError extends Error {}

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/** A Tauri update key or signature is minisign text, base64-encoded once more. Either form is accepted. */
function minisignText(value) {
  const text = value.trim();
  if (text.startsWith('untrusted comment:')) return text;
  return Buffer.from(text, 'base64').toString('utf8').trim();
}

/** A minisign public key: algorithm "Ed", an 8-byte key id and the 32-byte Ed25519 key. */
export function parsePublicKey(value) {
  const lines = minisignText(value).split(/\r?\n/);
  const raw = Buffer.from(lines[1] ?? '', 'base64');
  if (!lines[0]?.startsWith('untrusted comment:') || raw.length !== 42 || raw.subarray(0, 2).toString() !== 'Ed') {
    throw new SignatureError('This is not a minisign public key (from `tauri signer generate`)');
  }
  return { keyId: raw.subarray(2, 10), key: raw.subarray(10) };
}

/** A minisign signature: algorithm, key id, the signature, then a trusted comment and its own signature. */
export function parseSignature(value) {
  const lines = minisignText(value).split(/\r?\n/);
  const raw = Buffer.from(lines[1] ?? '', 'base64');
  const algorithm = raw.subarray(0, 2).toString();
  if (raw.length !== 74 || (algorithm !== 'Ed' && algorithm !== 'ED') || !lines[2]?.startsWith('trusted comment: ')) {
    throw new SignatureError('The update signature is not a minisign signature');
  }
  return {
    prehashed: algorithm === 'ED',
    keyId: raw.subarray(2, 10),
    signature: raw.subarray(10),
    trustedComment: lines[2].slice('trusted comment: '.length),
    globalSignature: Buffer.from(lines[3] ?? '', 'base64'),
  };
}

/** The version a signature was made for, from its trusted comment; null when it names none. */
export function signedVersion(signatureText) {
  const field = parseSignature(signatureText)
    .trustedComment.split('\t')
    .find((part) => part.startsWith('version:'));
  return field ? field.slice('version:'.length) : null;
}

/**
 * Checks a file's update signature as the app's updater does: the same key id, the file's signature (over its
 * BLAKE2b-512 hash when prehashed), the signature over the trusted comment, and the version it was made for, which
 * the app requires too (`requireSignedVersion`).
 */
export function verifyUpdateSignature(file, signatureText, publicKeyText, version) {
  const publicKey = parsePublicKey(publicKeyText);
  const sig = parseSignature(signatureText);
  if (!sig.keyId.equals(publicKey.keyId)) {
    throw new SignatureError('The installer was signed with another update key than the one the app ships');
  }
  const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, publicKey.key]), format: 'der', type: 'spki' });
  const message = sig.prehashed ? createHash('blake2b512').update(file).digest() : file;
  if (!verify(null, message, key, sig.signature)) {
    throw new SignatureError('The update signature does not match the installer');
  }
  const comment = Buffer.concat([sig.signature, Buffer.from(sig.trustedComment, 'utf8')]);
  if (!verify(null, comment, key, sig.globalSignature)) {
    throw new SignatureError("The update signature's trusted comment was changed");
  }
  const signedFor = signedVersion(signatureText);
  if (signedFor !== version) {
    throw new SignatureError(`The installer was signed for version ${signedFor ?? '(none)'}, not ${version}`);
  }
  return true;
}

/**
 * Whether a program carries an Authenticode signature at all (its certificate table isn't empty). Whether Windows
 * trusts it is for `signtool verify` (deploy/signing/sign.mjs), which needs Windows.
 */
export function carriesAuthenticode(program) {
  const pe = program.length > 64 && program.toString('latin1', 0, 2) === 'MZ' ? program.readUInt32LE(0x3c) : -1;
  if (pe < 0 || pe + 24 + 152 > program.length || program.toString('latin1', pe, pe + 4) !== 'PE\0\0') {
    throw new SignatureError('This is not a Windows program');
  }
  // PE32 and PE32+ put their data directories at different places; the certificate table is the fifth.
  const optional = pe + 24;
  const directories = optional + (program.readUInt16LE(optional) === 0x20b ? 112 : 96);
  return program.readUInt32LE(directories + 4 * 8 + 4) > 0;
}
