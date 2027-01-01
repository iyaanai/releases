// An installed IyaanAI on a GitHub Windows runner, used the way its own window uses it: its page over WebView2's
// debugging port, and the backend through the session the page gets. With nothing but Node.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checksumListed } from './release-files.mjs';
import { assetUrl, installerName } from './versions.mjs';

const CDP_PORT = 9333;

export async function until(test, seconds) {
  for (let left = seconds; left > 0; left--) {
    const value = await test();
    if (value) return value;
    await new Promise((done) => setTimeout(done, 1_000));
  }
  return null;
}

/** A published version's installer, downloaded from its public address as a user does, and its path. */
export async function downloadInstaller(version, folder, stop) {
  const download = async (name) => {
    const response = await fetch(assetUrl(`v${version}`, name));
    if (!response.ok) stop(`${assetUrl(`v${version}`, name)} answered ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  };
  const installer = await download(installerName(version));
  if (!checksumListed((await download('SHA256SUMS.txt')).toString('utf8'), installerName(version), installer)) {
    stop('The published installer does not match its SHA256SUMS.txt');
  }
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, installerName(version)), installer);
  return join(folder, installerName(version));
}

/**
 * In an app that runs as administrator, as everything does on a runner, WebView2 ignores
 * WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS and takes the port only from the machine's policy.
 */
export function openDebugPort() {
  execFileSync('reg.exe', [
    'add',
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments',
    ...['/v', 'iyaanai.exe', '/t', 'REG_SZ', '/d', `--remote-debugging-port=${CDP_PORT}`, '/f'],
  ]);
}

/** The app's page, or null when it opened no window in 90 seconds. */
async function connect() {
  const target = await until(async () => {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      return pages.find((one) => one.type === 'page' && !one.url.includes('command-bar'));
    } catch {
      return null;
    }
  }, 90);
  if (!target) return null;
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

/**
 * The page and the backend's API of the app that was just started, and whether its engine got ready in 90 seconds;
 * `stop` ends the run with a reason.
 */
export async function useApp(stop) {
  const page = await connect();
  if (!page) stop('The app opened no window');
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
  const engineReady = await until(async () => {
    try {
      return (await api('GET', '/system/health')).body?.engine === 'ready';
    } catch {
      return false;
    }
  }, 90);
  return { page, api, engineReady: engineReady === true };
}
