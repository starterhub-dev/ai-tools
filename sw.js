/* Navigation PWA. Explicit public shell allowlist; never cache account/auth/analytics data. */
const PREFIX="ash-navigation-pwa-";
const CACHE=PREFIX+"20261205-starter-cards-1";
const ROOT=new URL("./",self.registration.scope);
const CORE=[
  "./",
  "style.css?v=20261205-brand-1",
  "favicon.svg",
  "ai-starter-hub-mark.svg",
  "manifest.webmanifest",
  "icons.js?v=20261205-brand-1",
  "tool-id.js?v=20261203-lifecycle-1",
  "categories.js?v=20261004-2",
  "starter-tasks.js?v=20261205-starter-cards-1",
  "search-config.js?v=20261028-task-polish-1",
  "i18n.js?v=20261205-starter-cards-1",
  "search-core.js?v=20261203-lifecycle-1",
  "favorites.js?v=20261204-phase-b-1",
  "recent.js?v=20261004-1",
  "events-config.js?v=20261204-phase-b-1",
  "events-schema.js?v=20261204-phase-b-1",
  "events.js?v=20261204-phase-b-1",
  "app.js?v=20261205-starter-cards-1",
  "search-suggestions.js?v=20261205-search-sync-1",
  "pwa-register.js?v=20261204-pwa-1",
  "pwa/icon-192.png",
  "pwa/icon-512.png",
  "pwa/maskable-512.png",
  "pwa/apple-touch-icon.png"
];
const STATIC=new Set(CORE.filter(p=>p!=="./").map(p=>new URL(p,ROOT).pathname));
const ICONS=new Set(["favicon.svg","ai-starter-hub-mark.svg","pwa/icon-192.png","pwa/icon-512.png","pwa/maskable-512.png","pwa/apple-touch-icon.png","pwa/startup-750x1334.png","pwa/startup-828x1792.png","pwa/startup-1125x2436.png","pwa/startup-1170x2532.png","pwa/startup-1179x2556.png","pwa/startup-1242x2688.png","pwa/startup-1290x2796.png","pwa/startup-1320x2868.png","pwa/startup-2048x2732.png"].map(p=>new URL(p,ROOT).pathname));
for(const path of ICONS)STATIC.add(path);
function classify(request){
  if(request.method!=="GET")return "bypass";
  const u=new URL(request.url);
  if(u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return "bypass";
  const rel=u.pathname.slice(ROOT.pathname.length);
  // Deny before allowlisting. Do not touch nested Apple ID worker or authentication.
  if(/^(?:appleid|ai-lab|news|data|supabase)(?:\/|$)/i.test(rel)||
     /(?:^|\/)(?:accounts\.json|auth\.js|analytics(?:-config)?\.js|profile(?:\.html|\.js))$/i.test(rel))return "bypass";
  if(request.mode==="navigate"){
    return !u.search&&(rel===""||rel==="index.html")?"home":"bypass";
  }
  if(/^assets\/brand-logos\/[a-z0-9-]+\.svg$/.test(rel)&&!u.search)return "icon";
  if(!STATIC.has(u.pathname))return "bypass";
  if(u.search&&(!/^\?v=[a-zA-Z0-9._-]{1,80}$/.test(u.search)))return "bypass";
  return ICONS.has(u.pathname)?"icon":"static";
}
function good(response){return response&&response.ok&&response.status===200&&response.type!=="opaque"&&!response.redirected;}
async function put(cache,key,response){
  if(!good(response))return;
  try{await cache.put(key,response.clone());}catch(_){}
}
async function safeCache(){try{return await caches.open(CACHE);}catch(_){return null;}}
async function safeMatch(cache,key){try{return await cache?.match(key);}catch(_){return undefined;}}
async function networkFirst(request,key=request){
  const cache=await safeCache();
  try{
    const response=await fetch(request,{cache:"no-store"});
    if(good(response)){if(cache)await put(cache,key,response);return response;}
    if(response.status<500)return response;
    return await safeMatch(cache,key)||response;
  }catch(error){const cached=await safeMatch(cache,key);if(cached)return cached;throw error;}
}
async function cacheFirst(request){
  const cache=await safeCache();
  const cached=await safeMatch(cache,request);if(cached)return cached;
  const response=await fetch(request);if(cache)await put(cache,request,response);return response;
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // A complete shell is required for offline startup; auth and analytics are intentionally excluded.
    const entries=CORE.map(path=>new Request(new URL(path,ROOT),{cache:"reload",credentials:"same-origin"}));
    await cache.addAll(entries);
    // Do not skipWaiting automatically: keep the current page on its current worker until closed.
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const strategy=classify(event.request);
  if(strategy==="home")event.respondWith(networkFirst(event.request,new URL("./",ROOT).href));
  else if(strategy==="static")event.respondWith(networkFirst(event.request));
  else if(strategy==="icon")event.respondWith(cacheFirst(event.request));
  // Unknown paths, external requests, auth, analytics and dynamic JSON: network/browser handling only.
});
