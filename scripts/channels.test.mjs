// node --test "scripts/*.test.mjs" (ADR-075): the publishing steps against a GitHub kept in memory.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { promoteToStable, publishToBeta } from './channels.mjs';
import { makeRelease, sha256 } from './release-files.mjs';
import { testKeys, testProgram } from './test-keys.mjs';
import { installerName } from './versions.mjs';

const folders = [];
afterEach(() => folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const BASE = 'https://github.com/iyaanai/releases/releases/download/';
const empty = Buffer.from(JSON.stringify({ version: '0.0.0', notes: '', platforms: {} }));

/**
 * GitHub, as the scripts use it. `fail` names a step that breaks once, as a lost connection would. For `staleFor`
 * seconds after a file is replaced, everyone else still gets the old copy.
 */
function fakeGithub({ channels = true, fail, staleFor = 0 } = {}) {
  const releases = new Map();
  let clock = 0;
  const old = new Map();
  if (channels) {
    releases.set('channels', { isDraft: false, assets: new Map([['stable.json', empty], ['beta.json', empty]]) });
  }
  const steps = [];
  const did = (step) => {
    if (step === fail) {
      fail = undefined;
      throw new Error(`${step} failed`);
    }
    steps.push(step);
  };
  return {
    releases,
    steps,
    channel: (name) => JSON.parse(releases.get('channels').assets.get(`${name}.json`)).version,
    log: () => undefined,
    wait: async (ms) => {
      clock += ms / 1000;
    },
    release: async (tag) => releases.get(tag) ?? null,
    createDraft: async (tag, { dir, files }) => {
      releases.set(tag, { isDraft: true, isPrerelease: true, assets: new Map(files.map((name) => [name, readFileSync(join(dir, name))])) });
      did(`draft ${tag}`);
    },
    deleteDraft: async (tag) => {
      did(`delete draft ${tag}`);
      assert.equal(releases.get(tag).isDraft, true);
      releases.delete(tag);
    },
    publish: async (tag) => {
      did(`publish ${tag}`);
      releases.get(tag).isDraft = false;
    },
    markStable: async (tag) => {
      did(`stable ${tag}`);
      releases.get(tag).isPrerelease = false;
    },
    download: async (tag, name) => releases.get(tag).assets.get(name),
    replaceAsset: async (tag, name, bytes) => {
      did(`upload ${name}`);
      old.set(`${tag}/${name}`, { bytes: releases.get(tag).assets.get(name), until: clock + staleFor });
      releases.get(tag).assets.set(name, bytes);
    },
    fetchPublic: async (url) => {
      assert.ok(url.startsWith(BASE), url);
      const [tag, name] = url.slice(BASE.length).split('/');
      const release = releases.get(tag);
      const copy = old.get(`${tag}/${name}`);
      if (copy && clock < copy.until) return copy.bytes;
      // A draft is invisible to everyone else.
      return release && !release.isDraft ? (release.assets.get(name) ?? null) : null;
    },
  };
}

const keys = testKeys();
function release(version, { signed = false, text = version } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'iyaanai-channel-'));
  folders.push(dir);
  const installer = testProgram(text, { signed });
  const name = installerName(version);
  writeFileSync(join(dir, name), installer);
  writeFileSync(join(dir, `${name}.sig`), keys.signFile(installer, version));
  writeFileSync(join(dir, 'notes.md'), `# IyaanAI ${version}\n\nNotes.\n`);
  writeFileSync(join(dir, 'build.json'), JSON.stringify({ version, sha256: sha256(installer), pubkey: keys.pub }));
  const out = join(dir, 'release');
  makeRelease(dir, out, { version, sha256: sha256(installer), pubkey: keys.pub });
  return { dir: out, version, pubkey: keys.pub };
}

test('publishes the release before the beta channel names it, and leaves stable alone', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0-beta.1'));
  assert.deepEqual(github.steps, ['draft v1.1.0-beta.1', 'publish v1.1.0-beta.1', 'upload beta.json']);
  assert.equal(github.channel('beta'), '1.1.0-beta.1');
  assert.equal(github.channel('stable'), '0.0.0');
});

test('a stable version reaches beta first, as a pre-release, and everyone only when promoted', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0', { signed: true }));
  assert.equal(github.channel('beta'), '1.1.0');
  assert.equal(github.channel('stable'), '0.0.0');
  assert.equal(github.releases.get('v1.1.0').isPrerelease, true);
  await promoteToStable(github, { version: '1.1.0', pubkey: keys.pub });
  assert.equal(github.channel('stable'), '1.1.0');
  assert.equal(github.releases.get('v1.1.0').isPrerelease, false);
});

