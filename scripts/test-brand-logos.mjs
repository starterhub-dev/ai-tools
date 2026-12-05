import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const catalog=JSON.parse(read("assets/brand-logos/catalog.json"));
const app=read("app.js");
const rows=app.match(/const tools\s*=\s*\[([\s\S]*?)\n\];/)[1].split("\n").map(l=>{try{return JSON.parse(l.trim().replace(/,$/,""))}catch{return null}}).filter(Boolean);
assert.equal(rows.length,catalog.totalTools);
for(const [name,path] of Object.entries(catalog.toolLogos)){assert.ok(rows.some(t=>t[0]===name),name);assert.ok(existsSync(new URL("../"+path,import.meta.url)),path);assert.match(read(path),/<svg\b/);}
assert.equal(Object.keys(catalog.toolLogos).length+catalog.unverifiedTools.length,rows.length);
for(const base of ["https://example.test/","https://example.test/ai-tools/"]){
 const window={};const document={currentScript:{src:base+"icons.js?v=1"},baseURI:base+"tools/chatgpt/",querySelectorAll:()=>[]};vm.runInNewContext(read("icons.js"),{URL,window,document});const api=window.ASHIcons;
 for(const [name,,,,,url] of rows){const local=catalog.toolLogos[name];if(local)assert.equal(api.brandUrl(name,url),base+local);assert.match(api.brand(name,url),/brand-initials/);}
 assert.equal(api.brandUrl("Fooocus","https://github.com/lllyasviel/Fooocus"),"");
 assert.match(api.brand("Fooocus","https://github.com/lllyasviel/Fooocus"),/data-broken="1"/);
 assert.equal(api.brandUrl("Unknown","javascript:alert(1)"),"");
 assert.ok(!api.brand("<script>","invalid").includes("<script>"));
}
const home=read("index.html");
const cards=[...home.matchAll(/<article class="card"[\s\S]*?<\/article>/g)].map(m=>m[0]);
assert.equal(cards.length,catalog.totalTools,"homepage static card count must match catalog");
for(const card of cards){
  assert.match(card,/brand-icon/);
  assert.match(card,/brand-initials/);
  assert.ok(card.includes('onerror="this.closest(\\'.brand-icon\\').dataset.broken=\\'1\\'"') || card.includes('data-broken="1"'), "brand image must have an error handler or start in initials fallback");
}
const css=read("style.css");
assert.match(css,/\.brand-icon\[data-broken="1"\] img\{display:none\}/);
assert.match(css,/\.brand-icon\[data-broken="1"\] \.brand-initials\{[^}]*place-items:center/);
const profileCss=read("profile.css");
assert.match(profileCss,/\.favorite-item-icon \.brand-icon\[data-broken="1"\] \.brand-initials\{[^}]*display:grid!important/);
const lab=read("ai-lab/lab.js");
assert.match(lab,/image\.addEventListener\("error"/);
assert.match(lab,/node\.classList\.add\("logo-fallback"\)/);
console.log("Brand logo coverage, URL resolution, 149 static cards and initials fallback checks passed.");
