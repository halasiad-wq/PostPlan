export function workerSource(version: string) {
  return `const VERSION=${JSON.stringify("postplan-offline-" + version)};
const ASSETS=['/offline.html','/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{await(await caches.open(VERSION)).addAll(ASSETS);await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('postplan-offline-')&&key!==VERSION)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',e=>{if(e.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;if(e.request.mode==='navigate'&&!u.pathname.startsWith('/api/'))e.respondWith(fetch(new Request(e.request,{cache:'no-store'})).catch(async()=>await(await caches.open(VERSION)).match('/offline.html')||Response.error()));else if(ASSETS.includes(u.pathname))e.respondWith(fetch(e.request).catch(async()=>await(await caches.open(VERSION)).match(u.pathname)||Response.error()));});
`;
}
