const prefix='cold-signal:'+self.registration.scope
const name=prefix+version
const urls=files.map(file=>new URL(file,self.registration.scope).href)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(name)
    // The browser asks the server if its own copy of each file is still correct.
    await cache.addAll(urls.map(url=>new Request(url,{cache:'no-cache'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const key of await caches.keys()) if(key.startsWith(prefix)&&key!==name) await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return
  const url=new URL(event.request.url)
  url.search=''
  if(url.href===self.registration.scope) url.pathname+='index.html'
  if(urls.includes(url.href)) event.respondWith(caches.open(name).then(async cache=>await cache.match(url.href)||fetch(event.request)))
})
