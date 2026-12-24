// Starts an installed Chromium browser with its own profile and port, and talks to it over the DevTools protocol.
// The process, its children and the profile are removed on every exit, including Ctrl+C and errors.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// "Could not check" is its own result (exit 2). It must never look like a pass.
export class CannotCheck extends Error {}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const within = (promise, ms, message) => {
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => fail(new CannotCheck(message)), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

function candidates() {
  const list = (dir) => {
    try {
      return readdirSync(dir).sort().reverse();
    } catch {
      return [];
    }
  };
  const home = homedir();
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    const apps = [
      'Google/Chrome/Application/chrome.exe',
      'Microsoft/Edge/Application/msedge.exe',
      'Chromium/Application/chrome.exe',
      'BraveSoftware/Brave-Browser/Application/brave.exe',
    ];
    const cache = join(process.env.LOCALAPPDATA ?? home, 'ms-playwright');
    return [
      ...apps.flatMap((app) => roots.map((root) => join(root, app))),
      ...list(cache)
        .filter((d) => /^chromium-\d/.test(d))
        .flatMap((d) => ['chrome-win64', 'chrome-win'].map((s) => join(cache, d, s, 'chrome.exe'))),
    ];
  }
  if (process.platform === 'darwin') {
    const apps = ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'];
    const cache = join(home, 'Library/Caches/ms-playwright');
    const inApp = (dir, app) => join(dir, `${app}.app/Contents/MacOS/${app}`);
    return [
      ...apps.flatMap((app) => [inApp('/Applications', app), inApp(join(home, 'Applications'), app)]),
      ...list(cache)
        .filter((d) => /^chromium-\d/.test(d))
        .flatMap((d) =>
          list(join(cache, d)).flatMap((s) => ['Google Chrome for Testing', 'Chromium'].map((app) => inApp(join(cache, d, s), app))),
        ),
    ];
  }
  const names = [
    'google-chrome',
    'google-chrome-stable',
    'microsoft-edge',
    'microsoft-edge-stable',
    'chromium',
    'chromium-browser',
    'brave-browser',
    'brave',
  ];
  const folders = [
    ...(process.env.PATH ?? '').split(delimiter).filter((d) => d.startsWith('/') && !d.startsWith('/mnt/')),
    '/usr/bin',
    '/usr/local/bin',
    '/snap/bin',
    '/opt/google/chrome',
  ];
  const cache = join(home, '.cache/ms-playwright');
  return [
    ...names.flatMap((name) => folders.map((dir) => join(dir, name))),
    ...list(cache)
      .filter((d) => /^chromium-\d/.test(d))
      .flatMap((d) => ['chrome-linux64', 'chrome-linux'].map((s) => join(cache, d, s, 'chrome'))),
  ];
}

export function findBrowser(given = process.env.CHROME_PATH) {
  if (given) {
    const file = given.endsWith('.app') ? join(given, 'Contents/MacOS', basename(given, '.app')) : given;
    if (!existsSync(file)) throw new CannotCheck(`No browser at ${file}.`);
    return file;
  }
  const found = candidates().find((file) => existsSync(file));
  if (!found) throw new CannotCheck('No Chrome, Edge, Chromium or Brave found. Install one, or pass --browser <path>.');
  return found;
}

const PROFILE = 'vibe-ui-profile-';
// A profile left by a script that was killed hard: its name holds that script's process id.
function removeStaleProfiles() {
  for (const name of readdirSync(tmpdir()).filter((n) => n.startsWith(PROFILE))) {
    const pid = Number(name.slice(PROFILE.length).split('-')[0]);
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === 'ESRCH')
        try {
          rmSync(join(tmpdir(), name), { recursive: true, force: true, maxRetries: 3 });
        } catch {
          /* still in use */
        }
    }
  }
}

