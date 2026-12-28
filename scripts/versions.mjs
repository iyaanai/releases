// Versions and channels (ADR-037, ADR-075). A release is `x.y.z`, or `x.y.z-beta.N` before it. Every release goes to
// the beta channel first; only `x.y.z` can be promoted to stable.

export class VersionError extends Error {}

export const RELEASE_REPO = 'iyaanai/releases';
/** The release that holds the channel manifests; the app's updater reads them there (tauri.conf.json). */
export const CHANNELS_TAG = 'channels';
/** SemVer with an optional pre-release, such as 1.0.0 or 1.0.0-beta.2; no build metadata. */
export const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?$/;
const RELEASE_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-beta\.[1-9]\d*)?$/;

export const isPreRelease = (version) => version.includes('-');

/** A version the pipeline may release; anything else stops before a build. */
export function assertReleaseVersion(version) {
  if (typeof version !== 'string' || !RELEASE_PATTERN.test(version)) {
    throw new VersionError(`${version} is not a version to release: x.y.z, or x.y.z-beta.N`);
  }
  return version;
}

/** `v1.1.0` names version 1.1.0. */
export function versionOfTag(tag) {
  if (!tag?.startsWith('v')) throw new VersionError(`${tag} is not a version tag, such as v1.1.0 or v1.1.0-beta.1`);
  return assertReleaseVersion(tag.slice(1));
}

/** The stable channel never gets a pre-release; the app refuses one there too (update.rs, `offered`). */
export function assertChannel(channel, version) {
  if (channel !== 'stable' && channel !== 'beta') throw new VersionError(`Unknown channel: ${channel}`);
  if (channel === 'stable' && isPreRelease(version)) {
    throw new VersionError(`${version} is a pre-release and never goes to the stable channel`);
  }
}

/** SemVer precedence: below zero when `a` comes before `b`. */
export function compareVersions(a, b) {
  const parse = (version) => {
    if (!VERSION_PATTERN.test(version)) throw new VersionError(`Not a version: ${version}`);
    const dash = version.indexOf('-');
    const core = dash < 0 ? version : version.slice(0, dash);
    return { core: core.split('.').map(Number), pre: dash < 0 ? [] : version.slice(dash + 1).split('.') };
  };
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  // A version with a pre-release comes before the one without.
  if (x.pre.length === 0 || y.pre.length === 0) return y.pre.length - x.pre.length;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const [p, q] = [x.pre[i], y.pre[i]];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const [m, n] = [/^\d+$/.test(p), /^\d+$/.test(q)];
    if (m && n) return Number(p) - Number(q);
    if (m !== n) return m ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

export const installerName = (version) => `IyaanAI_${version}_x64-setup.exe`;

/** A release asset's public address. */
export const assetUrl = (tag, name, repo = RELEASE_REPO) =>
  `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(name)}`;
