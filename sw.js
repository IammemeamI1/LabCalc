// LabCalc PWA: cache only the app shell and its three icons/manifest.
// Do not cache authenticated redirects, unrelated pages, or user inputs.
const CACHE='labcalc-app-1.6.15';
const scope=new URL(self.registration.scope);
const root=new URL('./',scope).href;
const files=['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const assets=files.map(x=>new URL(x,scope).href);
async function verifiedShell(response){
 if(!response.ok||response.redirected||new URL(response.url).origin!==scope.origin)return false;
 return (await response.clone().text()).includes('name="labcalc-shell" content="1.6.15"');
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
   const cache=await caches.open(CACHE);
   const shell=await fetch(root,{cache:'reload',credentials:'same-origin'});
   if(!(await verifiedShell(shell)))throw new Error('LabCalc app shell unavailable');
   await cache.put(root,shell);
   for(const url of assets){
     const result=await fetch(url,{cache:'reload',credentials:'same-origin'});
     if(!result.ok||result.redirected||new URL(result.url).origin!==scope.origin)throw new Error('LabCalc asset unavailable');
     await cache.put(url,result);
   }
   await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
   for(const key of await caches.keys())if(key.startsWith('labcalc-app-')&&key!==CACHE)await caches.delete(key);
   await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==scope.origin)return;
 const latestPath=url.pathname===new URL('latest.html',scope).pathname||url.pathname===new URL('latest',scope).pathname;
 const shellPath=url.pathname===scope.pathname||url.pathname===new URL('index.html',scope).pathname;
 if(req.mode==='navigate'&&latestPath){
   event.respondWith((async()=>{try{const res=await fetch(req,{cache:'no-store'});if(res.ok&&!res.redirected&&(await res.clone().text()).includes('name="labcalc-shell"'))return res;}catch{}return (await (await caches.open(CACHE)).match(root))||Response.error();})());
   return;
 }
 if(req.mode==='navigate'&&shellPath){
   event.respondWith((async()=>{
     // Always use the verified cached version matching this worker while it is active.
     // A new service worker installs and swaps caches when a new version is deployed.
     const cache=await caches.open(CACHE);
     const saved=await cache.match(root);
     return saved||fetch(req);
   })());
 }else if(assets.includes(url.href)){
   event.respondWith((async()=>{
     const cache=await caches.open(CACHE);
     return (await cache.match(url.href))||fetch(req);
   })());
 }
});
