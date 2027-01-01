// Updates an installed IyaanAI the way a user's does, from one published version to another, on a clean Windows runner
// (ADR-075): the public installer, the real channel files, the button's own command, the installer it starts, and the
// data afterwards. It runs only on GitHub's own machines and only where IyaanAI has never been.
//
//   node scripts/check-update.mjs --from <x.y.z> --to <x.y.z> --channel beta|stable
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { downloadInstaller, openDebugPort, until, useApp } from './installed-app.mjs';
import { assertReleaseVersion } from './versions.mjs';

// PowerShell 7 hands its module path down, and Windows PowerShell then can't load its own modules.
delete process.env.PSModulePath;
const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' }, channel: { type: 'string' } } });
const local = process.env.LOCALAPPDATA ?? '';
const installDir = join(local, 'IyaanAI');
const dataDir = join(local, 'com.iyaanai.desktop');
const exe = join(installDir, 'iyaanai.exe');

function stop(message, detail) {
  process.stderr.write(`FAIL  ${message}\n${detail === undefined ? '' : `${JSON.stringify(detail, null, 2)}\n`}`);
  for (const log of ['data/logs/host.log', 'data/logs/backend.log']) {
    const path = join(dataDir, log);
    if (existsSync(path)) process.stderr.write(`--- ${log}\n${readFileSync(path, 'utf8').slice(-3000)}\n`);
  }
  process.exit(1);
}
const pass = (message) => process.stdout.write(`PASS  ${message}\n`);

if (process.env.GITHUB_ACTIONS !== 'true' || process.platform !== 'win32') stop('This runs on a GitHub Windows runner only');
if (existsSync(installDir) || existsSync(dataDir)) stop('IyaanAI or its data is already on this machine');
const [from, to] = [assertReleaseVersion(values.from ?? ''), assertReleaseVersion(values.to ?? '')];
if (!['beta', 'stable'].includes(values.channel)) stop('Usage: --from <x.y.z> --to <x.y.z> --channel beta|stable');

const powershell = (script) =>
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8' }).trim();
const versionNow = () => (existsSync(exe) ? powershell(`(Get-Item '${exe}').VersionInfo.ProductVersion`) : null);
const running = () =>
  Number(powershell(`@(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${installDir}\\*' }).Count`));

openDebugPort();

async function open() {
  spawn(exe, [], { detached: true, stdio: 'ignore' }).unref();
  const app = await useApp(stop);
  if (!app.engineReady) stop('The engine did not get ready');
  return app;
}
async function quit() {
  spawnSync(exe, ['--quit'], { timeout: 30_000 });
  if (!(await until(() => running() === 0, 60))) stop('Quit left a process behind');
}

// The published installer of the older version, as a user downloads it.
const installer = await downloadInstaller(from, join(process.env.RUNNER_TEMP ?? '.', 'check-update'), stop);
const installed = spawnSync(installer, ['/S', `/D=${installDir}`], { timeout: 300_000 });
if (installed.status !== 0 || versionNow() !== from) stop(`The installer of ${from} ended with ${installed.status}`);
pass(`${from} is installed from its public release`);

/**
 * A check of our own, once the app's own one is over (it looks by itself soon after its first start). Versions up to
 * 1.0.0-beta.2 never answer a check that is asked for during another one.
 */
async function checkForUpdate(page) {
  await until(async () => (await page.invoke('update_status')).value?.checking === false, 60);
  return page.invoke('update_check');
}

const first = await open();
const saved = await first.api('POST', '/memory/profile', { category: 'notes', key: 'Update check', value: `Saved on ${from}` });
if (![200, 201].includes(saved.status)) stop('A memory could not be saved', saved);

const status = (await first.page.invoke('update_status')).value;
if (!status?.enabled) stop('Updates are off in this build', status);
const expected = from.includes('-') ? 'beta' : 'stable';
if (status.channel !== expected) stop(`A fresh ${from} reads ${status.channel}, not ${expected}`, status);
pass(`a fresh ${from} reads the ${expected} channel`);

if (values.channel === 'beta') {
  await first.page.invoke('update_set_channel', { channel: 'stable' });
  const onStable = await checkForUpdate(first.page);
  if (!onStable.ok || onStable.value.error || onStable.value.available?.version === to) {
    stop(`The Stable channel should answer, and not offer ${to}`, onStable);
  }
  pass(`the Stable channel offers ${onStable.value.available?.version ?? 'nothing'}, not ${to}`);
}
await first.page.invoke('update_set_channel', { channel: values.channel });
const found = await checkForUpdate(first.page);
if (!found.ok || found.value.available?.version !== to) stop(`The ${values.channel} channel should offer ${to}`, found);
pass(`the ${values.channel} channel offers ${to}, with its notes: ${JSON.stringify(found.value.available.notes?.slice(0, 80))}`);

const failure = first.page.invoke('update_install').then((answer) => (answer.ok ? null : answer));
const result = await Promise.race([
  until(() => versionNow() === to, 240).then((done) => ({ done })),
  failure.then((refused) => (refused ? { refused } : new Promise(() => undefined))),
]);
if (!result.done) stop(`The update to ${to} did not install`, result);
pass(`the update installed ${to}`);
if (!(await until(() => running() > 0, 90))) stop('IyaanAI did not start again after the update');
pass('IyaanAI started again by itself');
first.page.close();
await quit();

const second = await open();
const memories = (await second.api('GET', '/memory/profile')).body ?? [];
if (!memories.some((one) => one.key === 'Update check')) stop(`What was saved on ${from} is gone`, memories);
const backups = readdirSync(join(dataDir, 'data/backups')).filter((name) => name.startsWith(`pre-update-${from}-to-${to}-`));
if (backups.length !== 1) stop('There is no backup from before the update', backups);
const after = (await checkForUpdate(second.page)).value;
if (after?.currentVersion !== to || after.available) stop(`${to} should be up to date`, after);
pass(`${to} has the memory saved on ${from}, a backup from before the update, and nothing newer to offer`);
second.page.close();
await quit();
process.exit(0);
