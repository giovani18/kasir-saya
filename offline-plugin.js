import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const serviceWorker = (version, files) => `const CACHE = 'kasir-${version}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

// Versi baru aktif setelah aplikasi ditutup, sehingga transaksi yang berjalan tidak terganggu.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((key) => key.startsWith('kasir-') && key !== CACHE).map((key) => caches.delete(key)))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = request.mode === 'navigate' ? '/' : request;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(key, { ignoreVary: true })).then((hit) => hit || fetch(request)));
});
`

/** Membuat sw.js berisi daftar semua file hasil build agar aplikasi bisa dibuka tanpa internet. */
export const offlinePlugin = () => ({
  name: 'kasir-offline',
  apply: 'build',
  writeBundle({ dir }) {
    const paths = readdirSync(dir, { recursive: true })
      .map((p) => p.replaceAll('\\', '/'))
      .filter((p) => p !== 'sw.js' && !p.endsWith('.woff') && statSync(join(dir, p)).isFile())
      .sort()
    const hash = createHash('sha256')
    for (const p of paths) hash.update(p).update(readFileSync(join(dir, p)))
    const files = paths.map((p) => (p === 'index.html' ? '/' : `/${p}`))
    writeFileSync(join(dir, 'sw.js'), serviceWorker(hash.digest('hex').slice(0, 12), files))
  },
})
