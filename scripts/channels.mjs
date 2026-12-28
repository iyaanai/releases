// Publishes a checked release and moves the channels (ADR-075). The order never points the app at a missing or wrong
// file: the version's own release as a draft, the draft read back, then public, read again as anyone would, and only
// then the channel. Each step can run again after a failure without harm. `github` does the talking (github.mjs), so
// the tests run the same steps against a GitHub kept in memory.
import { checkRelease, readRelease, ReleaseError, releaseFiles } from './release-files.mjs';
import {
  assertChannel,
  assertReleaseVersion,
  assetUrl,
  CHANNELS_TAG,
  compareVersions,
  installerName,
  VersionError,
} from './versions.mjs';

const same = (a, b) => a !== null && Buffer.compare(a, b) === 0;

const PUBLIC_WAIT_S = 300;

/** Public files can take a moment to appear, and GitHub goes on serving the old copy of a replaced one for a minute. */
async function publicFile(github, url, expected) {
  for (let waited = 0; ; waited += 5) {
    const bytes = await github.fetchPublic(url);
    if (same(bytes, expected)) return;
    if (waited >= PUBLIC_WAIT_S) throw new ReleaseError(`${url} is still not what was published, after ${waited} s`);
    await github.wait(5_000);
  }
}

/**
 * The version a channel names now; 0.0.0 before its first one. Read through GitHub's API: the public copy can be a
 * minute old, and trusting it could move a channel back.
 */
async function channelNow(github, channel) {
  const bytes = await github.download(CHANNELS_TAG, `${channel}.json`);
  return { bytes, version: bytes ? JSON.parse(bytes.toString('utf8')).version : '0.0.0' };
}

/** Points a channel at a version, and never back: true when the channel names it afterwards. */
async function moveChannel(github, channel, version, manifest) {
  assertChannel(channel, version);
  if (!(await github.release(CHANNELS_TAG))) {
    throw new ReleaseError(`There is no ${CHANNELS_TAG} release yet: set the repository up first (README.md)`);
  }
  const now = await channelNow(github, channel);
  if (compareVersions(version, now.version) < 0) {
    github.log(`The ${channel} channel stays at ${now.version}, which is newer than ${version}`);
    return false;
  }
  if (!same(now.bytes, manifest)) await github.replaceAsset(CHANNELS_TAG, `${channel}.json`, manifest);
  await publicFile(github, assetUrl(CHANNELS_TAG, `${channel}.json`), manifest);
  github.log(`The ${channel} channel: ${now.version} -> ${version}`);
  return true;
}

/** A public release's files, as anyone gets them, checked as the app would. */
async function publishedRelease(github, version, pubkey) {
  const files = new Map();
  for (const name of releaseFiles(version)) {
    const bytes = await github.fetchPublic(assetUrl(`v${version}`, name));
    if (!bytes) throw new ReleaseError(`v${version} has no ${name}`);
    files.set(name, bytes);
  }
  return { files, ...checkRelease(files, { version, pubkey }) };
}

/** Publishes a release folder and offers it on the beta channel. A published version is never replaced. */
export async function publishToBeta(github, { dir, version, pubkey }) {
  assertReleaseVersion(version);
  const tag = `v${version}`;
  let files = readRelease(dir, version);
  checkRelease(files, { version, pubkey });

  let existing = await github.release(tag);
  if (existing?.isDraft) {
    // Left by a run that stopped half way. Nobody could see it.
    await github.deleteDraft(tag);
    existing = null;
  }
  if (existing) {
    const published = await publishedRelease(github, version, pubkey);
    if (!same(published.files.get(installerName(version)), files.get(installerName(version)))) {
      throw new ReleaseError(`${tag} is already published with another installer. Release a new version instead`);
    }
    // A run signed again has the same installer and a signature of another minute. What is public stays, and the
    // channel names that.
    files = published.files;
    github.log(`${tag} is already published with this installer`);
  } else {
    await github.createDraft(tag, { title: `IyaanAI ${version}`, dir, files: [...files.keys()] });
    for (const [name, bytes] of files) {
      if (!same(await github.download(tag, name), bytes)) throw new ReleaseError(`The draft's ${name} differs from the checked one`);
    }
    await github.publish(tag);
    github.log(`${tag} is public, as a pre-release until it is promoted`);
  }
  for (const [name, bytes] of files) await publicFile(github, assetUrl(tag, name), bytes);
  await moveChannel(github, 'beta', version, files.get('latest.json'));
}

/**
 * Offers a version that went through beta on the stable channel. An installer without Authenticode needs the owner's
 * explicit yes each time: Windows warns about it, and Smart App Control blocks it.
 */
export async function promoteToStable(github, { version, pubkey, allowUnsigned = false }) {
  assertReleaseVersion(version);
  assertChannel('stable', version);
  const tag = `v${version}`;
  const release = await github.release(tag);
  if (!release || release.isDraft) throw new ReleaseError(`${tag} is not published`);
  const beta = await channelNow(github, 'beta');
  if (compareVersions(beta.version, version) < 0) {
    throw new ReleaseError(`${version} has not been on the beta channel, which names ${beta.version}`);
  }
  const { files, authenticode } = await publishedRelease(github, version, pubkey);
  if (!authenticode && !allowUnsigned) {
    throw new ReleaseError(`${version} has no Authenticode signature. Promote it only with the owner's yes to that`);
  }
  if (!(await moveChannel(github, 'stable', version, files.get('latest.json')))) {
    throw new VersionError(`The stable channel already names a newer version than ${version}`);
  }
  await github.markStable(tag);
}
