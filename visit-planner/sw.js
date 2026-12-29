/* VisitPlanner web/PWA retired. Kill-switch for the worker previously registered at this URL. */
self.addEventListener("install", function () {
  self.skipWaiting();
});
self.addEventListener("activate", function (event) {
  event.waitUntil(
    Promise.resolve()
      .then(function () { return self.clients.claim(); })
      .then(function () { return caches.keys(); })
      .then(function (keys) {
        return Promise.all(keys.map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.registration.unregister(); })
      .then(function () {
        return self.clients.matchAll({ type: "window", includeUncontrolled: true });
      })
      .then(function (clientList) {
        return Promise.all(clientList.map(function (client) {
          if (!client.navigate) return Promise.resolve();
          var dest = client.url;
          try {
            dest = new URL(client.url).origin + "/visit-planner/";
          } catch (e) {}
          return client.navigate(dest).catch(function () {});
        }));
      })
  );
});
self.addEventListener("fetch", function (event) {
  event.respondWith(fetch(event.request));
});
