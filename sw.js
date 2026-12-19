// Permite abrir la app sin internet. Los datos van por la base de datos y nunca se guardan aquí.
const V='al-boda-v2',SHELL=['/','/img/hero.webp','/img/icon-192.png','/img/icon-512.png','/manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.pathname.startsWith('/api/'))return;
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{caches.open(V).then(c=>c.put('/',res.clone()));return res}).catch(()=>caches.match('/')));return}
  if(u.origin===location.origin||/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u.host))e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')caches.open(V).then(c=>c.put(r,res.clone()));return res}).catch(()=>hit);return hit||net}));
});
