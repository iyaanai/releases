// Writes an update channel's manifest (task 6.5, ADR-036): `stable.json` or `beta.json`, which the app's updater
// reads from the `channels` release on GitHub Releases (D4). It names the version, its notes, the installer's
// download address and the installer's update signature. Each version's own release keeps the same text as
// `latest.json`, so a channel can be pointed at a version again. The manifest itself isn't signed; the signature
// covers the installer and its version, which the app checks before it runs anything.
import { assertChannel, VERSION_PATTERN } from './versions.mjs';

export class ManifestError extends Error {}

/** The manifest for one installer. Both target keys are written; the updater tries `-nsis` first. */
export function updateManifest({ version, notes = '', url, signature, date = new Date() }) {
  if (!VERSION_PATTERN.test(version)) throw new ManifestError(`Not a version: ${version}`);
  if (!/^https:\/\//.test(url)) throw new ManifestError('The download address must use https');
  if (!signature || !/^[A-Za-z0-9+/=\s]+$/.test(signature)) throw new ManifestError('The signature is missing or not base64');
  const platform = { signature: signature.trim(), url };
  return {
    version,
    notes,
    pub_date: date.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    platforms: { 'windows-x86_64-nsis': platform, 'windows-x86_64': platform },
  };
}

/** The manifest's file name for a channel this version may go to. */
export function channelFile(channel, version) {
  assertChannel(channel, version);
  return `${channel}.json`;
}

/**
 * What the app shows of the release notes: the part before the first `##` heading, without the title and without
 * Markdown's marks, because Settings shows plain text. The whole file is on the release page.
 */
export function appNotes(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const end = lines.findIndex((line) => line.startsWith('## '));
  return (end < 0 ? lines : lines.slice(0, end))
    .filter((line) => !line.startsWith('# '))
    .join('\n')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|`/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
