import assert from "node:assert/strict";
import { readFileSync,existsSync } from "node:fs";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const registry=JSON.parse(read("assets/brands/SOURCES.json"));
const rows=read("app.js").match(/const tools\s*=\s*\[([\s\S]*?)\n\];/)[1].split("\n").flatMap(line=>{try{return [JSON.parse(line.trim().replace(/,$/,""))]}catch{return []}});
const names=new Set(rows.map(t=>t[0]));
const provenance=Object.assign({},...registry.sourceFiles.map(f=>JSON.parse(read("assets/brands/"+f))));
for(const [name,slug] of Object.entries(registry.tools)){assert.ok(names.has(name),name);assert.ok(registry.assets.includes(slug),slug);}
for(const slug of registry.assets){const path="assets/brands/"+slug+".svg";assert.ok(provenance[slug],slug);assert.ok(existsSync(new URL("../"+path,import.meta.url)),path);assert.match(read(path),/^<svg\b/);}
for(const root of ["https://example.test/","https://example.test/ai-tools/"]){
const context={URL,window:{},document:{currentScript:{src:root+"icons.js?v=1"},querySelectorAll:()=>[]}};
vm.runInNewContext(read("icons.js"),context);
const icons=context.window.ASHIcons;
for(const [name,slug] of Object.entries(registry.tools)){assert.equal(icons.brandUrl(name,"https://other.test/"),root+"assets/brands/"+slug+".svg");assert.ok(icons.brand(name,"https://other.test/").includes(slug+".svg"));}
assert.equal(icons.brandUrl("Unmapped GitHub tool","https://github.com/a/b"),"");
assert.match(icons.brand("Unmapped GitHub tool","https://github.com/a/b"),/data-broken="1"/);
assert.match(icons.brand("Unmapped site","https://example.org/"),/google\.com\/s2\/favicons/);
assert.ok(!icons.brand("<bad>","javascript:alert(1)").includes("<bad>"));
}
console.log("Brand checks passed:",rows.length,"tools,",Object.keys(registry.tools).length,"local tool mappings,",registry.assets.length,"SVGs.");
