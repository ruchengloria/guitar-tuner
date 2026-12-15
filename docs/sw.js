const version='six-strings-v5'
const files=['./','./index.html','./icon-192.png','./icon-512.png','./app.webmanifest','./en.webmanifest','./shore.woff2','./OFL.txt']
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith('six-strings-') && key!==version)await caches.delete(key)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  event.respondWith((async()=>{
    const cache=await caches.open(version)
    const hit=await cache.match(req,{ignoreSearch:true})
    return hit || fetch(req)
  })())
})
