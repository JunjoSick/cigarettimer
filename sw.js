const CACHE_NAME = 'cigarettimer-v11';
const ASSETS = [
    './', './index.html', './style.css', './script.js', './tail.js', './manifest.json',
    './rooftop.png', './rooftop-mobile.png', './rooftop-square.png',
    './rooftop-day.webp', './rooftop-day-mobile.webp', './rooftop-day-square.webp', './icon.svg',
    './icon-192.png', './icon-512.png',
    './fonts/pixelify.ttf', './fonts/dm-sans.ttf',
    './tray.svg', './balcony-tray.svg', './notification.mp3', './pause.mp3',
];

self.addEventListener('install', event => {
    // Revalidate on upgrade so a fresh HTTP cache entry can't pin the previous artwork.
    const requests = ASSETS.map(url => new Request(url, { cache: 'no-cache' }));
    event.waitUntil(caches.open(CACHE_NAME)
        .then(cache => cache.addAll(requests))
        .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key === 'focus-timer-v1' ||
            (key.startsWith('cigarettimer-') && key !== CACHE_NAME))
        .map(key => caches.delete(key))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
        const hit = await cache.match(request, { ignoreSearch: true });
        return hit || fetch(request);
    }));
});
