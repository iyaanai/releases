// Updates an installed IyaanAI the way a user's does, from one published version to another, on a clean Windows runner
// (ADR-075): the public installer, the real channel files, the button's own command, the installer it starts, and the
// data afterwards. It runs only on GitHub's own machines and only where IyaanAI has never been.
//
//   node scripts/check-update.mjs --from <x.y.z> --to <x.y.z> --channel beta|stable
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checksumListed } from './release-files.mjs';
import { assertReleaseVersion, assetUrl, installerName } from './versions.mjs';

// PowerShell 7 hands its module path down, and Windows PowerShell then can't load its own modules.
delete process.env.PSModulePath;
const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' }, channel: { type: 'string' } } });
const local = process.env.LOCALAPPDATA ?? '';
const installDir = join(local, 'IyaanAI');
const dataDir = join(local, 'com.iyaanai.desktop');
const exe = join(installDir, 'iyaanai.exe');
const CDP_PORT = 9333;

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
async function until(test, seconds) {
  for (let left = seconds; left > 0; left--) {
    const value = await test();
    if (value) return value;
    await new Promise((done) => setTimeout(done, 1_000));
  }
  return null;
}
const versionNow = () => (existsSync(exe) ? powershell(`(Get-Item '${exe}').VersionInfo.ProductVersion`) : null);
const running = () =>
  Number(powershell(`@(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${installDir}\\*' }).Count`));

/** The app's page over WebView2's debugging port, with nothing but Node. */
async function connect() {
  const target = await until(async () => {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      return pages.find((one) => one.type === 'page' && !one.url.includes('command-bar'));
    } catch {
      return null;
    }
  }, 90);
  if (!target) stop('The app opened no window');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(new Error('The debugging port refused the connection'));
  });
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  return {
    close: () => socket.close(),
    /** Calls one of the host's commands from the page, as the app's own buttons do. */
    async invoke(command, args = {}) {
      const expression = `(async () => {
        try { return { ok: true, value: await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, ${JSON.stringify(args)}) }; }
        catch (error) { return { ok: false, error: String(error) }; }
      })()`;
      const call = ++id;
      const answer = new Promise((done) => waiting.set(call, done));
      socket.send(JSON.stringify({ id: call, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
      return (await answer).result?.result?.value ?? { ok: false, error: 'The page gave no answer' };
    },
  };
}

// In an app that runs as administrator, as everything does here, WebView2 ignores WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
// and takes the port only from the machine's policy.
execFileSync('reg.exe', [
  'add',
  'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments',
  ...['/v', 'iyaanai.exe', '/t', 'REG_SZ', '/d', `--remote-debugging-port=${CDP_PORT}`, '/f'],
]);

async function open() {
  spawn(exe, [], { detached: true, stdio: 'ignore' }).unref();
  const page = await connect();
  const session = await until(async () => {
    const answer = await page.invoke('get_session');
    return answer.ok && answer.value?.port ? answer.value : null;
  }, 90);
  if (!session) stop('The app gave no session');
  const api = async (method, path, body) => {
    const response = await fetch(`http://127.0.0.1:${session.port}/api/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${session.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const health = await until(async () => {
    try {
      return (await api('GET', '/system/health')).body?.engine === 'ready';
    } catch {
      return false;
    }
  }, 90);
  if (!health) stop('The engine did not get ready');
  return { page, api };
}
async function quit() {
  spawnSync(exe, ['--quit'], { timeout: 30_000 });
  if (!(await until(() => running() === 0, 60))) stop('Quit left a process behind');
}

// The published installer of the older version, as a user downloads it.
const folder = join(process.env.RUNNER_TEMP ?? '.', 'check-update');
mkdirSync(folder, { recursive: true });
const download = async (name) => {
  const response = await fetch(assetUrl(`v${from}`, name));
  if (!response.ok) stop(`${assetUrl(`v${from}`, name)} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};
const installer = await download(installerName(from));
if (!checksumListed((await download('SHA256SUMS.txt')).toString('utf8'), installerName(from), installer)) {
  stop('The published installer does not match its SHA256SUMS.txt');
}
writeFileSync(join(folder, installerName(from)), installer);
const installed = spawnSync(join(folder, installerName(from)), ['/S', `/D=${installDir}`], { timeout: 300_000 });
if (installed.status !== 0 || versionNow() !== from) stop(`The installer of ${from} ended with ${installed.status}`);
pass(`${from} is installed from its public release`);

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
  const onStable = await first.page.invoke('update_check');
  if (!onStable.ok || onStable.value.error || onStable.value.available?.version === to) {
    stop(`The Stable channel should answer, and not offer ${to}`, onStable);
  }
  pass(`the Stable channel offers ${onStable.value.available?.version ?? 'nothing'}, not ${to}`);
}
await first.page.invoke('update_set_channel', { channel: values.channel });
const found = await first.page.invoke('update_check');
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
const after = (await second.page.invoke('update_check')).value;
if (after?.currentVersion !== to || after.available) stop(`${to} should be up to date`, after);
pass(`${to} has the memory saved on ${from}, a backup from before the update, and nothing newer to offer`);
second.page.close();
await quit();
process.exit(0);
