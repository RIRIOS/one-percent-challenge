const PREFIX='one-percent-'+encodeURIComponent(new URL(self.registration.scope).pathname)+'-';
const CACHE=PREFIX+'v0.9.0-1';
const ASSETS=['./','./index.html','./styles.css','./japan.jpg','./dawn.webp','./noon.webp','./dusk.webp','./night.webp','./lookout.webp','./fuji.webp','./cabin.webp','./app.js','./journey.js','./modules/dates.js','./modules/growth.js','./modules/records.js','./modules/backup.js','./modules/db.js','./modules/ui.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
// No skipWaiting: a new version activates after existing tabs close, preserving input.
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith((async()=>{const cache=await caches.open(CACHE);const hit=await cache.match(e.request);if(hit)return hit;try{return await fetch(e.request);}catch(err){if(e.request.mode==='navigate')return cache.match('./index.html');throw err;}})());});
