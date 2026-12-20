// Siempre busca la versión nueva primero; la copia guardada solo se usa sin internet.
const V='al-boda-v10';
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
// Notificaciones del chat
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    if(d.call){const vis=cs.find(c=>c.visibilityState==='visible');if(vis){vis.postMessage({type:'call',id:d.call});return}return self.registration.showNotification(d.title||'Llamada',{body:d.body||'Toca para contestar',icon:'/img/icon-192.png',badge:'/img/icon-192.png',tag:d.tag||'call',renotify:true,requireInteraction:true,vibrate:[500,250,500,250,500],data:{url:d.url||'/#/chat'}})}
    if(d.rem){cs.filter(c=>c.visibilityState==='visible').forEach(c=>c.postMessage({type:'rem',k:d.k,title:d.title,body:d.body,url:d.url}));return self.registration.showNotification(d.title||'Recordatorio',{body:d.body||'',icon:'/img/icon-192.png',badge:'/img/icon-192.png',tag:d.tag||'rem',renotify:true,silent:false,requireInteraction:!!d.alarm,vibrate:d.alarm?[700,300,700,300,700,300,700]:[300,150,300],data:{url:d.url||'/#/calendar'}})}
    const open=cs.find(c=>c.visibilityState==='visible'&&new URL(c.url).hash.startsWith('#/chat'));if(open){open.postMessage({type:'chat'});return}
    return self.registration.showNotification(d.title||'Boda Andrea & Leo',{body:d.body||'Nuevo mensaje',icon:'/img/icon-192.png',badge:'/img/icon-192.png',tag:d.tag||'chat',renotify:true,silent:false,vibrate:[200,100,200],data:{url:d.url||'/#/chat'}})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||'/#/chat';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs[0];if(c){c.postMessage({type:'open',url});return c.focus()}return self.clients.openWindow(url)}))});