export async function launch({ path, noSandbox = false } = {}) {
  const exe = findBrowser(path);
  removeStaleProfiles();
  const profile = mkdtempSync(join(tmpdir(), `${PROFILE}${process.pid}-`));
  const flags = [
    '--headless=new',
    '--remote-debugging-port=0',
    '--remote-debugging-pipe',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-sync',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-features=Translate,msEdgeFirstRunExperience',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--hide-scrollbars',
    '--mute-audio',
    '--force-color-profile=srgb',
    '--use-mock-keychain',
    '--password-store=basic',
    ...(noSandbox ? ['--no-sandbox'] : []),
    'about:blank',
  ];
  // The pipe (fds 3 and 4) is never used to talk. It closes when this script dies, and then the browser quits by itself.
  const child = spawn(exe, flags, {
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
    windowsHide: true,
    detached: process.platform !== 'win32',
  });

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (child.pid && child.exitCode === null) {
      if (process.platform === 'win32')
        spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
      else
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
    }
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 30, retryDelay: 100 });
    } catch {
      /* the next run removes it */
    }
  };
  const stop = () => process.exit(130);
  process.once('exit', cleanup);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, stop);

  try {
    let said = '';
    const endpoint = await within(
      new Promise((done, fail) => {
        child.once('error', (error) => fail(new CannotCheck(`Could not start ${exe}: ${error.message}`)));
        child.once('exit', () =>
          fail(
            new CannotCheck(
              /sandbox/i.test(said)
                ? 'The browser cannot use its sandbox here (root user or container). Add --no-sandbox only for pages you trust.'
                : `The browser closed at once (${exe}). ${said.trim().split('\n').at(-1) ?? ''}`,
            ),
          ),
        );
        child.stderr.on('data', (chunk) => {
          said = (said + chunk).slice(-4000);
          const found = said.match(/DevTools listening on (ws:\S+)/);
          if (found) done(found[1]);
        });
      }),
      20_000,
      `The browser did not start within 20 seconds (${exe}).`,
    );
    for (const pipe of child.stdio.slice(3)) pipe.on('error', () => {});

    const socket = new WebSocket(endpoint);
    await within(
      new Promise((done, fail) => {
        socket.onopen = done;
        socket.onerror = () => fail(new CannotCheck('Could not connect to the browser.'));
      }),
      10_000,
      'Could not connect to the browser.',
    );
    const waiting = new Map();
    const pages = new Map();
    let last = 0;
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const call = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) call?.fail(new Error(`${call.method}: ${message.error.message}`));
        else call?.done(message.result);
      } else pages.get(message.sessionId)?.emit(message.method, message.params);
    };
    socket.onclose = () => {
      for (const call of waiting.values()) call.fail(new CannotCheck('The browser closed during the check.'));
      waiting.clear();
    };
    const send = (method, params = {}, sessionId = undefined) =>
      within(
        new Promise((done, fail) => {
          last += 1;
          waiting.set(last, { done, fail, method });
          socket.send(JSON.stringify({ id: last, method, params, sessionId }));
        }),
        45_000,
        `The page did not answer (${method}).`,
      );

    const { userAgent, product } = await send('Browser.getVersion');
    return {
      product,
      async newPage(script) {
        const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
        const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
        const page = new Page((method, params) => send(method, params, sessionId), userAgent.replace('Headless', ''));
        pages.set(sessionId, page);
        await page.prepare(script);
        page.close = () => send('Target.closeTarget', { targetId }).catch(() => {});
        return page;
      },
      async close() {
        const exited = new Promise((done) => child.once('exit', done));
        await send('Browser.close').catch(() => {});
        await Promise.race([exited, new Promise((done) => setTimeout(done, 3000).unref())]);
        socket.close();
        cleanup();
        process.off('exit', cleanup);
        for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(signal, stop);
      },
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}

const WORLD = 'vibe-ui';
const FRAME = 'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))';

class Page {
  #listeners = new Map();
  #world = null;
  #open = new Map();
  #lastTraffic = 0;
  requestsFailed = [];
  consoleErrors = [];

  constructor(send, userAgent) {
    this.send = send;
    this.userAgent = userAgent;
  }

  on(method, listener) {
    this.#listeners.set(method, [...(this.#listeners.get(method) ?? []), listener]);
  }
  emit(method, params) {
    for (const listener of this.#listeners.get(method) ?? []) listener(params);
  }
  #next(method, ms) {
    return new Promise((done) => {
      const timer = setTimeout(() => done(false), ms).unref();
      this.on(method, () => {
        clearTimeout(timer);
        done(true);
      });
    });
  }

