/*
 * Runs beside the game in the browser and keeps a copy of it on the device, so it
 * starts at once and without a connection. tools/offline.ts puts the list of files
 * in front, as BUILD, and writes the result to dist/sw.js.
 *
 * One version is always complete: the game comes from the copy, never half from the
 * copy and half from the network. A new version is stored beside the old one and
 * waits until the page says that no game is running (src/offline.ts).
 */
/* global BUILD */

// Other games may live on the same address, and share its storage.
const OURS = `eleven-floors ${new URL(self.registration.scope).pathname} `;
const COPY = OURS + BUILD.version;

const inScope = (path) => new URL(path, self.registration.scope).href;
const known = new Set(BUILD.files.map(([path]) => inScope(path)));

self.addEventListener('install', (event) => {
  event.waitUntil(store());
});

self.addEventListener('activate', (event) => {
  // From the first visit on, so that a page left open hears about new versions too.
  event.waitUntil(clearOldCopies().then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'take over') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const name = url.href === inScope('index.html') ? inScope('./') : url.href;
  // Everything else goes to the network, as if this file did not exist.
  if (known.has(name)) event.respondWith(answer(event.request, name));
});

/** All files or none. The checksums turn down a mix of two versions, for example while a new one is being put online. */
async function store() {
  const copy = await caches.open(COPY);
  await copy.addAll(BUILD.files.map(([path, integrity]) => (
    new Request(inScope(path), { integrity, cache: 'reload' })
  )));
}

async function clearOldCopies() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(OURS) && name !== COPY).map((name) => caches.delete(name)));
}

async function answer(request, name) {
  const copy = await caches.open(COPY);
  // The browser may have thrown the copy away to make room.
  return (await copy.match(name)) ?? fetch(request);
}
