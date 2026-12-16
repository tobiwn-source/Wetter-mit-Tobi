/* Wetter mit Tobi – Offline-Start.
   Eigene Dateien: immer zuerst frisch aus dem Netz (Updates kommen sofort an), sonst aus dem Speicher.
   Bibliotheken mit fester Versionsnummer (lib/): aus dem Speicher. Wetterdaten merkt sich die App selbst. */
const C='wmt-2';   // 16.12.2026: neues Logo
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','icon.svg?v=2','icon-192.png?v=2','manifest.json'])).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!=='wmt-img'&&!k.startsWith('wmt-tts')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);
  // Vorlesestimme (tts/*.onnx, *.wasm, zusammen fast 60 MB): legt sich die App selbst in den Gerätespeicher – hier nicht doppelt
  if(u.origin===location.origin&&/\/tts\/.*\.(onnx|wasm)$/.test(u.pathname))return;
  // Bibliotheken mit Versionsnummer im eigenen Ordner lib/: einmal laden, dann aus dem Speicher
  if(u.origin===location.origin&&u.pathname.includes('/lib/')){
    e.respondWith(caches.open(C).then(async cache=>await cache.match(q)||fetch(q).then(r=>{if(r.ok)cache.put(q,r.clone());return r})));return}
  if(u.origin===location.origin){
    e.respondWith((async()=>{
      const cache=await caches.open(C),hit=await cache.match(q,{ignoreSearch:true})||(q.mode==='navigate'?await cache.match('./'):undefined);
      const net=fetch(q,{cache:'no-cache'}).then(r=>{if(r.ok)cache.put(q,r.clone());return r});
      if(!hit)return net;
      // Netz hat 4 s Zeit, sonst gespeicherte Fassung
      return Promise.race([net.catch(()=>hit),new Promise(r=>setTimeout(()=>r(hit),4000))]);
    })());
  }else if(u.hostname==='cdnjs.cloudflare.com'||u.hostname==='unpkg.com'){
    e.respondWith(caches.open(C).then(async cache=>await cache.match(q)||fetch(q).then(r=>{cache.put(q,r.clone());return r})));
  }
});