  async prepare(script) {
    this.on('Runtime.executionContextCreated', ({ context }) => {
      if (context.name === WORLD && context.auxData?.frameId === this.frame) this.#world = context.id;
    });
    const traffic = (id, open) => {
      this.#lastTraffic = Date.now();
      if (open) this.#open.set(id, open);
      else this.#open.delete(id);
    };
    this.on('Network.requestWillBeSent', ({ requestId, request, type }) => {
      if (type !== 'EventSource' && !request.url.startsWith('data:')) traffic(requestId, request.url);
    });
    this.on('Network.loadingFinished', ({ requestId }) => traffic(requestId));
    this.on('Network.loadingFailed', ({ requestId, errorText, canceled }) => {
      if (!canceled && errorText !== 'net::ERR_ABORTED' && this.#open.has(requestId))
        this.requestsFailed.push({ url: this.#open.get(requestId), why: errorText.replace('net::', '') });
      traffic(requestId);
    });
    this.on('Network.responseReceived', ({ response, type, frameId }) => {
      if (type === 'Document' && frameId === this.frame) this.response = { status: response.status, url: response.url };
      else if (response.status >= 400 && !response.url.endsWith('/favicon.ico'))
        this.requestsFailed.push({ url: response.url, why: `status ${response.status}` });
    });
    this.on('Runtime.exceptionThrown', ({ exceptionDetails: d }) =>
      this.consoleErrors.push((d.exception?.description ?? d.text).split('\n')[0]),
    );
    this.on('Runtime.consoleAPICalled', ({ type, args }) => {
      if (type === 'error' || type === 'assert')
        this.consoleErrors.push(
          args
            .map((a) => a.value ?? a.description ?? '')
            .join(' ')
            .split('\n')[0],
        );
    });
    this.on('Page.javascriptDialogOpening', () => this.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}));
    this.frame = (await this.send('Page.getFrameTree')).frameTree.frame.id;
    await Promise.all(['Page', 'Runtime', 'Network', 'DOM'].map((domain) => this.send(`${domain}.enable`)));
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: script, worldName: WORLD });
    await this.send('Network.setBypassServiceWorker', { bypass: true });
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await this.media();
  }

  // Headers go only to the page's own origin, never to other hosts. `delays` slows each kind of file by a fixed time.
  async intercept({ headers = [], origin, delays = {} }) {
    this.delays = delays;
    if (this.intercepting || (!headers.length && !Object.keys(delays).length)) return;
    this.intercepting = true;
    this.on('Fetch.requestPaused', ({ requestId, request, resourceType }) => {
      const params = { requestId };
      if (headers.length && new URL(request.url).origin === origin) {
        const names = new Set(headers.map((h) => h.name.toLowerCase()));
        params.headers = [
          ...Object.entries(request.headers)
            .filter(([name]) => !names.has(name.toLowerCase()))
            .map(([name, value]) => ({ name, value })),
          ...headers,
        ];
      }
      setTimeout(() => this.send('Fetch.continueRequest', params).catch(() => {}), this.delays[resourceType] ?? 0);
    });
    await this.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  }

  async viewport(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    if (this.mobile === mobile) return;
    this.mobile = mobile;
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    const phone = this.userAgent.replace(/\([^)]*\)/, '(Linux; Android 10; K)').replace(/Chrome\/(\S+) Safari/, 'Chrome/$1 Mobile Safari');
    await this.send('Emulation.setUserAgentOverride', { userAgent: mobile ? phone : this.userAgent });
  }

  // An empty call goes back to light, full motion and normal colors, whatever this computer itself is set to.
  async media(features = {}) {
    const all = { 'prefers-color-scheme': 'light', 'prefers-reduced-motion': 'no-preference', 'forced-colors': 'none', ...features };
    await this.send('Emulation.setEmulatedMedia', { features: Object.entries(all).map(([name, value]) => ({ name, value })) });
    await this.frames();
  }

  // A phone zooms out when something is too wide. At scale 1, places in the page and in a picture match again.
  unzoom() {
    return this.mobile ? this.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }) : null;
  }

  // Zooms out until the whole width is on the screen, so that nothing at the side is left out of the picture.
  showWholeWidth(phone, page) {
    return this.mobile ? this.send('Emulation.setPageScaleFactor', { pageScaleFactor: Math.min(1, phone / page) }) : null;
  }

  async goto(url, timeout = 30_000) {
    Object.assign(this, { requestsFailed: [], consoleErrors: [], response: null });
    this.#open.clear();
    const loaded = this.#next('Page.loadEventFired', timeout);
    const { errorText } = await within(this.send('Page.navigate', { url }), timeout, `No answer within ${timeout / 1000} seconds.`);
    if (errorText) throw new CannotCheck(`The page did not load: ${errorText.replace('net::', '')}.`);
    const complete = await loaded;
    const quiet = await this.quiet();
    return { complete, quiet, status: this.response?.status ?? 0, url: this.response?.url ?? url };
  }

  // Waits until no request has run for `still` ms, at most `cap` ms.
  async quiet(still = 400, cap = 2500) {
    const end = Date.now() + cap;
    this.#lastTraffic = Date.now();
    while (Date.now() < end && (this.#open.size || Date.now() - this.#lastTraffic < still)) await sleep(50);
    return this.#open.size === 0;
  }

  async #evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      ...(this.#world && { contextId: this.#world }),
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  // Calls a function of the script given to newPage, inside the page.
  call(name, ...args) {
    return this.#evaluate(`__vibe.${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`);
  }
  // Two frames: styles and layout are settled after this.
  frames() {
    return this.#evaluate(FRAME);
  }

  async callOnNode(backendNodeId, name) {
    const { object } = await this.send('DOM.resolveNode', { backendNodeId, executionContextId: this.#world });
    const { result } = await this.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: `function () { return __vibe.${name}(this) }`,
      returnByValue: true,
    });
    return result.value;
  }

  // clip is in page pixels; without it the picture is the viewport.
  async shot(clip) {
    const { data } = await this.send('Page.captureScreenshot', {
      format: 'png',
      optimizeForSpeed: true,
      ...(clip && {
        captureBeyondViewport: Boolean(clip.beyond),
        clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 },
      }),
    });
    return Buffer.from(data, 'base64');
  }

  async press(key, windowsVirtualKeyCode) {
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
  }
}

