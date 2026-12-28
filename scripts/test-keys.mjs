// Update keys for the tests, in the shapes `tauri signer generate` and `tauri signer sign` write, made on the spot with
// no real key.
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';

const b64 = (value) => Buffer.from(value).toString('base64');

export function testKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const keyId = randomBytes(8);
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const pub = b64(`untrusted comment: minisign public key: TEST\n${b64(Buffer.concat([Buffer.from('Ed'), keyId, raw]))}\n`);
  const signFile = (file, version) => {
    const comment = `timestamp:1795979024\tfile:setup.exe${version ? `\tversion:${version}` : ''}`;
    const signature = sign(null, createHash('blake2b512').update(file).digest(), privateKey);
    const global = sign(null, Buffer.concat([signature, Buffer.from(comment)]), privateKey);
    return b64(
      `untrusted comment: signature from tauri secret key\n${b64(Buffer.concat([Buffer.from('ED'), keyId, signature]))}\n` +
        `trusted comment: ${comment}\n${b64(global)}\n`,
    );
  };
  return { pub, signFile };
}

/** The smallest thing `carriesAuthenticode` reads as a Windows program, with or without a certificate table. */
export function testProgram(text, { signed = false } = {}) {
  const program = Buffer.alloc(512);
  program.write('MZ', 0, 'latin1');
  program.writeUInt32LE(128, 0x3c);
  program.write('PE\0\0', 128, 'latin1');
  program.writeUInt16LE(0x10b, 128 + 24);
  program.writeUInt32LE(signed ? 4096 : 0, 128 + 24 + 96 + 4 * 8 + 4);
  return Buffer.concat([program, Buffer.from(text)]);
}
