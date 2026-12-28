// What channels.mjs asks of GitHub, through its own `gh` program and, for what anyone may read, plain HTTPS with no
// token: the app reads the same addresses the same way.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RELEASE_REPO } from './versions.mjs';

function inTemp(work) {
  const dir = mkdtempSync(join(tmpdir(), 'iyaanai-release-'));
  try {
    return work(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function github({ repo = RELEASE_REPO, log = (line) => process.stdout.write(`${line}\n`) } = {}) {
  // Arguments as an array, never a shell string.
  const gh = (...args) => execFileSync('gh', [...args, '--repo', repo], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return {
    log,
    wait: (ms) => new Promise((done) => setTimeout(done, ms)),
    async release(tag) {
      try {
        return JSON.parse(gh('release', 'view', tag, '--json', 'isDraft,isPrerelease'));
      } catch (error) {
        if (/release not found/i.test(String(error.stderr))) return null;
        throw error;
      }
    },
    async createDraft(tag, { title, dir, files }) {
      const assets = files.map((name) => join(dir, name));
      gh('release', 'create', tag, ...assets, '--draft', '--prerelease', '--title', title, '--notes-file', join(dir, 'notes.md'));
    },
    async deleteDraft(tag) {
      gh('release', 'delete', tag, '--yes');
    },
    async publish(tag) {
      gh('release', 'edit', tag, '--draft=false');
    },
    async markStable(tag) {
      gh('release', 'edit', tag, '--prerelease=false', '--latest');
    },
    /** A release's file as it is now, or null without it. */
    async download(tag, name) {
      return inTemp((dir) => {
        try {
          gh('release', 'download', tag, '--pattern', name, '--dir', dir);
        } catch (error) {
          if (/no assets match/i.test(String(error.stderr))) return null;
          throw error;
        }
        return readFileSync(join(dir, name));
      });
    },
    async replaceAsset(tag, name, bytes) {
      inTemp((dir) => {
        writeFileSync(join(dir, name), bytes);
        gh('release', 'upload', tag, join(dir, name), '--clobber');
      });
    },
    async fetchPublic(url) {
      const response = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    },
  };
}
