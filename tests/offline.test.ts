import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { filesToKeep, writeWorker } from '../tools/offline.ts';

const HOME = 'https://example.test/basketball/';

let folder = '';

function put(path: string, text: string): void {
  mkdirSync(join(folder, path, '..'), { recursive: true });
  writeFileSync(join(folder, path), text);
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'offline-'));
  put('index.html', '<script src="./assets/index-1.js">');
  put('assets/index-1.js', 'play()');
  put('assets/font.woff2', 'letters');
  put('manifest.webmanifest', '{}');
  put('icon-512.png', 'picture');
  put('licenses/font.txt', 'free');
});

afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** Just enough of a browser for the worker, with the storage of its address. */
class Browser {
  readonly storage = new Map<string, Map<string, string>>();
  online = true;
  tookOver = 0;
  claimed = 0;
  private listeners = new Map<string, (event: unknown) => void>();

  run(worker: string): void {
    const listeners = this.listeners = new Map();
    const open = (name: string) => {
      const files = this.storage.get(name) ?? new Map<string, string>();
      this.storage.set(name, files);
      return {
        addAll: async (requests: { url: string }[]) => {
          if (!this.online) throw new TypeError('no connection');
          for (const { url } of requests) files.set(url, `${name}: ${url.slice(HOME.length)}`);
        },
        match: async (url: string) => files.get(url),
      };
    };
    const scope = {
      registration: { scope: HOME },
      clients: { claim: async () => void this.claimed++ },
      skipWaiting: () => void this.tookOver++,
      addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
    };
    const caches = {
      open: async (name: string) => open(name),
      keys: async () => [...this.storage.keys()],
      delete: async (name: string) => this.storage.delete(name),
    };
    class Request {
      readonly url: string;
      readonly options: { integrity: string; cache: string };
      constructor(url: string, options: { integrity: string; cache: string }) {
        this.url = url;
        this.options = options;
      }
    }
    const fetch = async (request: { url: string }) => `network: ${request.url}`;
    new Function('self', 'caches', 'fetch', 'Request', worker)(scope, caches, fetch, Request);
  }

  async send(type: string, event: object = {}): Promise<unknown> {
    let result: unknown;
    const keep = (value: unknown) => { result = value; };
    this.listeners.get(type)!({ ...event, waitUntil: keep, respondWith: keep });
    return result;
  }

  get(url: string, method = 'GET'): Promise<unknown> {
    return this.send('fetch', { request: { url, method } });
  }
}

describe('the copy of the game on the device', () => {
  it('holds everything the game needs, and nothing else', () => {
    expect(filesToKeep(folder).map(([path]) => path)).toEqual([
      'assets/font.woff2', 'assets/index-1.js', './', 'manifest.webmanifest',
    ]);
  });

  it('gives a new version for any change, and the same one for the same game', () => {
    const first = writeWorker(folder);
    writeFileSync(join(folder, 'sw.js'), first);
    expect(writeWorker(folder)).toBe(first);
    put('assets/font.woff2', 'other letters');
    expect(writeWorker(folder)).not.toBe(first);
  });

  it('answers for the game, by any of its addresses, without a connection', async () => {
    const browser = new Browser();
    browser.run(writeWorker(folder));
    await browser.send('install');
    browser.online = false;
    const page = await browser.get(HOME);
    expect(page).toMatch(/^eleven-floors \/basketball\/ \w+: $/);
    expect(await browser.get(`${HOME}index.html?from=mail#top`)).toBe(page);
    expect(await browser.get(`${HOME}assets/index-1.js`)).toContain('assets/index-1.js');
  });

  it('leaves everything else to the network', async () => {
    const browser = new Browser();
    browser.run(writeWorker(folder));
    await browser.send('install');
    expect(await browser.get(`${HOME}licenses/font.txt`)).toBeUndefined();
    expect(await browser.get('https://example.test/other-game/')).toBeUndefined();
    expect(await browser.get(HOME, 'POST')).toBeUndefined();
  });

  it('asks the network when the browser threw the copy away', async () => {
    const browser = new Browser();
    browser.run(writeWorker(folder));
    await browser.send('install');
    browser.storage.clear();
    expect(await browser.get(HOME)).toBe(`network: ${HOME}`);
  });

  it('keeps the old version until the page lets the new one take over', async () => {
    const browser = new Browser();
    browser.storage.set('another game', new Map());
    browser.run(writeWorker(folder));
    await browser.send('install');
    await browser.send('activate');
    expect(browser.claimed).toBe(1);

    put('assets/font.woff2', 'other letters');
    browser.run(writeWorker(folder));
    await browser.send('install');
    expect(browser.tookOver).toBe(0);
    expect(browser.storage.size).toBe(3);

    await browser.send('message', { data: 'take over' });
    expect(browser.tookOver).toBe(1);
    await browser.send('activate');
    expect([...browser.storage.keys()]).toEqual(['another game', expect.stringMatching(/^eleven-floors /)]);
  });
});

describe('the installed game', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

  it('has icons of the size they claim', () => {
    for (const { src, sizes } of manifest.icons) {
      const png = readFileSync(join('public', src));
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
    }
  });

  it('opens from whatever folder it is served from', () => {
    expect([manifest.start_url, manifest.scope]).toEqual(['./', './']);
    // An id counts from the root of the address, and would be shared with every other game there.
    expect(manifest.id).toBeUndefined();
  });
});
