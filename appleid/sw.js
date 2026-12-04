/* 免费 Apple ID 共享站 service worker。
   策略：页面 HTML 走网络优先（保证拿到最新页面），静态资源走缓存优先；
   账号数据 accounts.json 永不缓存（同源也走网络），跨域请求不拦截。
   缓存版本升级时旧缓存会被整体清理。 */
var CACHE = "appleid-v4";
var CORE = [
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf("appleid-") === 0 && k !== CACHE;
      }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  // 跨域请求（实时数据走 raw.githubusercontent.com）直接走网络。
  if (url.origin !== self.location.origin) return;
  // 账号数据永不缓存，保证页面拿到的是最新采集结果。
  if (url.pathname.endsWith("accounts.json")) return;

  var isPage = e.request.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
  if (isPage) {
    // 页面：网络优先，断网时才用缓存兜底。
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request);
      })
    );
    return;
  }
  // 静态资源（图标、图片、manifest）：缓存优先，缺失时回源并回填。
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      if (cached) return cached;
      return fetch(e.request).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      });
    })
  );
});
