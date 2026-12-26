// Keeps the friends' page on the phone: once it has been opened, it also starts without internet,
// and it shows a new version as soon as there is one. friends.py puts it next to the page.
// The files of each version have a folder of their own (v/<version>/), so old and new never mix.
const KEEP='karak-rush';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
  if(e.request.mode==='navigate')e.respondWith(page(e.request));
  else if(url.pathname.includes('/v/'))e.respondWith(fixed(e.request));
  else e.respondWith(fetch(e.request).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||Response.error()));
});
// the page itself: the newest one, or the kept one when there is no internet or a very slow one
async function page(request){
  const kept=await (await caches.open(KEEP)).match('./'),net=fetch(request);
  if(!kept)return net;
  return Promise.race([net.then(r=>r.ok?r:kept,()=>kept),new Promise(ok=>setTimeout(ok,4000,kept))]);
}
// a file of a version never changes
async function fixed(request){
  const box=await caches.open(KEEP),kept=await box.match(request.url);
  if(kept)return kept;
  const got=await fetch(request);
  if(got.ok)box.put(request.url,got.clone()).catch(()=>{});
  return got;
}
// The game has started: keep everything it needs, and only then let go of the version before.
self.addEventListener('message',e=>{if(e.data&&e.data.version)e.waitUntil(keep(e.data).then(()=>e.source&&e.source.postMessage({kept:e.data.version}),()=>{}))});
async function keep({version,files}){
  const box=await caches.open(KEEP),base=self.registration.scope,mine=`/v/${version}/`;
  for(const file of files){
    const url=new URL(file,base).href;
    if(!await box.match(url)){const got=await fetch(url);if(!got.ok)throw new Error(file);await box.put(url,got)}
  }
  const now=await fetch(base,{cache:'no-cache'});
  if(!now.ok||!(await now.clone().text()).includes(`v/${version}/`))throw new Error('newer');       // there is a newer one already
  await box.put('./',now);
  for(const key of await box.keys())if(key.url.includes('/v/')&&!key.url.includes(mine))await box.delete(key);
}