// "localhost:3000", "example.com/a", "page.html" and full URLs all work.
export function toUrl(target) {
  if (/^(https?|file):\/\//i.test(target)) return target;
  if (existsSync(target)) return pathToFileURL(resolve(target)).href;
  if (/\.html?$/i.test(target) && !/^[\w-]+(\.[\w-]+)+\//.test(target)) throw new CannotCheck(`No such file: ${target}`);
  return `${/^(localhost|127\.|\[::1\])/.test(target) ? 'http' : 'https'}://${target}`;
}

/** False when the server sent the browser to another page, such as a login page. */
export function samePage(a, b) {
  const place = (url) => new URL(url).host + new URL(url).pathname.replace(/\/$/, '');
  return place(a) === place(b);
}

// Queries, hashes and logins in a URL can hold secrets, so they are never printed.
export function showUrl(url) {
  try {
    const u = new URL(url);
    return `${u.protocol === 'file:' ? decodeURIComponent(u.pathname).replace(/^\/([A-Z]:)/i, '$1') : u.origin + u.pathname}${u.search ? '?…' : ''}`;
  } catch {
    return String(url).slice(0, 120);
  }
}

// Signed-in pages: headers as "Name: value" or "Name: env:VARIABLE", storage as Playwright's storageState file. Values are never printed.
export async function signIn(page, { url, header = [], storage }) {
  const headers = header.map((line) => {
    const at = line.indexOf(':');
    if (at < 1) throw new CannotCheck('--header needs the form "Name: value".');
    const given = line.slice(at + 1).trim();
    const value = given.startsWith('env:') ? process.env[given.slice(4)] : given;
    if (!value)
      throw new CannotCheck(`--header: ${given ? `the environment variable ${given.slice(4)} is not set` : 'the value is empty'}.`);
    return { name: line.slice(0, at).trim(), value };
  });
  await page.intercept({ headers, origin: new URL(url).origin });
  if (!storage) return;
  let state;
  try {
    state = JSON.parse(readFileSync(storage, 'utf8'));
  } catch {
    throw new CannotCheck(`Could not read the --storage file ${storage} as JSON.`);
  }
  const cookies = (state.cookies ?? []).map(({ name, value, domain, path, expires, httpOnly, secure, sameSite }) => ({
    name,
    value,
    domain,
    path,
    httpOnly,
    secure,
    sameSite,
    ...(expires > 0 && { expires }),
  }));
  if (cookies.length)
    await page.send('Network.setCookies', { cookies }).catch(() => {
      throw new CannotCheck('The browser refused a cookie from the --storage file.');
    });
  for (const { origin, localStorage = [] } of state.origins ?? []) {
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (location.origin === ${JSON.stringify(origin)}) for (const { name, value } of ${JSON.stringify(localStorage)}) localStorage.setItem(name, value)`,
    });
  }
}

export const isLocal = (url) => /^https:\/\/(localhost|127\.0\.0\.1|\[::1\]|[\w.-]+\.(localhost|test))(:|\/|$)/.test(url);