test('never promotes a pre-release, an unpublished version, or one beta hasn’t had', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0-beta.1', { signed: true }));
  const promote = (version) => promoteToStable(github, { version, pubkey: keys.pub, allowUnsigned: true });
  await assert.rejects(promote('1.1.0-beta.1'), /never goes to the stable channel/);
  await assert.rejects(promote('1.1.0'), /not published/);
  github.releases.set('v1.1.0', { isDraft: false, assets: new Map() });
  await assert.rejects(promote('1.1.0'), /has not been on the beta channel, which names 1\.1\.0-beta\.1/);
  assert.equal(github.channel('stable'), '0.0.0');
});

test('promotes an installer without Authenticode only with an explicit yes', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0'));
  await assert.rejects(promoteToStable(github, { version: '1.1.0', pubkey: keys.pub }), /no Authenticode signature/);
  assert.equal(github.channel('stable'), '0.0.0');
  await promoteToStable(github, { version: '1.1.0', pubkey: keys.pub, allowUnsigned: true });
  assert.equal(github.channel('stable'), '1.1.0');
});

test('never moves a channel back: a fix for an older version leaves beta alone and can still reach stable', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0'));
  await promoteToStable(github, { version: '1.1.0', pubkey: keys.pub, allowUnsigned: true });
  await publishToBeta(github, release('1.2.0-beta.1'));
  await publishToBeta(github, release('1.1.1'));
  assert.equal(github.channel('beta'), '1.2.0-beta.1');
  await promoteToStable(github, { version: '1.1.1', pubkey: keys.pub, allowUnsigned: true });
  assert.equal(github.channel('stable'), '1.1.1');
  await assert.rejects(promoteToStable(github, { version: '1.1.0', pubkey: keys.pub, allowUnsigned: true }), /newer version than 1\.1\.0/);
  assert.equal(github.channel('stable'), '1.1.1');
});

test('a run that breaks at any step moves no channel to a missing file, and can run again', async () => {
  const wanted = release('1.1.0');
  for (const fail of ['draft v1.1.0', 'publish v1.1.0', 'upload beta.json']) {
    const github = fakeGithub({ fail });
    await assert.rejects(publishToBeta(github, wanted), new RegExp(`${fail} failed`));
    assert.equal(github.channel('beta'), '0.0.0', fail);
    await publishToBeta(github, wanted);
    assert.equal(github.channel('beta'), '1.1.0', fail);
  }
});

test('never replaces a published version', async () => {
  const github = fakeGithub();
  await publishToBeta(github, release('1.1.0'));
  await assert.rejects(publishToBeta(github, release('1.1.0', { text: 'another build' })), /already published with another installer/);
  // The same installer signed again, as a run started again does: what is public stays as it is.
  const steps = github.steps.length;
  const before = [...github.releases.get('v1.1.0').assets.values()];
  await publishToBeta(github, release('1.1.0'));
  assert.deepEqual(github.steps.slice(steps), []);
  assert.deepEqual([...github.releases.get('v1.1.0').assets.values()], before);
});

test('stops when GitHub holds or shows something else than was checked', async () => {
  const draft = fakeGithub();
  draft.download = async () => Buffer.from('changed');
  await assert.rejects(publishToBeta(draft, release('1.1.0')), /draft's .* differs/);
  assert.equal(draft.releases.get('v1.1.0').isDraft, true);

  const shown = fakeGithub();
  const real = shown.fetchPublic;
  shown.fetchPublic = async (url) => (url.endsWith('setup.exe') ? Buffer.from('changed') : real(url));
  await assert.rejects(publishToBeta(shown, release('1.1.0')), /not what was published/);
  assert.equal(shown.channel('beta'), '0.0.0');
});

test('waits while GitHub still serves the old copy of a channel, and gives up in the end', async () => {
  const slow = fakeGithub({ staleFor: 90 });
  await publishToBeta(slow, release('1.1.0-beta.1'));
  assert.equal(slow.channel('beta'), '1.1.0-beta.1');
  await assert.rejects(publishToBeta(fakeGithub({ staleFor: 3_600 }), release('1.1.0')), /beta\.json is still not what was published/);
});

test('an old public copy never moves a channel back', async () => {
  const github = fakeGithub({ staleFor: 90 });
  // As a run that stopped right after its upload leaves it: the channel names 1.2.0, and the public copy doesn't yet.
  await github.replaceAsset('channels', 'beta.json', Buffer.from(JSON.stringify({ version: '1.2.0' })));
  await publishToBeta(github, release('1.1.0'));
  assert.equal(github.channel('beta'), '1.2.0');
});

test('says so when the repository isn’t set up', async () => {
  await assert.rejects(publishToBeta(fakeGithub({ channels: false }), release('1.1.0')), /no channels release yet/);
});
