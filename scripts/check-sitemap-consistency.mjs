#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const ROOT=process.cwd();
const SITE="https://id-share.xyz/";
const app=fs.readFileSync(path.join(ROOT,"app.js"),"utf8");
const data=fs.readFileSync(path.join(ROOT,"tutorials/tutorial-data.js"),"utf8");
const match=app.match(/const tools=\[(.*?)\n\];/s);
assert(match,"Cannot find tools array in app.js");
const tools=Function('"use strict";return ['+match[1]+']')();
const sandbox={window:{}};
const start=app.indexOf("const lifecycleDefaults=");
const assign=app.indexOf("window.ASHLifecycle=",start);
const end=app.indexOf(";",assign);
assert(start>=0&&assign>=0&&end>=0,"Lifecycle metadata missing");
vm.runInNewContext(app.slice(start,end+1),sandbox,{timeout:5000});
const lifecycle=sandbox.window.ASHLifecycle.records||{};
const hiddenDefaults=Object.entries(lifecycle).filter(([,record])=>record.defaultRecommended===false).map(([name])=>name).sort();
assert.deepEqual(hiddenDefaults,["Continue","Gemini Code Assist","Roo Code","Tabnine"].sort(),"The four historical/non-default recommendations must remain hidden from homepage defaults");
const profilesSandbox={window:{}};
vm.runInNewContext(data,profilesSandbox,{timeout:5000});
const profiles=profilesSandbox.window.tutorialProfiles||{};
assert.equal(tools.length,149,"Expected 149 catalog records");
assert.equal(Object.keys(profiles).length,tools.length,"Tutorial profile count must match catalog");
const slugMap=new Map();
const internationalNames={"豆包":"Doubao","通义千问":"Qwen","文心助手":"ERNIE Assistant","腾讯元宝":"Yuanbao","智谱清言":"ChatGLM","秘塔AI搜索":"Metaso","即梦AI":"Jimeng AI","通义灵码":"Qoder CN"};
function slug(name){return String(internationalNames[name]||name).toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"tool";}
for(const t of tools){const s=slug(t[0]);assert(!slugMap.has(s),"Duplicate generated slug: "+s);slugMap.set(s,t[0]);}
const aliases=JSON.parse(fs.readFileSync(path.join(ROOT,"seo-url-aliases.json"),"utf8"));
for(const [oldSlug,target] of Object.entries(aliases)){
  assert(slugMap.has(target),"Alias target is not a catalog tool: "+oldSlug+" -> "+target);
}
for(const [name,record] of Object.entries(lifecycle)){
  for(const oldName of record.formerNames||[]){
    const oldSlug=slug(oldName),newSlug=slug(name);
    assert(aliases[oldSlug]===newSlug,"Renamed tool needs explicit old URL mapping: "+oldSlug+" -> "+newSlug);
  }
}
const toolsDir=path.join(ROOT,"tools");
const detailSlugs=fs.existsSync(toolsDir)?fs.readdirSync(toolsDir).filter(s=>fs.existsSync(path.join(toolsDir,s,"index.html"))):[];
assert.deepEqual([...detailSlugs].sort(),[...slugMap.keys()].sort(),"Generated detail-page set differs from valid catalog set");
const xml=fs.readFileSync(path.join(ROOT,"sitemap.xml"),"utf8");
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const expected=[SITE,SITE+"tutorials/",SITE+"ai-lab/",SITE+"news/",...([...slugMap.keys()].map(s=>SITE+"tools/"+s+"/"))].sort();
assert.deepEqual([...urls].sort(),expected,"Sitemap URL set differs from static pages + generated tool details");
assert.equal(new Set(urls).size,urls.length,"Sitemap contains duplicate URLs");
assert(urls.every(u=>u.startsWith(SITE)),"Sitemap contains non-canonical domain");
for(const slug of slugMap.keys()){
 const html=fs.readFileSync(path.join(toolsDir,slug,"index.html"),"utf8");
 assert(html.includes('<link rel="canonical" href="'+SITE+"tools/"+slug+'/">'),"Canonical mismatch: "+slug);
}
const index=fs.readFileSync(path.join(ROOT,"index.html"),"utf8");
assert(index.includes('<link rel="canonical" href="'+SITE+'">'),"Homepage canonical mismatch");
console.log("Sitemap consistency passed:",tools.length,"catalog tools,",detailSlugs.length,"detail pages,",urls.length,"URLs; domain",new URL(SITE).host);
if(process.argv.includes("--self-test")){
 const corrupted=xml.replace(SITE+"tools/"+[...slugMap.keys()][0]+"/",SITE+"tools/__intentional-mismatch__/");
 assert.notEqual(corrupted,xml,"Self-test mutation failed");
 const corruptedUrls=[...corrupted.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort();
 assert.notDeepEqual(corruptedUrls,expected,"CI checker must reject a mismatched sitemap");
 console.log("Negative self-test passed: intentional sitemap URL mismatch was rejected.");
}
