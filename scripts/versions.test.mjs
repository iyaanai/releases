// node --test "scripts/*.test.mjs"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertChannel, assertReleaseVersion, compareVersions, VersionError, versionOfTag } from './versions.mjs';

test('releases only x.y.z and x.y.z-beta.N', () => {
  for (const version of ['1.1.0', '1.1.0-beta.1', '10.0.12-beta.20']) assert.equal(assertReleaseVersion(version), version);
  for (const version of ['1.1', 'v1.1.0', '1.1.0-rc.1', '1.1.0-beta', '1.1.0-beta.0', '01.1.0', '1.1.0+5', '1.1.0\n', '', undefined]) {
    assert.throws(() => assertReleaseVersion(version), VersionError, String(version));
  }
});

test('reads a version from its tag, and from nothing else', () => {
  assert.equal(versionOfTag('v1.1.0'), '1.1.0');
  assert.equal(versionOfTag('v1.1.0-beta.2'), '1.1.0-beta.2');
  for (const tag of ['1.1.0', 'channels', 'voice-1.0.1', 'v1.1.0;rm', undefined]) {
    assert.throws(() => versionOfTag(tag), VersionError, String(tag));
  }
});

test('never lets a pre-release into the stable channel', () => {
  assert.throws(() => assertChannel('stable', '1.1.0-beta.1'), /never goes to the stable channel/);
  assert.doesNotThrow(() => assertChannel('stable', '1.1.0'));
  assert.doesNotThrow(() => assertChannel('beta', '1.1.0-beta.1'));
  assert.doesNotThrow(() => assertChannel('beta', '1.1.0'));
  assert.throws(() => assertChannel('nightly', '1.1.0'), VersionError);
});

test('orders versions as SemVer does', () => {
  const ordered = ['0.0.0', '1.0.0-beta.1', '1.0.0-beta.2', '1.0.0-beta.10', '1.0.0', '1.0.1-beta.1', '1.0.1', '1.2.0', '1.10.0'];
  for (let i = 0; i < ordered.length; i++) {
    for (let j = 0; j < ordered.length; j++) {
      assert.equal(Math.sign(compareVersions(ordered[i], ordered[j])), Math.sign(i - j), `${ordered[i]} and ${ordered[j]}`);
    }
  }
});
