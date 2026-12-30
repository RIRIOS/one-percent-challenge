const PREFIX='one-percent-'+encodeURIComponent(new URL(self.registration.scope).pathname)+'-';
const CACHE=PREFIX+'v0.15.7-1';
const ASSETS=['./','./index.html','./styles.css','./japan.jpg','./dawn.webp','./noon.webp','./dusk.webp','./night.webp','./lookout.webp','./fuji.webp','./cabin.webp','./ropeway-morning.jpg','./ropeway-day.jpg','./ropeway-sunset.jpg','./ropeway-night.jpg','./airport-morning.jpg','./airport-day.jpg','./airport-sunset.jpg','./airport-night.jpg','./app.js','./journey.js','./modules/dates.js','./modules/growth.js','./modules/records.js','./modules/backup.js','./modules/db.js','./modules/ui.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 // Switch only after the entire offline bundle is ready. Never reload an open form.
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 e.respondWith((async()=>{
  // A retiring worker must not recreate its deleted cache during a read.
  const hit=await caches.match(e.request,{cacheName:CACHE});
  if(hit)return hit;
  try{return await fetch(e.request);}
  catch(err){
   if(e.request.mode==='navigate')return caches.match('./index.html',{cacheName:CACHE});
   throw err;
  }
 })());
});
