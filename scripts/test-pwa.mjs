import assert from "node:assert/strict";
import { readFileSync,existsSync } from "node:fs";
import { inflateSync } from "node:zlib";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const manifest=JSON.parse(read("manifest.webmanifest"));
assert.equal(manifest.display,"standalone");assert.equal(manifest.scope,"./");
for(const icon of manifest.icons){
 const png=read(icon.src);assert.equal(png.subarray(1,4).toString(),"PNG");
 const [w,h]=icon.sizes.split("x").map(Number);assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
}
const html=read("index.html").toString();
for(const path of new Set([...manifest.icons.map(i=>i.src),...[...html.matchAll(/href="(pwa\/[^"]+\.png)"/g)].map(m=>m[1])])){
 const png=read(path);assert.equal(png.subarray(1,4).toString(),"PNG");
 const chunks=[];let offset=8;
 while(offset<png.length){const n=png.readUInt32BE(offset);if(png.toString("ascii",offset+4,offset+8)==="IDAT")chunks.push(png.subarray(offset+8,offset+8+n));offset+=12+n;}
 assert.equal(inflateSync(Buffer.concat(chunks)).length,(png.readUInt32BE(16)+1)*png.readUInt32BE(20));
}
for(const scope of ["https://example.test/","https://example.test/ai-tools/"]){
 const handlers={};const context=vm.createContext({URL,self:{registration:{scope},addEventListener:(n,fn)=>handlers[n]=fn}});
 vm.runInContext(read("sw.js").toString(),context);
 const classify=(p,mode="cors",method="GET")=>vm.runInContext("classify",context)({url:new URL(p,scope).href,mode,method});
 assert.equal(classify("./","navigate"),"home");assert.equal(classify("index.html","navigate"),"home");
 assert.equal(classify("?code=secret","navigate"),"bypass");assert.equal(classify("profile.html","navigate"),"bypass");
 assert.equal(classify("appleid/","navigate"),"bypass");assert.equal(classify("appleid/accounts.json"),"bypass");
 assert.equal(classify("data/ai-news.json"),"bypass");assert.equal(classify("analytics.js?v=1"),"bypass");
 assert.equal(classify("analytics-config.js?v=1"),"bypass");assert.equal(classify("auth.js"),"bypass");
 assert.equal(classify("events.js?v=1"),"static");assert.equal(classify("app.js?v=1"),"static");
 assert.equal(classify("app.js?token=secret"),"bypass");assert.equal(classify("app.js","cors","POST"),"bypass");
 assert.equal(classify("https://other.test/app.js"),"bypass");assert.equal(classify("pwa/icon-192.png"),"icon");
 assert.equal(classify("assets/brand-logos/openai.svg"),"icon");
 assert.equal(classify("assets/brand-logos/openai.svg?token=secret"),"bypass");
 assert.equal(classify("assets/brand-logos/LICENSE-lobehub.txt"),"bypass");
 for(const entry of vm.runInContext("CORE",context)){
  assert.ok(entry==="./"||existsSync(new URL("../"+entry.split("?")[0],import.meta.url)),entry);
 }
}
assert.match(read("appleid/sw.js").toString(),/k\.indexOf\("appleid-"\) === 0/);
console.log("PWA checks passed: shell paths, manifest, PNGs, two scopes, network exclusions and isolated cache cleanup.");

const scope="https://example.test/";
const handlers={}, stores=new Map([["appleid-v4",new Map()],["unrelated-cache",new Map()],["ash-navigation-pwa-old",new Map()]]);
let offline=false,brokenCache=false,failStatus=0,fetchCount=0;
const keyOf=k=>typeof k==="string"?k:k.url;
const mockResponse=(body,status=200)=>({body,status,ok:status>=200&&status<300,type:"basic",redirected:false,clone(){return mockResponse(body,status);}});
const cacheAPI={
 async open(name){
  if(brokenCache)throw Error("cache denied");
  if(!stores.has(name))stores.set(name,new Map());const data=stores.get(name);
  return {async match(k){return data.get(keyOf(k));},async put(k,r){data.set(keyOf(k),r);},
    async addAll(entries){for(const k of entries)data.set(keyOf(k),mockResponse("precache"));}};
 },
 async keys(){return [...stores.keys()];},async delete(k){return stores.delete(k);}
};
const context=vm.createContext({URL,Request,caches:cacheAPI,fetch:async()=>{
 fetchCount++;if(offline)throw Error("offline");return mockResponse("fresh",failStatus||200);
},self:{registration:{scope},clients:{claim:async()=>{}},addEventListener:(n,f)=>handlers[n]=f}});
vm.runInContext(read("sw.js").toString(),context);
let work;handlers.install({waitUntil:p=>work=p});await work;
handlers.activate({waitUntil:p=>work=p});await work;
assert.ok(stores.has("appleid-v4")&&stores.has("unrelated-cache"));
assert.ok(!stores.has("ash-navigation-pwa-old"));
function request(path,mode="navigate"){let result;handlers.fetch({request:{url:new URL(path,scope).href,method:"GET",mode},respondWith:p=>result=p});return result;}
assert.equal((await request("./")).body,"fresh");
offline=true;assert.equal((await request("./")).body,"fresh");
assert.equal((await request("app.js?v=20261205-starter-cards-1","cors")).body,"precache");
assert.equal(request("appleid/accounts.json","cors"),undefined);
assert.equal(request("data/ai-news.json","cors"),undefined);
assert.equal(request("?code=secret"),undefined);
assert.equal(request("analytics.js","cors"),undefined);
offline=false;failStatus=503;assert.equal((await request("./")).body,"fresh");
failStatus=0;brokenCache=true;assert.equal((await request("./")).body,"fresh");
assert.equal((await request("pwa/icon-192.png","cors")).body,"fresh");
console.log("PWA strategy tests passed: offline fallback, HTTP errors, denied storage, cache isolation and bypass.");
