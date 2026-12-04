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
for(const m of html.matchAll(/href="(pwa\/[^"]+\.png)"/g)){
 const png=read(m[1]);assert.equal(png.subarray(1,4).toString(),"PNG");
 const chunks=[];let offset=8;
 while(offset<png.length){const n=png.readUInt32BE(offset);if(png.toString("ascii",offset+4,offset+8)==="IDAT")chunks.push(png.subarray(offset+8,offset+8+n));offset+=12+n;}
 assert.ok(inflateSync(Buffer.concat(chunks)).length>0);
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
 for(const entry of vm.runInContext("CORE",context)){
  assert.ok(entry==="./"||existsSync(new URL("../"+entry.split("?")[0],import.meta.url)),entry);
 }
}
assert.match(read("appleid/sw.js").toString(),/k\.indexOf\("appleid-"\) === 0/);
console.log("PWA checks passed: shell paths, manifest, PNGs, two scopes, network exclusions and isolated cache cleanup.");
