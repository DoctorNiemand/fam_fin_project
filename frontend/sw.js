// Network first, so updates show immediately; the cache is only a fallback
// for when the server cannot be reached. API responses are never cached.
const CACHE = 'family-finance-static-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => event.waitUntil(
    caches.keys()
        .then(keys => Promise.all(
            keys
                .filter(key => key.startsWith('family-finance-static-') && key !== CACHE)
                .map(key => caches.delete(key))
        ))
        .then(() => self.clients.claim())
));

self.addEventListener('fetch', event => {
    const { request } = event;
    const url = new URL(request.url);
    const isStatic = /\.(html|css|js|svg|png|webmanifest)$/.test(url.pathname);

    if (request.method !== 'GET' || url.origin !== self.location.origin || !isStatic) {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);

        try {
            const response = await fetch(request);
            if (response.ok) {
                await cache.put(request, response.clone());
            }
            return response;
        } catch (error) {
            const cached = await cache.match(request, { ignoreSearch: true });
            if (cached) {
                return cached;
            }
            throw error;
        }
    })());
});
