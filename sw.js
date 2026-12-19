// Siempre busca la versión nueva primero; la copia guardada solo se usa sin internet.
const V='al-boda-v5';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname==='/version.json')return;
  const same=u.origin===location.origin,cdn=/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u.host);
  if(!same&&!cdn)return;
  if(cdn){e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put(r,c));return res})));return}
  const key=r.mode==='navigate'?'/':r;
  e.respondWith(fetch(r,{cache:'no-store'}).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(key,c))}return res}).catch(()=>caches.match(key)));
});
