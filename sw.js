const CACHE='efrkews-moto-v16';
const CORE=['./','./index.html','./style.css','./game.js','./manifest.webmanifest','./assets/icon.svg'];

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)));
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(url.origin!==location.origin) return;
  const appShell=['/','/index.html','/game.js','/style.css','/manifest.webmanifest'];
  const isAppShell=appShell.some(path=>url.pathname.endsWith(path));
  event.respondWith((async()=>{
    if(isAppShell){
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(response.ok){
          const cache=await caches.open(CACHE);
          await cache.put(event.request,response.clone());
        }
        return response;
      }catch(error){
        return (await caches.match(event.request))||(await caches.match('./index.html'))||Response.error();
      }
    }
    const cached=await caches.match(event.request);
    if(cached) return cached;
    try{
      const response=await fetch(event.request);
      if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
      return response;
    }catch(error){return Response.error();}
  })());
});
