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
const toolsXml=fs.readFileSync(path.join(ROOT,"sitemap-tools.xml"),"utf8");
const baseXml=fs.readFileSync(path.join(ROOT,"sitemap-base.xml"),"utf8");
function readSitemap(xml,label){
  assert(/^<\?xml\s+version=["']1\.0["']\s+encoding=["']UTF-8["']\s*\?>/i.test(xml),label+" XML declaration/UTF-8 mismatch");
  assert(/<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/.test(xml),label+" root namespace mismatch");
  const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert(urls.length>0,label+" must not be empty");
  assert.equal(new Set(urls).size,urls.length,label+" contains duplicate URLs");
  assert(urls.every(u=>u.startsWith(SITE)),label+" contains non-canonical domain");
  return urls;
}
const toolsUrls=readSitemap(toolsXml,"sitemap-tools.xml");
const baseUrls=readSitemap(baseXml,"sitemap-base.xml");
function readLastmods(xml,label){
  const entries=[...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>\s*<\/url>/g)]
    .map(match=>({loc:match[1],lastmod:match[2]}));
  assert.equal(entries.length,(xml.match(/<loc>/g)||[]).length,label+" must include exactly one lastmod for every URL");
  for(const entry of entries) assert(/^\d{4}-\d{2}-\d{2}$/.test(entry.lastmod),label+" has invalid lastmod for "+entry.loc);
  return new Map(entries.map(entry=>[entry.loc,entry.lastmod]));
}
const toolsLastmods=readLastmods(toolsXml,"sitemap-tools.xml");
const baseLastmods=readLastmods(baseXml,"sitemap-base.xml");
const toolDetails=[...slugMap.keys()].map(s=>SITE+"tools/"+s+"/");
const expectedTools=[SITE+"tutorials/",...toolDetails].sort();
const expectedBase=[SITE,SITE+"ai-lab/",SITE+"news/"].sort();
const expectedAll=[...expectedTools,...expectedBase].sort();
assert.deepEqual([...toolsUrls].sort(),expectedTools,"sitemap-tools.xml must contain the tutorial directory and all tool detail pages only");
assert.deepEqual([...baseUrls].sort(),expectedBase,"sitemap-base.xml must contain homepage and base pages only");
assert.equal(toolsUrls.filter(u=>baseUrls.includes(u)).length,0,"Split sitemaps must be disjoint");
assert.deepEqual([...toolsUrls,...baseUrls].sort(),expectedAll,"The two active sitemaps must cover the complete expected URL set");
assert.equal(toolsUrls.length,150,"sitemap-tools.xml must contain 150 URLs");
assert.equal(baseUrls.length,3,"sitemap-base.xml must contain 3 URLs");
assert.equal(expectedAll.length,153,"The two active sitemaps must contain 153 URLs in total");
for(const url of toolsUrls) assert(toolsLastmods.has(url),"sitemap-tools.xml missing lastmod for "+url);
for(const url of baseUrls) assert(baseLastmods.has(url),"sitemap-base.xml missing lastmod for "+url);
const robots=fs.readFileSync(path.join(ROOT,"robots.txt"),"utf8");
const sitemapDirectives=robots.split(/\r?\n/).map(line=>line.trim()).filter(line=>/^Sitemap:/i.test(line)).sort();
assert.deepEqual(sitemapDirectives,[
  "Sitemap: https://id-share.xyz/sitemap-base.xml",
  "Sitemap: https://id-share.xyz/sitemap-tools.xml"
].sort(),"robots.txt must advertise exactly the two active split sitemaps and not the retired sitemap.xml");
for(const slug of slugMap.keys()){
 const html=fs.readFileSync(path.join(toolsDir,slug,"index.html"),"utf8");
 assert(html.includes('<link rel="canonical" href="'+SITE+"tools/"+slug+'/">'),"Canonical mismatch: "+slug);
}
const index=fs.readFileSync(path.join(ROOT,"index.html"),"utf8");
assert(index.includes('<link rel="canonical" href="'+SITE+'">'),"Homepage canonical mismatch");
console.log("Active sitemap consistency passed:",tools.length,"catalog tools,",detailSlugs.length,"detail pages; tools/tutorial",toolsUrls.length,"URLs; base",baseUrls.length,"URLs; total",expectedAll.length,"URLs; domain",new URL(SITE).host);
if(process.argv.includes("--self-test")){
 const corruptedTools=toolsXml.replace(SITE+"tools/"+[...slugMap.keys()][0]+"/",SITE+"tools/__intentional-mismatch__/");
 assert.notEqual(corruptedTools,toolsXml,"Split sitemap self-test mutation failed");
 const corruptedToolUrls=[...corruptedTools.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort();
 assert.notDeepEqual(corruptedToolUrls,expectedTools,"CI checker must reject a mismatched tools sitemap");
 const corruptedBase=baseXml.replace(SITE,SITE+"__intentional-mismatch__/");
 assert.notEqual(corruptedBase,baseXml,"Base sitemap self-test mutation failed");
 const corruptedBaseUrls=[...corruptedBase.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort();
 assert.notDeepEqual(corruptedBaseUrls,expectedBase,"CI checker must reject a mismatched base sitemap");
 console.log("Negative self-test passed: both split sitemap URL mismatches were rejected.");
}
