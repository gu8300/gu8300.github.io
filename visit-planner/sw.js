/* 外訪排程 PWA：離線可用。頁面與程式採「先連網、失敗用快取」，確保更新後拿到新版；圖示與路網採 Cache-First。只快取同網域靜態檔，不快取任何使用者資料。 */
var VERSION = "visit-planner-v7.2";
var ASSETS = ["./", "./index.html", "./admin.js", "./engine.js", "./road_intersections.json", "./map.js", "./vendor/leaflet.js", "./vendor/leaflet.css", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION && k.indexOf("visit-planner-") === 0; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function fromCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    if (req.mode === "navigate") return caches.match("./index.html");
    return new Response("", { status: 504 });
  });
}
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var fresh = req.mode === "navigate" || /\/(index\.html|admin\.js|engine\.js|map\.js|manifest\.webmanifest)?$/.test(url.pathname);
  if (fresh) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req.mode === "navigate" ? "./index.html" : req, copy); }); }
      return res;
    }).catch(function () { return fromCache(req); }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return new Response("", { status: 504 }); });
  }));
});
