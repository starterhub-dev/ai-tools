import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../auth.js", import.meta.url), "utf8");
const cdn = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
assert.ok(source.includes('await import("' + cdn + '")'), "auth SDK must use a guarded dynamic import");
const executable = source
  .replace('await import("' + cdn + '")', "await __loadSdk()")
  .replace("export const supabase =", "const supabase =")
  .replace("export async function signInWithGoogle", "async function signInWithGoogle");
assert.ok(!executable.includes("export const supabase"), "test harness must remove module exports");

class FakeElement {
  constructor() {
    this.children = [];
    this._text = "";
    this.attributes = {};
    this.listeners = {};
    this.className = "";
    this.title = "";
    this.disabled = false;
    this.onclick = null;
    this.classList = { add: name => { this.className += (this.className ? " " : "") + name; } };
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; this._text = ""; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(node => node.textContent || "").join(""); }
  get lastElementChild() { return this.children[this.children.length - 1] || null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
}

async function loadAuth(loadSdk) {
  const button = new FakeElement();
  const alerts = [];
  const assigned = [];
  const window = {
    addEventListener() {},
    alert: message => alerts.push(String(message)),
    location: {
      origin: "https://id-share.xyz",
      pathname: "/",
      href: "https://id-share.xyz/",
      assign: url => assigned.push(String(url))
    }
  };
  const document = {
    getElementById: id => id === "authButton" ? button : null,
    createElement: () => new FakeElement()
  };
  const wrapped = "(async () => {\n" + executable + "\nreturn { supabase, signInWithGoogle };\n})()";
  const api = await vm.runInNewContext(wrapped, {
    __loadSdk: loadSdk,
    window,
    document,
    URL,
    console: { error() {}, warn() {} }
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  return { api, button, alerts, assigned };
}

let oauthArguments = null;
const client = {
  auth: {
    onAuthStateChange() {},
    async getSession() { return { data: { session: null }, error: null }; },
    async signInWithOAuth(args) {
      oauthArguments = args;
      return { data: { url: "https://accounts.google.com/o/oauth2/auth?test=1" }, error: null };
    }
  }
};
let initializedWith = null;
const normal = await loadAuth(async () => ({
  createClient: (...args) => { initializedWith = args; return client; }
}));
assert.equal(normal.api.supabase, client, "normal SDK load should initialize Supabase");
assert.equal(initializedWith[0], "https://rebwsnahwpyqahmuycri.supabase.co");
assert.equal(typeof normal.button.onclick, "function", "normal login button should remain active");
await normal.button.onclick();
assert.equal(oauthArguments.provider, "google");
assert.equal(normal.assigned[0], "https://accounts.google.com/o/oauth2/auth?test=1", "normal OAuth redirect should continue to work");

const failed = await loadAuth(async () => { throw new Error("simulated CDN failure"); });
assert.equal(failed.api.supabase, null, "failed SDK import should not crash the auth module");
assert.match(failed.button.textContent, /登录暂不可用/, "failed SDK import should visibly change the login button");
assert.match(failed.button.title, /组件加载失败/, "failed SDK import should expose an accessible explanation");
await failed.button.onclick();
assert.match(failed.alerts[0] || "", /Google 登录组件加载失败/, "clicking the unavailable button should explain the failure");
const signInError = await failed.api.signInWithGoogle().then(() => "", error => error.message);
assert.match(signInError, /登录组件加载失败/, "sign-in API should fail clearly when the SDK is unavailable");

console.log("Google auth checks passed: mocked normal OAuth redirect and visible CDN-failure fallback.");
