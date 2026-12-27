/* Headless 回歸：切換分頁後 Leaflet zoom 不可為 0，8 站座標跨距須合理。全部合成資料。 */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const assert = require("assert");

const root = path.join(__dirname, "..");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent((req.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      const fp = path.join(root, p);
      if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end("no"); return; }
      res.writeHead(200, { "Content-Type": mime[path.extname(fp)] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

function chromePath() {
  return ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/local/bin/google-chrome"].find((p) => fs.existsSync(p));
}

async function cdp(wsUrl, method, params) {
  const WebSocket = (await import("ws")).default;
  if (!cdp.ws) {
    cdp.ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { cdp.ws.once("open", res); cdp.ws.once("error", rej); });
    cdp.id = 0;
    cdp.pending = new Map();
    cdp.ws.on("message", (buf) => {
      const msg = JSON.parse(buf.toString());
      if (msg.id && cdp.pending.has(msg.id)) { cdp.pending.get(msg.id)(msg); cdp.pending.delete(msg.id); }
    });
  }
  const id = ++cdp.id;
  const payload = JSON.stringify({ id, method, params: params || {} });
  const reply = await new Promise((resolve) => { cdp.pending.set(id, resolve); cdp.ws.send(payload); });
  if (reply.error) throw new Error(method + " " + JSON.stringify(reply.error));
  return reply.result;
}

(async () => {
  const chrome = chromePath();
  if (!chrome) throw new Error("找不到 Chrome");
  let puppeteer;
  try { puppeteer = require("puppeteer-core"); } catch (e) {
    try { puppeteer = require("/tmp/vp-test-deps/node_modules/puppeteer-core"); } catch (e2) { puppeteer = null; }
  }
  const srv = await startServer();
  const port = srv.address().port;
  const url = "http://127.0.0.1:" + port + "/index.html";

  if (puppeteer) {
    const browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--no-sandbox", "--disable-gpu", "--window-size=390,844"] });
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
    await runPage(page);
    await browser.close();
  } else {
    const userDir = fs.mkdtempSync("/tmp/vp-chrome-");
    const proc = spawn(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--remote-debugging-port=9223", "--user-data-dir=" + userDir, "about:blank"], { stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 800));
    const tabs = await fetch("http://127.0.0.1:9223/json").then((r) => r.json());
    const pageTab = tabs.find((t) => t.type === "page") || tabs[0];
    await cdp(pageTab.webSocketDebuggerUrl, "Page.enable");
    await cdp(pageTab.webSocketDebuggerUrl, "Runtime.enable");
    await cdp(pageTab.webSocketDebuggerUrl, "Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp(pageTab.webSocketDebuggerUrl, "Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 1500));
    const page = {
      evaluate: async (fn, arg) => {
        const expr = "(" + fn.toString() + ")(" + JSON.stringify(arg === undefined ? null : arg) + ")";
        const r = await cdp(pageTab.webSocketDebuggerUrl, "Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "evaluate failed");
        return r.result.value;
      }
    };
    await runPage(page);
    proc.kill("SIGKILL");
  }
  srv.close();
  console.log("ok  headless map zoom regression");
})().catch((e) => { console.error(e); process.exit(1); });

async function runPage(page) {
  await page.evaluate(async () => {
    const E = VisitEngine;
    const state = E.defaultState();
    state.origins[0].address = "桃園市桃園區合成出發路";
    state.origins[0].lat = 24.9937;
    state.origins[0].lon = 121.3010;
    const spots = [
      [24.995, 121.302], [24.990, 121.310], [24.986, 121.298], [25.002, 121.305],
      [24.980, 121.315], [25.010, 121.292], [24.972, 121.288], [25.006, 121.318]
    ];
    spots.forEach((ll, i) => {
      const c = E.newClient(state, { name: "合成站" + (i + 1), address: "桃園市桃園區合成路" + (i + 1) + "號", type: i % 2 ? "丈量" : "拜訪" });
      c.place = { label: "合成點", kind: "road", lat: ll[0], lon: ll[1], for: c.address };
      c.selectedForRoute = true;
      state.clients.push(c);
    });
    const extra = E.newClient(state, { name: "合成永和", phone: "0900000099", address: "新北市永和區合成路99號", type: "拜訪" });
    extra.selectedForRoute = true;
    state.clients.push(extra);
    VisitApp.setState(state);
    const r = E.planSelected(VisitApp.state, { originId: "ty", date: E.todayStr() });
    E.applyPlan(VisitApp.state, r.plan);
    VisitApp.render();
  });
  await new Promise((r) => setTimeout(r, 600));
  await page.evaluate(() => { document.querySelector('nav button[data-tab="clients"]').click(); });
  await new Promise((r) => setTimeout(r, 250));
  const clientUi = await page.evaluate(() => {
    const html = document.body.innerHTML;
    return {
      hasDial: html.indexOf("撥號") >= 0 || html.indexOf("tel:") >= 0,
      hasYonghe: html.indexOf("新北市永和區") >= 0,
      listText: (document.getElementById("cliList") || {}).innerText || ""
    };
  });
  assert.ok(!clientUi.hasDial, "畫面不可出現撥號或 tel: 連結");
  assert.ok(clientUi.hasYonghe, "客戶名單應能顯示新北永和地址");
  assert.ok(clientUi.listText.indexOf("0900000099") >= 0, "客戶卡片應以純文字顯示電話");
  await page.evaluate(() => { document.querySelector('nav button[data-tab="data"]').click(); });
  await new Promise((r) => setTimeout(r, 250));
  await page.evaluate(() => { document.querySelector('nav button[data-tab="today"]').click(); });
  await new Promise((r) => setTimeout(r, 700));
  const debug = await page.evaluate(() => {
    const map = VisitApp.getDayMap();
    if (map && map.onVisible) map.onVisible();
    return map ? map.getDebug() : null;
  });
  assert.ok(debug, "地圖除錯資訊存在");
  if (debug.mode === "street") {
    assert.ok(debug.zoom && debug.zoom !== 0, "Leaflet zoom 不可為 0，實際 " + debug.zoom + " debug=" + JSON.stringify(debug));
    assert.ok(debug.width > 0 && debug.height > 0, "地圖容器寬高須大於 0");
  } else {
    assert.ok(debug.width > 0 && debug.height > 0, "離線地圖容器寬高須大於 0");
  }
  const lats = debug.marks.map((m) => m.lat), lons = debug.marks.map((m) => m.lon);
  assert.strictEqual(debug.marks.length, 9);
  const spanLat = Math.max.apply(null, lats) - Math.min.apply(null, lats);
  const spanLon = Math.max.apply(null, lons) - Math.min.apply(null, lons);
  assert.ok(spanLat < 0.4 && spanLon < 0.4, "站點跨距過大，疑似亞洲大圓圈: " + spanLat + "," + spanLon);
  const todayUi = await page.evaluate(() => document.body.innerHTML);
  assert.ok(todayUi.indexOf("撥號") < 0 && todayUi.indexOf("tel:") < 0, "今日路線不可出現撥號");
}
