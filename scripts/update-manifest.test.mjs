// node --test "scripts/*.test.mjs" (task 6.5)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { appNotes, channelFile, ManifestError, updateManifest } from './update-manifest.mjs';
import { VersionError } from './versions.mjs';

const signature = 'dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZQ==';

test('writes both target keys with the signature and an https address', () => {
  const manifest = updateManifest({
    version: '0.1.1',
    notes: 'Faster replies.',
    url: 'https://github.com/iyaanai/releases/releases/download/v0.1.1/IyaanAI_0.1.1_x64-setup.exe',
    signature: `${signature}\n`,
    date: new Date('2026-11-30T10:00:00.123Z'),
  });
  assert.equal(manifest.version, '0.1.1');
  assert.equal(manifest.pub_date, '2026-11-30T10:00:00Z');
  assert.deepEqual(manifest.platforms['windows-x86_64-nsis'], manifest.platforms['windows-x86_64']);
  assert.equal(manifest.platforms['windows-x86_64'].signature, signature);
});

test('refuses a plain http address, a missing signature and a made-up version', () => {
  const ok = { version: '0.1.1', url: 'https://example.com/a.exe', signature };
  assert.throws(() => updateManifest({ ...ok, url: 'http://example.com/a.exe' }), ManifestError);
  assert.throws(() => updateManifest({ ...ok, signature: '' }), ManifestError);
  assert.throws(() => updateManifest({ ...ok, signature: '<script>' }), ManifestError);
  assert.throws(() => updateManifest({ ...ok, version: 'latest' }), ManifestError);
  assert.doesNotThrow(() => updateManifest({ ...ok, version: '0.2.0-beta.1' }));
});

test('names only the two channels, and stable only for a version that is no pre-release', () => {
  assert.equal(channelFile('stable', '1.1.0'), 'stable.json');
  assert.equal(channelFile('beta', '1.1.0'), 'beta.json');
  assert.equal(channelFile('beta', '1.1.0-beta.1'), 'beta.json');
  assert.throws(() => channelFile('stable', '1.1.0-beta.1'), VersionError);
  assert.throws(() => channelFile('nightly', '1.1.0'), VersionError);
});

test('gives the app the notes’ first part as plain text', () => {
  const notes = '# IyaanAI 1.1.0\r\n\r\n**Faster** replies. See the [guide](docs/en/user-guide.md).\r\n\r\n- One `thing`\r\n\r\n## Details\r\nMore.\r\n';
  assert.equal(appNotes(notes), 'Faster replies. See the guide.\n\n- One thing');
  assert.equal(appNotes('# Title\n\n## Details\nMore.'), '');
});

test('the channels start with a manifest that offers nothing', () => {
  for (const channel of ['stable', 'beta']) {
    const first = JSON.parse(readFileSync(new URL(`../channels/${channel}.json`, import.meta.url), 'utf8'));
    assert.deepEqual(first, { version: '0.0.0', notes: '', platforms: {} });
  }
});
