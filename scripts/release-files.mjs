// The files of one release (ADR-075): what deploy's release workflow hands over (`build.json`, `notes.md` and the
// installer), what is published, and the checks both must pass. Nothing here signs, and nothing reads a private key.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appNotes, updateManifest } from './update-manifest.mjs';
import { carriesAuthenticode, parsePublicKey, verifyUpdateSignature } from './update-signature.mjs';
import { assertReleaseVersion, assetUrl, installerName } from './versions.mjs';

export class ReleaseError extends Error {}

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The installer's line in SHA256SUMS.txt, as `sha256sum` writes it. */
export const checksumLine = (name, bytes) => `${sha256(bytes)}  ${name}`;
export const checksumListed = (sums, name, bytes) =>
  sums.split(/\r?\n/).some((line) => line.trim() === checksumLine(name, bytes));

/** What a version's release holds. `latest.json` is its channel manifest, kept so a channel can go back to it. */
export const releaseFiles = (version) => [
  installerName(version),
  `${installerName(version)}.sig`,
  'SHA256SUMS.txt',
  'latest.json',
];

const sameKey = (a, b) => {
  const [x, y] = [parsePublicKey(a), parsePublicKey(b)];
  return x.keyId.equals(y.keyId) && x.key.equals(y.key);
};

/**
 * The build that was asked for: this version, this installer, and an app that trusts the key it is about to be
 * signed with. An app built with another key could never take an update again.
 */
export function checkBuild(dir, { version, sha256: expected, pubkey }) {
  assertReleaseVersion(version);
  const read = (name) => {
    if (!existsSync(join(dir, name))) throw new ReleaseError(`The build has no ${name}`);
    return readFileSync(join(dir, name));
  };
  const build = JSON.parse(read('build.json').toString('utf8'));
  if (build.version !== version) throw new ReleaseError(`The build is version ${build.version}, not ${version}`);
  const name = installerName(version);
  const installer = read(name);
  const actual = sha256(installer);
  if (actual !== build.sha256 || actual !== expected) {
    throw new ReleaseError(`The installer is not the one that was built: its SHA-256 is ${actual}`);
  }
  if (!build.pubkey) throw new ReleaseError('This build has no update key, so it would never take an update');
  if (!sameKey(build.pubkey, pubkey)) {
    throw new ReleaseError('The app was built with another update key than update-key.pub');
  }
  const notes = read('notes.md').toString('utf8');
  if (!appNotes(notes)) throw new ReleaseError('The release notes have nothing before their first ## heading to show in the app');
  return { build, installer, name, notes };
}

/** Writes the release folder from a checked and signed build, then checks what it wrote. */
export function makeRelease(from, to, { version, sha256: expected, pubkey, date = new Date() }) {
  const { installer, name, notes } = checkBuild(from, { version, sha256: expected, pubkey });
  if (!existsSync(join(from, `${name}.sig`))) throw new ReleaseError(`The installer isn't signed: no ${name}.sig`);
  const signature = readFileSync(join(from, `${name}.sig`), 'utf8');
  verifyUpdateSignature(installer, signature, pubkey, version);
  if (existsSync(to) && readdirSync(to).length > 0) throw new ReleaseError(`${to} is not empty`);
  mkdirSync(to, { recursive: true });
  copyFileSync(join(from, name), join(to, name));
  copyFileSync(join(from, `${name}.sig`), join(to, `${name}.sig`));
  writeFileSync(join(to, 'SHA256SUMS.txt'), `${checksumLine(name, installer)}\n`);
  const manifest = updateManifest({
    version,
    notes: appNotes(notes),
    url: assetUrl(`v${version}`, name),
    signature,
    date,
  });
  writeFileSync(join(to, 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(to, 'notes.md'), notes);
  checkRelease(readRelease(to, version), { version, pubkey });
}

/** A release folder's files, by name. */
export const readRelease = (dir, version) =>
  new Map(
    releaseFiles(version).map((name) => {
      if (!existsSync(join(dir, name))) throw new ReleaseError(`The release has no ${name}`);
      return [name, readFileSync(join(dir, name))];
    }),
  );

/**
 * A release the app would accept: the checksum, the update signature with its version, and a manifest that names this
 * version, this signature and this release's own address. Returns whether the installer carries Authenticode.
 */
export function checkRelease(files, { version, pubkey }) {
  const name = installerName(version);
  const installer = files.get(name);
  if (!checksumListed(files.get('SHA256SUMS.txt').toString('utf8'), name, installer)) {
    throw new ReleaseError('SHA256SUMS.txt does not list this installer');
  }
  const signature = files.get(`${name}.sig`).toString('utf8').trim();
  verifyUpdateSignature(installer, signature, pubkey, version);
  const manifest = JSON.parse(files.get('latest.json').toString('utf8'));
  const targets = Object.values(manifest.platforms ?? {});
  const wrong =
    manifest.version !== version ||
    targets.length === 0 ||
    targets.some((one) => one.signature !== signature || one.url !== assetUrl(`v${version}`, name));
  if (wrong) throw new ReleaseError(`latest.json does not describe version ${version}`);
  return { authenticode: carriesAuthenticode(installer) };
}
