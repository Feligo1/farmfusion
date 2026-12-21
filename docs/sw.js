const CACHE='farmfusion-research-v2';
const ASSETS=['./','operations.html','farm-shell.js?v=1','farm-shell.css?v=1','index.html','crop.html','irrigation.html','livestock.html','soil.html','storage.html','traceability.html','workspace.css?v=3','workspace.js?v=5','virtual-sensors.js?v=3','traceability.css?v=1','trace-engine.js?v=1','traceability.js?v=1'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('farmfusion-research-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.includes('/api/'))return;
 event.respondWith(fetch(event.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return r}).catch(async()=>{const hit=await caches.match(event.request,{ignoreSearch:event.request.mode==='navigate'});return hit||Response.error()}));
});
