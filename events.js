/* Local-only adapter. No SDK, endpoint, network request, event-body storage or retry queue. */
(() => {
  "use strict";
  const config = window.ASH_EVENTS_CONFIG, schema = window.ASHEventsSchema;
  const CONSENT = "ash:events:consent:v1", STATE = "ash:events:session:v1", LIMIT = 1000;
  const pageEvents = Object.freeze({
    directory:["directory_entered","search_used","search_no_results","category_selected","task_selected","tool_opened","favorite_added"],
    tool_detail:["tool_detail_viewed","tutorial_viewed","tool_opened"]
  });
  let page = null, catalog = new Set(), state = null, consent;
  const supported = () => config?.enabled === true && config.provider === "none" &&
    config.requireConsent === true && config.schemaVersion === 1 && !!schema;
  function read(k) { try { return window.sessionStorage.getItem(k); } catch (_) { return null; } }
  function write(k,v) { try { window.sessionStorage.setItem(k,v); } catch (_) {} }
  function remove(k) { try { window.sessionStorage.removeItem(k); } catch (_) {} }
  function uuid() {
    try { const id = window.crypto.randomUUID(); return schema.uuid(id) ? id : null; }
    catch (_) { return null; }
  }
  function routeAllowed(type) {
    const path = window.location.pathname;
    // Never instrument Apple ID, login/profile, news or local AI chat.
    if (/(?:^|[?#&])(?:code|access_token|refresh_token|error)=/i.test(window.location.search + window.location.hash)) return false;
    return type === "directory" ? /^(?:\/ai-tools)?\/(?:index\.html)?$/.test(path) :
      type === "tool_detail" && /^(?:\/ai-tools)?\/(?:tools\/[a-z0-9-]+\/(?:index\.html)?|tutorials\/tool\.html)$/.test(path);
  }
  function configurePage(type,tools) {
    try {
      if (!supported() || !Object.prototype.hasOwnProperty.call(pageEvents,type) || !routeAllowed(type)) return false;
      page = type;
      catalog = new Set((Array.isArray(tools) ? tools : []).map(t => window.ASHToolId?.fromUrl(t?.[5])).filter(schema.toolId));
      return true;
    } catch (_) { page = null; catalog = new Set(); return false; }
  }
  function isActive() {
    try {
      if (!supported() || !page || !routeAllowed(page)) return false;
      if (consent === undefined) consent = read(CONSENT) === "yes";
      return consent === true;
    } catch (_) { return false; }
  }
  function setConsent(allowed) {
    try {
      if (!supported() || !page) return false;
      if (allowed !== true) { consent = false; state = null; remove(CONSENT); remove(STATE); }
      else { consent = true; write(CONSENT,"yes"); }
      try { window.dispatchEvent(new CustomEvent("ash:events-consent-changed")); } catch (_) {}
      return consent === true;
    } catch (_) { return false; }
  }
  function validState(s,now) {
    return s && schema.uuid(s.id) && Number.isSafeInteger(s.start) && Number.isSafeInteger(s.last) &&
      s.start <= s.last && s.last <= now && now-s.last < config.sessionTimeoutMinutes*60000 &&
      now-s.start < config.maxSessionHours*3600000 && typeof s.directory === "boolean" &&
      Array.isArray(s.seen) && s.seen.length <= LIMIT && s.seen.every(schema.uuid) &&
      Array.isArray(s.keys) && s.keys.length <= LIMIT &&
      s.keys.every(k => typeof k === "string" && /^(?:search_used|search_no_results|tool_detail_viewed|tutorial_viewed):[a-z0-9-]{1,40}$/.test(k)) &&
      Array.isArray(s.empty) && s.empty.length <= LIMIT && s.empty.every(schema.uuid);
  }
  function session(now) {
    if (!state) { try { state = JSON.parse(read(STATE) || "null"); } catch (_) {} }
    if (!validState(state,now)) {
      const id = uuid(); if (!id) return null;
      state = {id,start:now,last:now,directory:false,seen:[],keys:[],empty:[]};
    }
    return state;
  }
  function locale() {
    try { const v = window.ASHI18n?.current?.();
      return v === "zh" || v === "zh-CN" ? "zh-CN" : v === "zh-TW" || v === "en" ? v : "unknown";
    } catch (_) { return "unknown"; }
  }
  function device() {
    const w = window.innerWidth;
    return !Number.isFinite(w) || w <= 0 ? "unknown" : w < 768 ? "mobile" : w < 1024 ? "tablet" : "desktop";
  }
  function entryType() {
    try { return !document.referrer ? "direct" : new URL(document.referrer).origin === window.location.origin ? "internal" : "unknown"; }
    catch (_) { return "unknown"; }
  }
  function trackEvent(name,input,options={}) {
    try {
      if (!isActive() || !pageEvents[page].includes(name)) return null;
      const params = schema.validate(name,input,catalog); if (!params) return null;
      const eventId = options.event_id === undefined ? uuid() : options.event_id;
      if (!schema.uuid(eventId)) return null;
      const now = Date.now(), s = session(now);
      if (!s || s.seen.length >= LIMIT || s.seen.includes(eventId)) return null;
      if (name === "directory_entered" && s.directory) return null;
      const key = name === "search_used" || name === "search_no_results" ? name+":"+params.search_id :
        name === "tool_detail_viewed" || name === "tutorial_viewed" ? name+":"+params.tool_id : null;
      if (key && s.keys.includes(key)) return null;
      if (name === "search_no_results" && !s.empty.includes(params.search_id)) return null;
      const event = Object.freeze({event:name,schema_version:1,session_id:s.id,event_id:eventId,
        timestamp:new Date(now).toISOString(),page_type:page,locale:locale(),device_type:device(),...params});
      s.seen.push(eventId); if (key) s.keys.push(key);
      if (name === "directory_entered") s.directory = true;
      if (name === "search_used" && params.result_count === 0) s.empty.push(params.search_id);
      s.last = now; write(STATE,JSON.stringify(s));
      return event; // Local validation only. No network.
    } catch (_) { return null; }
  }
  window.ASHEvents = Object.freeze({configurePage,isActive,setConsent,trackEvent,entryType,
    categoryId:v => schema?.categoryId(v) || "other",newId:() => isActive() ? uuid() : null});
})();
