// The steps the workflows here run (ADR-075). None of them signs or sees the private key.
//
//   node scripts/cli.mjs request --version <x.y.z> --run-id <number> --sha256 <hash>
//   node scripts/cli.mjs check-run --run <run.json> --version <x.y.z>
//   node scripts/cli.mjs check-build --build <folder> --version <x.y.z> --sha256 <hash>
//   node scripts/cli.mjs make --build <folder> --out <folder> --version <x.y.z> --sha256 <hash>
//   node scripts/cli.mjs publish --release <folder> --version <x.y.z>
//   node scripts/cli.mjs promote --version <x.y.z> [--allow-unsigned]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { promoteToStable, publishToBeta } from './channels.mjs';
import { github } from './github.mjs';
import { checkBuild, makeRelease, ReleaseError } from './release-files.mjs';
import { ManifestError } from './update-manifest.mjs';
import { SignatureError } from './update-signature.mjs';
import { assertReleaseVersion, VersionError } from './versions.mjs';

export const SOURCE_REPO = 'iyaanai/deploy';
const SOURCE_WORKFLOW = '.github/workflows/release-windows.yml';

/** What a run was asked to sign, for the owner to read before approving it. Refuses anything that isn't shaped right. */
export function describeRequest({ version, runId, sha256 }) {
  assertReleaseVersion(version);
  if (!/^\d{1,20}$/.test(runId)) throw new ReleaseError('That is not the number of a run');
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ReleaseError('That is not a SHA-256');
  return [
    `Version ${version}, for the Beta channel`,
    `Installer SHA-256 ${sha256}`,
    `Built by https://github.com/${SOURCE_REPO}/actions/runs/${runId}`,
    `Before you approve: you pushed the tag v${version} yourself, that run is for it, and every job in it passed`,
  ];
}

/** The build must come from deploy's release workflow, started by pushing this version's own tag. */
export function checkRun(run, version) {
  assertReleaseVersion(version);
  const wrong = [
    [run.repository?.full_name === SOURCE_REPO, `it ran in ${run.repository?.full_name}`],
    [run.path?.split('@')[0] === SOURCE_WORKFLOW, `it is another workflow, ${run.path}`],
    [run.event === 'push' && run.head_branch === `v${version}`, `it ran for ${run.event} ${run.head_branch}, not the tag v${version}`],
    // The run hands over in its last job, so it may still be closing.
    [run.conclusion === 'success' || (run.conclusion === null && run.status === 'in_progress'), `it ended as ${run.conclusion}`],
  ].find(([ok]) => !ok);
  if (wrong) throw new ReleaseError(`This run can't be released: ${wrong[1]}`);
}

const need = (values, ...names) =>
  names.map((name) => {
    if (!values[name]) throw new ReleaseError(`Missing --${name}`);
    return values[name];
  });

function publicKey() {
  const path = join(dirname(fileURLToPath(import.meta.url)), '../update-key.pub');
  if (!existsSync(path)) throw new ReleaseError('There is no update-key.pub in this repository yet (README.md)');
  return readFileSync(path, 'utf8');
}

async function main(argv) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      run: { type: 'string' },
      'run-id': { type: 'string' },
      build: { type: 'string' },
      out: { type: 'string' },
      release: { type: 'string' },
      version: { type: 'string' },
      sha256: { type: 'string' },
      'allow-unsigned': { type: 'boolean', default: false },
    },
  });
  const say = (line) => {
    process.stdout.write(`${line}\n`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${line}\n`);
  };
  const [version] = need(values, 'version');
  switch (positionals[0]) {
    case 'request': {
      const [runId, sha256] = need(values, 'run-id', 'sha256');
      return describeRequest({ version, runId, sha256 }).forEach(say);
    }
    case 'check-run': {
      const run = JSON.parse(readFileSync(need(values, 'run')[0], 'utf8'));
      checkRun(run, version);
      return say(`The run is ${SOURCE_REPO}'s release workflow for v${version}, at ${run.head_sha}, started by ${run.actor?.login}`);
    }
    case 'check-build': {
      const [build, sha256] = need(values, 'build', 'sha256');
      const checked = checkBuild(build, { version, sha256, pubkey: publicKey() });
      return say(`The build is ${version} (${sha256}), from ${JSON.stringify(checked.build.commits)}`);
    }
    case 'make': {
      const [build, out, sha256] = need(values, 'build', 'out', 'sha256');
      makeRelease(build, out, { version, sha256, pubkey: publicKey() });
      return say(`${version} is signed, and its signature checks out against update-key.pub`);
    }
    case 'publish':
      return publishToBeta(github({ log: say }), { dir: need(values, 'release')[0], version, pubkey: publicKey() });
    case 'promote':
      return promoteToStable(github({ log: say }), { version, pubkey: publicKey(), allowUnsigned: values['allow-unsigned'] });
    default:
      throw new ReleaseError('Say what to do: request, check-run, check-build, make, publish or promote');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    const known = [ReleaseError, ManifestError, SignatureError, VersionError].some((kind) => error instanceof kind);
    process.stderr.write(`${known ? error.message : (error.stderr ?? error.stack ?? String(error))}\n`);
    process.exit(1);
  });
}
