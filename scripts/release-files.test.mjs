// node --test "scripts/*.test.mjs" (ADR-075)
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { checkBuild, checkRelease, checksumListed, makeRelease, readRelease, ReleaseError, sha256 } from './release-files.mjs';
import { testKeys, testProgram } from './test-keys.mjs';

const folders = [];
afterEach(() => folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const VERSION = '1.1.0';
const NAME = 'IyaanAI_1.1.0_x64-setup.exe';

/** A build as deploy's workflow hands it over, with whatever a test changes. */
function build({ keys = testKeys(), changes = {}, notes = '# IyaanAI 1.1.0\n\nFaster replies.\n\n## Details\nMore.\n' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'iyaanai-build-'));
  folders.push(dir);
  const installer = testProgram('installer');
  writeFileSync(join(dir, NAME), installer);
  writeFileSync(join(dir, 'notes.md'), notes);
  writeFileSync(
    join(dir, 'build.json'),
    JSON.stringify({ version: VERSION, sha256: sha256(installer), pubkey: keys.pub, commits: {}, ...changes }),
  );
  const expected = { version: VERSION, sha256: sha256(installer), pubkey: keys.pub };
  return { dir, installer, keys, expected, out: join(dir, 'release') };
}

test('makes a release the app would accept, from a build signed for its version', () => {
  const { dir, installer, keys, expected, out } = build();
  writeFileSync(join(dir, `${NAME}.sig`), `${keys.signFile(installer, VERSION)}\n`);
  makeRelease(dir, out, { ...expected, date: new Date('2026-12-28T10:00:00Z') });
  assert.deepEqual(checkRelease(readRelease(out, VERSION), expected), { authenticode: false });
  const manifest = JSON.parse(readFileSync(join(out, 'latest.json'), 'utf8'));
  assert.equal(manifest.version, VERSION);
  assert.equal(manifest.notes, 'Faster replies.');
  assert.equal(
    manifest.platforms['windows-x86_64-nsis'].url,
    `https://github.com/iyaanai/releases/releases/download/v1.1.0/${NAME}`,
  );
  assert.ok(checksumListed(readFileSync(join(out, 'SHA256SUMS.txt'), 'utf8'), NAME, installer));
});

test('refuses a build that isn’t the one asked for', () => {
  const { dir, expected } = build();
  assert.throws(() => checkBuild(dir, { ...expected, version: '1.1.1' }), /version 1\.1\.0, not 1\.1\.1/);
  assert.throws(() => checkBuild(dir, { ...expected, sha256: 'f'.repeat(64) }), /not the one that was built/);
  writeFileSync(join(dir, NAME), testProgram('another'));
  assert.throws(() => checkBuild(dir, expected), /not the one that was built/);
});

test('refuses an app built without the update key, or with another one', () => {
  const none = build({ changes: { pubkey: null } });
  assert.throws(() => checkBuild(none.dir, none.expected), /no update key/);
  const other = build({ changes: { pubkey: testKeys().pub } });
  assert.throws(() => checkBuild(other.dir, other.expected), /another update key than update-key\.pub/);
});

test('refuses notes with nothing for the app to show', () => {
  const { dir, expected } = build({ notes: '# IyaanAI 1.1.0\n\n## Details\nMore.\n' });
  assert.throws(() => checkBuild(dir, expected), /nothing before their first ## heading/);
});

test('writes nothing without a signature, or with one for another version', () => {
  const { dir, installer, keys, expected, out } = build();
  assert.throws(() => makeRelease(dir, out, expected), /isn't signed/);
  writeFileSync(join(dir, `${NAME}.sig`), keys.signFile(installer, '1.0.0'));
  assert.throws(() => makeRelease(dir, out, expected), /signed for version 1\.0\.0/);
  assert.throws(() => readRelease(out, VERSION), ReleaseError);
});

test('refuses a manifest that names another version, address or signature', () => {
  const { dir, installer, keys, expected, out } = build();
  writeFileSync(join(dir, `${NAME}.sig`), keys.signFile(installer, VERSION));
  makeRelease(dir, out, expected);
  const good = readRelease(out, VERSION);
  const manifest = JSON.parse(good.get('latest.json'));
  const platform = manifest.platforms['windows-x86_64'];
  for (const wrong of [
    { ...manifest, version: '9.9.9' },
    { ...manifest, platforms: {} },
    { ...manifest, platforms: { ...manifest.platforms, 'windows-x86_64': { ...platform, url: 'https://example.com/a.exe' } } },
    { ...manifest, platforms: { ...manifest.platforms, 'windows-x86_64': { ...platform, signature: 'other' } } },
  ]) {
    const files = new Map(good).set('latest.json', Buffer.from(JSON.stringify(wrong)));
    assert.throws(() => checkRelease(files, expected), /does not describe version 1\.1\.0/);
  }
  assert.throws(() => checkRelease(new Map(good).set('SHA256SUMS.txt', Buffer.from('')), expected), /does not list/);
});
