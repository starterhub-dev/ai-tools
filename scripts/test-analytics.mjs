import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
const read = name => readFileSync(new URL("../"+name,import.meta.url),"utf8");
const catalog = [["Demo","","聊天 / 助手","","","https://example.com"]];
const id = "ash-demo";
function boot({enabled=false,provider="none",path="/",storage=new Map(),query="",clock={now:Date.now()}}={}) {
  let accesses=0,network=0,ids=0;
  const window = {location:{pathname:path,search:query,hash:"",origin:"https://example.org"},
    innerWidth:390,crypto:{randomUUID:()=>{ids++;return randomUUID();}},
    ASHToolId:{fromUrl:()=>id},ASHI18n:{current:()=>"zh"},
    sessionStorage:{getItem:k=>{accesses++;return storage.get(k)??null;},
      setItem:(k,v)=>{accesses++;storage.set(k,v);},removeItem:k=>{accesses++;storage.delete(k);}},
    fetch:()=>{network++;throw Error("network");},navigator:{sendBeacon:()=>{network++;}},
    dispatchEvent:()=>{}};
  class FakeDate extends Date { static now(){return clock.now;} }
  const ctx=vm.createContext({window,document:{referrer:""},URL,Date:FakeDate,
    fetch:window.fetch,navigator:window.navigator,CustomEvent:class {}});
  vm.runInContext(read("events-config.js"),ctx);
  assert.equal(window.ASH_EVENTS_CONFIG.enabled,false);
  assert.equal(window.ASH_EVENTS_CONFIG.provider,"none");
  assert.equal(window.ASH_EVENTS_CONFIG.requireConsent,true);
  window.ASH_EVENTS_CONFIG={...window.ASH_EVENTS_CONFIG,enabled,provider};
  for(const p of ["events-schema.js","events.js"])vm.runInContext(read(p),ctx);
  const api=window.ASHEvents;
  api.configurePage(path.includes("tools/")?"tool_detail":"directory",catalog);
  return {api,schema:window.ASHEventsSchema,storage,clock,metrics:()=>({accesses,network,ids})};
}
const dir={entry_type:"direct"}, open={tool_id:id,category_id:"chat",entry_source:"card",open_target:"new_tab"};
const disabled=boot();
assert.equal(disabled.api.trackEvent("directory_entered",dir),null);
assert.equal(disabled.api.setConsent(true),false);
assert.deepEqual(disabled.metrics(),{accesses:0,network:0,ids:0});
const unsupported=boot({enabled:true,provider:"posthog"});
assert.equal(unsupported.api.setConsent(true),false);
assert.deepEqual(unsupported.metrics(),{accesses:0,network:0,ids:0});
const t=boot({enabled:true}), a=t.api;
assert.equal(a.trackEvent("directory_entered",dir),null);
assert.equal(a.setConsent(true),true);
const first=a.trackEvent("directory_entered",dir);
assert.ok(first && first.session_id && first.event_id);
assert.equal(a.trackEvent("directory_entered",dir),null);
const search_id=a.newId(), search={search_id,intent_id:"unknown",result_count:0,search_method:"typed"};
assert.equal(a.trackEvent("search_used",{...search,query:"private@example.com"}),null);
assert.equal(a.trackEvent("search_used",{...search,intent_id:"private@example.com"}),null);
assert.equal(a.trackEvent("search_used",{...search,result_count:-1}),null);
assert.equal(a.trackEvent("search_used",{...search,result_count:"0"}),null);
assert.equal(a.trackEvent("search_no_results",{search_id,intent_id:"unknown",category_id:"all"}),null);
assert.ok(a.trackEvent("search_used",search));
assert.equal(a.trackEvent("search_used",search),null);
const empty={search_id,intent_id:"unknown",category_id:"all"};
assert.ok(a.trackEvent("search_no_results",empty));
assert.equal(a.trackEvent("search_no_results",empty),null);
assert.ok(a.trackEvent("category_selected",{category_id:"chat",previous_category_id:"all",result_count:1}));
assert.equal(a.trackEvent("category_selected",{category_id:"chat",previous_category_id:"chat",result_count:1}),null);
assert.ok(a.trackEvent("task_selected",{task_id:"starter_chat",category_id:"chat",result_count:1}));
assert.ok(a.trackEvent("favorite_added",{tool_id:id,entry_source:"card"}));
assert.equal(a.trackEvent("tool_opened",{...open,tool_id:"ash-other"}),null);
assert.equal(a.trackEvent("tool_opened",{...open,email:"private@example.com"}),null);
assert.equal(a.trackEvent("unknown",{}),null);
const event_id=randomUUID();
assert.ok(a.trackEvent("tool_opened",open,{event_id}));
assert.equal(a.trackEvent("tool_opened",open,{event_id}),null);
const detail=boot({enabled:true,path:"/tools/demo/",storage:t.storage,clock:t.clock});
assert.ok(detail.api.trackEvent("tool_detail_viewed",{tool_id:id,category_id:"chat",entry_source:"directory"}));
assert.ok(detail.api.trackEvent("tutorial_viewed",{tool_id:id,tutorial_type:"text",entry_source:"directory"}));
assert.equal(detail.api.trackEvent("tutorial_viewed",{tool_id:id,tutorial_type:"text",entry_source:"directory"}),null);
assert.equal(detail.api.trackEvent("tool_opened",{...open,entry_source:"tutorial"}).session_id,first.session_id);
assert.equal(boot({enabled:true,storage:t.storage,clock:t.clock}).api.trackEvent("directory_entered",dir),null);
const next=boot({enabled:true,storage:t.storage,clock:t.clock});
t.clock.now+=30*60000;
assert.notEqual(next.api.trackEvent("directory_entered",dir).session_id,first.session_id);
assert.ok(!JSON.stringify([...t.storage]).includes("private@example.com"));
next.api.setConsent(false);
assert.equal(t.storage.size,0);
assert.equal(next.api.trackEvent("directory_entered",dir),null);
assert.equal(boot({enabled:true,path:"/appleid/"}).api.setConsent(true),false);
assert.equal(boot({enabled:true,query:"?code=secret"}).api.setConsent(true),false);
assert.equal(t.metrics().network+detail.metrics().network+next.metrics().network,0);
console.log("Phase B analytics unit checks passed: all 9 events, consent, schema, dedupe, expiry, excluded routes and zero transport.");
