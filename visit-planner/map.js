/* 外訪排程：當日地圖（方案 A）。
   有網路且 Leaflet 可用時用 Leaflet + OpenStreetMap 圖磚在瀏覽器本地畫直線箭頭；
   離線、Leaflet 載入失敗或圖磚載入失敗時，自動退回純本地 SVG 路線圖。
   本檔不會把客戶姓名、電話、地址或座標送到任何算路／地理編碼服務；
   街道地圖只會向 OpenStreetMap 下載畫面範圍的圖磚（與一般看地圖相同）。 */
(function (root) {
  "use strict";
  var COLOR = { done: "#6f9a80", skipped: "#7b808b", measure: "#f0a93b", visit: "#4c8dff", origin: "#2fbf71", line: "#4c8dff" };
  function colorOf(s) {
    if (s.state === "done") return COLOR.done;
    if (s.state === "skipped") return COLOR.skipped;
    return s.type === "丈量" ? COLOR.measure : COLOR.visit;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hasXY(p) { return p && typeof p.lat === "number" && typeof p.lon === "number" && isFinite(p.lat) && isFinite(p.lon); }

  // 把經緯度投影到平面（等距圓柱，依平均緯度修正經度），再縮放到 w×h 內
  function project(points, w, h, pad) {
    var pts = points.filter(hasXY);
    if (!pts.length) return [];
    var lat0 = pts.reduce(function (a, p) { return a + p.lat; }, 0) / pts.length;
    var k = Math.cos(lat0 * Math.PI / 180) || 1;
    var xs = pts.map(function (p) { return p.lon * k; }), ys = pts.map(function (p) { return -p.lat; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var spanX = Math.max(maxX - minX, 1e-6), spanY = Math.max(maxY - minY, 1e-6);
    var sx = (w - pad * 2) / spanX, sy = (h - pad * 2) / spanY;
    var s = Math.min(sx, sy);
    if (pts.length === 1 || (maxX - minX < 1e-9 && maxY - minY < 1e-9)) s = 1;
    var offX = (w - (maxX - minX) * s) / 2, offY = (h - (maxY - minY) * s) / 2;
    return pts.map(function (p) { return { ref: p, x: offX + (p.lon * k - minX) * s, y: offY + (-p.lat - minY) * s }; });
  }

  // 同一位置（或幾乎重疊）的點稍微錯開，避免編號互相蓋住
  function spread(list, minDist) {
    var groups = [];
    list.forEach(function (p) {
      var g = groups.filter(function (g) { return Math.hypot(g.x - p.x, g.y - p.y) < minDist; })[0];
      if (g) g.items.push(p); else groups.push({ x: p.x, y: p.y, items: [p] });
    });
    groups.forEach(function (g) {
      if (g.items.length < 2) return;
      var r = minDist * 0.75;
      g.items.forEach(function (p, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / g.items.length;
        p.x = g.x + Math.cos(a) * r; p.y = g.y + Math.sin(a) * r;
      });
    });
    return list;
  }

  function arrowAt(x1, y1, x2, y2, t) {
    var x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    var ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    return { x: x, y: y, ang: ang };
  }

  function svgRoute(model, w, h, selectedId) {
    var nodes = [];
    if (hasXY(model.origin)) nodes.push({ lat: model.origin.lat, lon: model.origin.lon, kind: "origin" });
    model.stops.forEach(function (s) { if (hasXY(s)) nodes.push({ lat: s.lat, lon: s.lon, kind: "stop", s: s }); });
    var placed = spread(project(nodes, w, h, 34), 30);
    var out = [];
    out.push('<svg class="dm-svg" viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="100%" role="img" aria-label="當日離線路線圖" xmlns="http://www.w3.org/2000/svg">');
    out.push('<defs><pattern id="dmGrid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="1"/></pattern></defs>');
    out.push('<rect width="' + w + '" height="' + h + '" fill="#0f131b"/><rect width="' + w + '" height="' + h + '" fill="url(#dmGrid)"/>');
    // 路線：起點 → 1 → 2 …（略過沒有座標的點）
    for (var i = 1; i < placed.length; i++) {
      var a = placed[i - 1], b = placed[i];
      var doneSeg = b.ref.kind === "stop" && b.ref.s.state === "done";
      out.push('<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + (doneSeg ? "#5d7f6c" : COLOR.line) + '" stroke-width="3" stroke-dasharray="8 6" stroke-linecap="round"/>');
      var len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > 46) {
        var ar = arrowAt(a.x, a.y, b.x, b.y, 0.55);
        out.push('<path d="M-6 -5 L6 0 L-6 5 Z" fill="' + (doneSeg ? "#8fb59e" : "#9cc2ff") + '" transform="translate(' + ar.x.toFixed(1) + ' ' + ar.y.toFixed(1) + ') rotate(' + ar.ang.toFixed(1) + ')"/>');
      }
    }
    placed.forEach(function (p) {
      var x = p.x.toFixed(1), y = p.y.toFixed(1);
      if (p.ref.kind === "origin") {
        out.push('<g class="dm-origin"><circle cx="' + x + '" cy="' + y + '" r="6" fill="' + COLOR.origin + '" stroke="#fff" stroke-width="2"/>');
        out.push('<path d="M' + (p.x + 7).toFixed(1) + ' ' + (p.y - 26).toFixed(1) + ' v22" stroke="#bff0d2" stroke-width="2.5"/>');
        out.push('<path d="M' + (p.x + 8).toFixed(1) + ' ' + (p.y - 26).toFixed(1) + ' l16 6 l-16 6 z" fill="' + COLOR.origin + '"/>');
        out.push('<g transform="translate(' + (p.x - 13).toFixed(1) + ' ' + (p.y - 50).toFixed(1) + ')"><rect x="0" y="0" rx="9" width="40" height="19" fill="#143024" stroke="rgba(47,191,113,.6)"/><text x="20" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="#bff0d2">起點</text></g></g>');
      } else {
        var s = p.ref.s, col = colorOf(s), sel = s.id === selectedId;
        out.push('<g class="dm-mk" data-id="' + esc(s.id) + '" tabindex="0" role="button" aria-label="第 ' + s.n + ' 站 ' + esc(s.name) + '" style="cursor:pointer">');
        if (sel) out.push('<circle cx="' + x + '" cy="' + y + '" r="21" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/>');
        out.push('<circle cx="' + x + '" cy="' + y + '" r="15" fill="' + col + '" stroke="#0b0d12" stroke-width="2.5"/>');
        out.push('<text x="' + x + '" y="' + (p.y + 5).toFixed(1) + '" text-anchor="middle" font-size="' + (s.n >= 10 ? 12 : 14) + '" font-weight="800" fill="#0b0d12" pointer-events="none">' + s.n + '</text></g>');
      }
    });
    if (!placed.length) out.push('<text x="' + (w / 2) + '" y="' + (h / 2) + '" text-anchor="middle" fill="#a3a8b3" font-size="14">今日各站沒有可用座標</text>');
    out.push('</svg>');
    return out.join("");
  }

  function create(container, options) {
    options = options || {};
    var pref = "auto"; // auto | street | offline
    var mode = "offline";
    var leafletMap = null, layerGroup = null, tileOk = 0, tileErr = 0, tileTimer = null;
    var model = null, selectedId = null, streetFailed = false, destroyed = false, needsRedraw = false;
    var listeners = [];

    container.classList.add("dm-root");
    container.innerHTML = '<div class="dm-leaflet" hidden></div><div class="dm-svgbox" hidden></div><div class="dm-badge"></div>';
    var lbox = container.querySelector(".dm-leaflet");
    var sbox = container.querySelector(".dm-svgbox");
    var badge = container.querySelector(".dm-badge");

    function containerVisible() {
      if (!container) return false;
      var node = container;
      while (node && node !== root.document.body) {
        if (node.classList && node.classList.contains("hidden")) return false;
        if (node.hasAttribute && node.hasAttribute("hidden")) return false;
        node = node.parentNode;
      }
      var w = container.clientWidth, h = container.clientHeight;
      return w > 0 && h > 0;
    }
    function canStreet() {
      return !!(root.L && root.L.map) && root.navigator && root.navigator.onLine !== false && !streetFailed;
    }
    function wantStreet() {
      if (pref === "offline") return false;
      return canStreet();
    }
    function notify() { if (options.onMode) options.onMode({ mode: mode, pref: pref, streetAvailable: canStreet() }); }
    function setBadge() {
      badge.textContent = mode === "street" ? "街道地圖" : "離線路線圖";
      badge.className = "dm-badge " + mode;
    }
    function select(id) {
      selectedId = id;
      draw();
      if (options.onSelect) options.onSelect(id);
    }

    function destroyLeaflet() {
      if (tileTimer) { clearTimeout(tileTimer); tileTimer = null; }
      if (leafletMap) { try { leafletMap.remove(); } catch (e) {} }
      leafletMap = null; layerGroup = null;
      lbox.innerHTML = "";
    }

    function markerHtml(s) {
      var sel = s.id === selectedId ? " sel" : "";
      return '<div class="dm-pin' + sel + '" style="background:' + colorOf(s) + '">' + s.n + '</div>';
    }


    // 同點錯開改用固定地面距離（約 35 公尺），不依當下 zoom 的像素換算，避免 zoom 0 時跨海大圓圈
    var JITTER_DEG = 0.00032;
    var NEAR_M = 25;
    function metersBetween(a, b) {
      var R = 6371000, toRad = Math.PI / 180;
      var dLat = (b.lat - a.lat) * toRad, dLon = (b.lon - a.lon) * toRad;
      var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
    }
    function displayLatLngs() {
      var out = {};
      var items = [];
      model.stops.forEach(function (s) { if (hasXY(s)) items.push({ id: s.id, lat: s.lat, lon: s.lon }); });
      var used = {};
      items.forEach(function (p, i) {
        if (used[p.id]) return;
        var group = [p];
        for (var j = i + 1; j < items.length; j++) {
          if (!used[items[j].id] && metersBetween(p, items[j]) < NEAR_M) group.push(items[j]);
        }
        if (group.length < 2) { out[p.id] = null; used[p.id] = 1; return; }
        var lat0 = group.reduce(function (a, x) { return a + x.lat; }, 0) / group.length;
        var lon0 = group.reduce(function (a, x) { return a + x.lon; }, 0) / group.length;
        var dLat = JITTER_DEG, dLon = JITTER_DEG / (Math.cos(lat0 * Math.PI / 180) || 1);
        group.forEach(function (g, k) {
          var a = -Math.PI / 2 + k * 2 * Math.PI / group.length;
          out[g.id] = [lat0 + Math.sin(a) * dLat, lon0 + Math.cos(a) * dLon];
          used[g.id] = 1;
        });
      });
      return out;
    }

    function drawStreet() {
      var L = root.L;
      if (!containerVisible()) { needsRedraw = true; return; }
      lbox.hidden = false; sbox.hidden = true;
      if (lbox.clientWidth === 0 || lbox.clientHeight === 0) { needsRedraw = true; return; }
      if (!leafletMap) {
        leafletMap = L.map(lbox, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: true });
        tileOk = 0; tileErr = 0;
        var tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
          crossOrigin: false
        });
        tiles.on("tileload", function () { tileOk++; if (tileTimer) { clearTimeout(tileTimer); tileTimer = null; } });
        tiles.on("tileerror", function () {
          tileErr++;
          if (tileOk === 0 && tileErr >= 2) fallbackFromTiles();
        });
        tiles.addTo(leafletMap);
        tileTimer = setTimeout(function () { if (tileOk === 0) fallbackFromTiles(); }, 7000);
        layerGroup = L.layerGroup().addTo(leafletMap);
      } else {
        layerGroup.clearLayers();
      }
      var L2 = L, bounds = [];
      var seq = [];
      if (hasXY(model.origin)) {
        seq.push([model.origin.lat, model.origin.lon]);
        bounds.push([model.origin.lat, model.origin.lon]);
        L2.marker([model.origin.lat, model.origin.lon], { interactive: false, keyboard: false, icon: L2.divIcon({ className: "dm-divicon", html: '<div class="dm-flag"><span class="dot"></span><span class="pole"></span><span class="tri"></span><span class="lbl">起點</span></div>', iconSize: [12, 12], iconAnchor: [6, 6] }) }).addTo(layerGroup);
      }
      var pre = [];
      if (hasXY(model.origin)) pre.push([model.origin.lat, model.origin.lon]);
      model.stops.forEach(function (s) { if (hasXY(s)) pre.push([s.lat, s.lon]); });
      leafletMap.invalidateSize(false);
      if (leafletMap.getSize().x <= 0 || leafletMap.getSize().y <= 0) { needsRedraw = true; return; }
      if (pre.length) leafletMap.fitBounds(L.latLngBounds(pre).pad(0.22), { maxZoom: 16, animate: false });
      var disp = displayLatLngs();
      model.stops.forEach(function (s) {
        if (!hasXY(s)) return;
        var ll = disp[s.id] || [s.lat, s.lon];
        seq.push(ll); bounds.push([s.lat, s.lon]);
        var m = L2.marker(ll, { icon: L2.divIcon({ className: "dm-divicon", html: markerHtml(s), iconSize: [32, 32], iconAnchor: [16, 16] }), keyboard: true, title: "第 " + s.n + " 站" });
        m.on("click", function () { select(s.id); });
        m.addTo(layerGroup);
      });
      for (var i = 1; i < seq.length; i++) {
        var a = seq[i - 1], b = seq[i];
        L2.polyline([a, b], { color: COLOR.line, weight: 4, opacity: .9, dashArray: "9 7" }).addTo(layerGroup);
        if (a[0] !== b[0] || a[1] !== b[1]) {
          var p1 = leafletMap.project(L2.latLng(a), 18), p2 = leafletMap.project(L2.latLng(b), 18);
          var ang = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
          var mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          L2.marker(mid, { interactive: false, keyboard: false, icon: L2.divIcon({ className: "dm-divicon", html: '<div class="dm-arrow" style="transform:rotate(' + ang.toFixed(1) + 'deg)"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) }).addTo(layerGroup);
        }
      }
      if (bounds.length) leafletMap.fitBounds(L2.latLngBounds(bounds).pad(0.18), { maxZoom: 16, padding: [28, 28], animate: false });
      else leafletMap.setView([23.8, 121], 7, { animate: false });
      needsRedraw = false;
    }

    function fallbackFromTiles() {
      if (destroyed || mode !== "street") return;
      streetFailed = true;
      mode = "offline";
      destroyLeaflet();
      drawSvg();
      setBadge(); notify();
    }

    function drawSvg() {
      lbox.hidden = true; sbox.hidden = false;
      var w = Math.max(280, container.clientWidth || 340), h = Math.max(240, container.clientHeight || 320);
      sbox.innerHTML = svgRoute(model, w, h, selectedId);
      sbox.querySelectorAll(".dm-mk").forEach(function (g) {
        g.addEventListener("click", function () { select(g.getAttribute("data-id")); });
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(g.getAttribute("data-id")); } });
      });
    }

    function draw() {
      if (!model || destroyed) return;
      if (!containerVisible()) { needsRedraw = true; return; }
      if (wantStreet()) {
        mode = "street";
        try { drawStreet(); } catch (e) { streetFailed = true; mode = "offline"; destroyLeaflet(); drawSvg(); }
      } else {
        mode = "offline";
        destroyLeaflet();
        drawSvg();
      }
      setBadge(); notify();
    }

    function onResize() {
      if (!containerVisible()) { needsRedraw = true; return; }
      if (model && mode === "offline") drawSvg();
      else if (leafletMap) { leafletMap.invalidateSize(false); draw(); }
      else draw();
    }
    function onOnline() { streetFailed = false; draw(); }
    function onOffline() { draw(); }
    root.addEventListener("resize", onResize);
    var ro = null;
    if (root.ResizeObserver) { var lastW = 0, lastH = 0; ro = new ResizeObserver(function () { var w = container.clientWidth, h = container.clientHeight; if (w && h && (w !== lastW || h !== lastH)) { lastW = w; lastH = h; if (leafletMap) leafletMap.invalidateSize(false); onResize(); } }); ro.observe(container); }
    root.addEventListener("online", onOnline);
    root.addEventListener("offline", onOffline);
    listeners.push(["resize", onResize], ["online", onOnline], ["offline", onOffline]);

    return {
      update: function (m, sel) { model = m; if (sel !== undefined) selectedId = sel; if (selectedId && !m.stops.some(function (s) { return s.id === selectedId; })) selectedId = null; draw(); },
      setPref: function (p) { pref = p === "street" || p === "offline" ? p : "auto"; if (pref === "street") streetFailed = false; draw(); },
      getPref: function () { return pref; },
      getMode: function () { return mode; },
      select: function (id, silent) { selectedId = id; draw(); if (!silent && options.onSelect) options.onSelect(id); },
      getSelected: function () { return selectedId; },
      refresh: draw,
      onVisible: function () {
        if (!model || destroyed) return;
        if (!containerVisible()) { needsRedraw = true; return; }
        if (leafletMap) leafletMap.invalidateSize(false);
        if (leafletMap && (leafletMap.getSize().x <= 0 || leafletMap.getSize().y <= 0)) { needsRedraw = true; return; }
        draw();
      },
      needsRedraw: function () { return needsRedraw; },
      getDebug: function () {
        var zoom = leafletMap ? leafletMap.getZoom() : null;
        var size = leafletMap ? leafletMap.getSize() : { x: container.clientWidth, y: container.clientHeight };
        var marks = [];
        if (model) model.stops.forEach(function (s) { if (hasXY(s)) marks.push({ id: s.id, lat: s.lat, lon: s.lon }); });
        return { zoom: zoom, width: size.x, height: size.y, mode: mode, visible: containerVisible(), marks: marks, needsRedraw: needsRedraw };
      },
      destroy: function () { destroyed = true; destroyLeaflet(); listeners.forEach(function (l) { root.removeEventListener(l[0], l[1]); }); }
    };
  }

  root.VisitDayMap = { create: create, svgRoute: svgRoute, project: project, colorOf: colorOf, COLORS: COLOR };
})(typeof window !== "undefined" ? window : globalThis);
