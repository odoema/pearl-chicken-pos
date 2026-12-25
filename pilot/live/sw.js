const cache='pearl-v16'
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','index.html','app.js','cloud.js','dashboard.css','logo.png','menu.webp','192.png','512.png','app.webmanifest'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{if(new URL(e.request.url).origin!==location.origin||new URL(e.request.url).pathname.startsWith('/__/'))return;if(e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(cache).then(c=>c.match(e.request,{ignoreSearch:true}))))}
