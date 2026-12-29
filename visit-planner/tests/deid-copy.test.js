/* 去識別複製／分享閘門：檢查失敗不可寫入剪貼簿、不可呼叫分享；通過則複製原文。全部合成資料。 */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const assert = require("assert");

const root = path.join(__dirname, "..");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
const artifactDir = process.env.DEID_ARTIFACT_DIR || "/opt/cursor/artifacts";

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

async function cdpFactory(wsUrl) {
  const WebSocket = (await import("ws")).default;
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });
  let id = 0;
  const pending = new Map();
  ws.on("message", (buf) => {
    const msg = JSON.parse(buf.toString());
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  return {
    send: async (method, params) => {
      const n = ++id;
      const reply = await new Promise((resolve) => { pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
      if (reply.error) throw new Error(method + " " + JSON.stringify(reply.error));
      return reply.result;
    },
    close: () => ws.close()
  };
}

function installSpiesScript() {
  return `(() => {
    window.__clip = "SENTINEL_CLIPBOARD";
    window.__clipWrites = [];
    window.__shareCalls = [];
    window.__execCopies = 0;
    const clip = navigator.clipboard || {};
    clip.writeText = async (t) => { window.__clipWrites.push(String(t)); window.__clip = String(t); };
    clip.readText = async () => window.__clip;
    navigator.clipboard = clip;
    navigator.share = async (data) => { window.__shareCalls.push(data); };
    navigator.canShare = () => true;
    const orig = document.execCommand.bind(document);
    document.execCommand = function(cmd) {
      if (String(cmd).toLowerCase() === "copy") {
        window.__execCopies += 1;
        window.__clip = (document.getElementById("deidText") || {}).value || window.__clip;
        window.__clipWrites.push(window.__clip);
      }
      try { return orig(cmd); } catch (e) { return false; }
    };
  })()`;
}

async function withPage(run) {
  const chrome = chromePath();
  if (!chrome) throw new Error("找不到 Chrome");
  let puppeteer;
  try { puppeteer = require("puppeteer-core"); } catch (e) {
    try { puppeteer = require("/tmp/vp-test-deps/node_modules/puppeteer-core"); } catch (e2) { puppeteer = null; }
  }
  const srv = await startServer();
  const port = srv.address().port;
  const url = "http://127.0.0.1:" + port + "/index.html";
  fs.mkdirSync(artifactDir, { recursive: true });

  if (puppeteer) {
    const browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--no-sandbox", "--disable-gpu", "--window-size=390,844"] });
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.evaluateOnNewDocument(() => {
      window.__clip = "SENTINEL_CLIPBOARD";
      window.__clipWrites = [];
      window.__shareCalls = [];
      window.__execCopies = 0;
      const clip = navigator.clipboard || {};
      clip.writeText = async (t) => { window.__clipWrites.push(String(t)); window.__clip = String(t); };
      clip.readText = async () => window.__clip;
      navigator.clipboard = clip;
      navigator.share = async (data) => { window.__shareCalls.push(data); };
      navigator.canShare = () => true;
      const orig = document.execCommand.bind(document);
      document.execCommand = function(cmd) {
        if (String(cmd).toLowerCase() === "copy") {
          window.__execCopies += 1;
          window.__clip = (document.getElementById("deidText") || {}).value || window.__clip;
          window.__clipWrites.push(window.__clip);
        }
        try { return orig(cmd); } catch (e) { return false; }
      };
    });
    await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
    await run({
      evaluate: (fn, arg) => page.evaluate(fn, arg),
      screenshot: async (name) => { await page.screenshot({ path: path.join(artifactDir, name), fullPage: false }); }
    });
    await browser.close();
  } else {
    const userDir = fs.mkdtempSync("/tmp/vp-deid-chrome-");
    const proc = spawn(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--remote-debugging-port=9224", "--user-data-dir=" + userDir, "about:blank"], { stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 800));
    const tabs = await fetch("http://127.0.0.1:9224/json").then((r) => r.json());
    const pageTab = tabs.find((t) => t.type === "page") || tabs[0];
    const cdp = await cdpFactory(pageTab.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: installSpiesScript() });
    await cdp.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 1800));
    await run({
      evaluate: async (fn, arg) => {
        const expr = "(" + fn.toString() + ")(" + JSON.stringify(arg === undefined ? null : arg) + ")";
        const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || "evaluate failed");
        return r.result.value;
      },
      screenshot: async (name) => {
        const shot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        fs.writeFileSync(path.join(artifactDir, name), Buffer.from(shot.data, "base64"));
      }
    });
    cdp.close();
    proc.kill("SIGKILL");
  }
  srv.close();
}

async function openDeidPanel(page) {
  await page.evaluate(() => {
    document.querySelector('nav button[data-tab="data"]').click();
    document.querySelectorAll("#tab-data details").forEach((d) => { d.open = true; });
  });
  await new Promise((r) => setTimeout(r, 250));
}

async function seedState(page, kind) {
  await page.evaluate((mode) => {
    const E = VisitEngine;
    if (!E.__origRefreshPlaces) E.__origRefreshPlaces = E.refreshPlaces;
    E.refreshPlaces = E.__origRefreshPlaces;
    const state = E.defaultState();
    state.origins[0].address = "桃園市桃園區合成出發路";
    state.origins[0].lat = 24.9937;
    state.origins[0].lon = 121.3010;
    state.origins[0].region = "桃園";
    if (mode === "fail-name") {
      const c = E.newClient(state, { name: "外勤人員", phone: "0900000012", address: "桃園市桃園區合成路12號", type: "拜訪", anon: "C012" });
      state.clients.push(c);
    } else if (mode === "fail-house") {
      const c = E.newClient(state, { name: "合成乙", phone: "0900000013", address: "桃園市桃園區合成路13號", type: "拜訪", anon: "C013" });
      c.place = { label: "桃園區合成路13號", kind: "road", lat: 24.99, lon: 121.30, for: c.address };
      state.clients.push(c);
      E.refreshPlaces = function () { return { intersection: 0, hundred: 0, road: 1 }; };
    } else {
      const c = E.newClient(state, { name: "合成甲", phone: "0900000011", address: "桃園市桃園區合成路11號", type: "拜訪", anon: "C011" });
      state.clients.push(c);
    }
    VisitApp.setState(state);
    window.__clip = "SENTINEL_CLIPBOARD";
    window.__clipWrites = [];
    window.__shareCalls = [];
    window.__execCopies = 0;
  }, kind);
}

(async () => {
  await withPage(async (page) => {
    await page.evaluate(async () => {
      const start = Date.now();
      while ((!window.VisitEngine || !window.VisitApp) && Date.now() - start < 8000) {
        await new Promise((r) => setTimeout(r, 50));
      }
    });
    await openDeidPanel(page);

    await seedState(page, "fail-name");
    await page.evaluate(() => { document.getElementById("deidCopy").click(); });
    await new Promise((r) => setTimeout(r, 300));
    const failName = await page.evaluate(async () => {
      const leaked = VisitEngine.deidentifiedList(VisitApp.state, { originId: "ty", scope: VisitApp.state.settings.originId ? "region" : "region" });
      const shareTried = await VisitApp.emitDeidentifiedText(leaked.text, "share");
      const copyTried = await VisitApp.emitDeidentifiedText(leaked.text, "copy");
      return {
        clip: window.__clip,
        writes: window.__clipWrites.slice(),
        shares: window.__shareCalls.slice(),
        execCopies: window.__execCopies,
        shareTried: shareTried,
        copyTried: copyTried,
        msg: document.getElementById("deidMsg").textContent,
        taHidden: document.getElementById("deidText").classList.contains("hidden"),
        taValue: document.getElementById("deidText").value,
        anon: VisitApp.state.clients[0].anon
      };
    });
    assert.strictEqual(failName.clip, "SENTINEL_CLIPBOARD", "姓名檢查失敗時剪貼簿不可被改寫");
    assert.deepStrictEqual(failName.writes, [], "姓名檢查失敗時不可呼叫 clipboard.writeText");
    assert.strictEqual(failName.execCopies, 0, "姓名檢查失敗時不可走 execCommand copy");
    assert.deepStrictEqual(failName.shares, [], "姓名檢查失敗時不可呼叫 Web Share");
    assert.strictEqual(failName.shareTried, false, "姓名檢查失敗時分享閘門應拒絕");
    assert.strictEqual(failName.copyTried, false, "姓名檢查失敗時複製閘門應拒絕");
    assert.ok(failName.msg.indexOf("去識別檢查未通過") >= 0, "應顯示檢查未通過");
    assert.ok(failName.msg.indexOf("姓名檢查未通過") >= 0, "應指出姓名檢查失敗");
    assert.ok(failName.msg.indexOf(failName.anon) >= 0, "應指出失敗代號");
    assert.ok(failName.msg.indexOf("外勤人員") < 0, "錯誤訊息不可回傳姓名");
    assert.ok(failName.msg.indexOf("0900000012") < 0, "錯誤訊息不可回傳電話");
    assert.ok(failName.taHidden, "失敗時不可展開可複製文字框");
    assert.strictEqual(failName.taValue, "", "失敗時文字框應清空");
    await new Promise((r) => setTimeout(r, 2800));
    await page.evaluate(() => { document.getElementById("deidCopy").scrollIntoView({ block: "start" }); window.scrollBy(0, -12); });
    await page.screenshot("deid_fail_name_panel.png");
    console.log("ok  deid copy blocked on name leak");

    await seedState(page, "fail-house");
    await page.evaluate(() => { document.getElementById("deidCopy").click(); });
    await new Promise((r) => setTimeout(r, 300));
    const failHouse = await page.evaluate(async () => {
      const leaked = VisitEngine.deidentifiedList(VisitApp.state, { originId: "ty", scope: "region" });
      await VisitApp.emitDeidentifiedText(leaked.text, "share");
      return {
        clip: window.__clip,
        writes: window.__clipWrites.slice(),
        shares: window.__shareCalls.slice(),
        msg: document.getElementById("deidMsg").textContent
      };
    });
    assert.strictEqual(failHouse.clip, "SENTINEL_CLIPBOARD", "門牌檢查失敗時剪貼簿不可被改寫");
    assert.deepStrictEqual(failHouse.writes, [], "門牌檢查失敗時不可寫入剪貼簿");
    assert.deepStrictEqual(failHouse.shares, [], "門牌檢查失敗時不可呼叫分享");
    assert.ok(/門牌(數字|細節)檢查未通過/.test(failHouse.msg), "應指出門牌檢查失敗，實際：" + failHouse.msg);
    assert.ok(failHouse.msg.indexOf("13號") < 0, "錯誤訊息不可回傳門牌");
    assert.ok(failHouse.msg.indexOf("0900000013") < 0, "錯誤訊息不可回傳電話");
    await new Promise((r) => setTimeout(r, 2800));
    await page.evaluate(() => { document.getElementById("deidCopy").scrollIntoView({ block: "start" }); window.scrollBy(0, -12); });
    await page.screenshot("deid_fail_house_panel.png");
    console.log("ok  deid copy blocked on house-number leak");

    await seedState(page, "pass");
    const expected = await page.evaluate(() => VisitEngine.deidentifiedList(VisitApp.state, { originId: "ty", scope: "region" }));
    assert.deepStrictEqual(expected.leaks, [], "通過案例不應有 leak");
    await page.evaluate(() => { document.getElementById("deidCopy").click(); });
    await new Promise((r) => setTimeout(r, 300));
    const pass = await page.evaluate(async (text) => {
      const shareOk = await VisitApp.emitDeidentifiedText(text, "share");
      return {
        clip: window.__clip,
        writes: window.__clipWrites.slice(),
        shares: window.__shareCalls.slice(),
        shareOk: shareOk,
        msg: document.getElementById("deidMsg").textContent,
        taHidden: document.getElementById("deidText").classList.contains("hidden"),
        taValue: document.getElementById("deidText").value
      };
    }, expected.text);
    assert.strictEqual(pass.clip, expected.text, "檢查通過時剪貼簿應為去識別清單原文");
    assert.ok(pass.writes.indexOf(expected.text) >= 0, "檢查通過時應寫入剪貼簿");
    assert.ok(pass.msg.indexOf("檢查無姓名、電話、門牌") >= 0, "通過時應顯示成功訊息");
    assert.ok(!pass.taHidden, "通過時應顯示清單文字");
    assert.strictEqual(pass.taValue, expected.text);
    assert.strictEqual(pass.shareOk, true, "檢查通過時分享閘門應放行");
    assert.strictEqual(pass.shares.length, 1, "檢查通過時應呼叫 Web Share");
    assert.strictEqual(pass.shares[0].text, expected.text, "分享內容應為去識別清單原文");
    assert.ok(pass.clip.indexOf("合成甲") < 0 && pass.clip.indexOf("0900000011") < 0 && pass.clip.indexOf("11號") < 0, "複製內容不可含合成個資");
    await new Promise((r) => setTimeout(r, 2800));
    await page.evaluate(() => { document.getElementById("deidCopy").scrollIntoView({ block: "start" }); window.scrollBy(0, -12); });
    await page.screenshot("deid_pass_copy_panel.png");
    console.log("ok  deid copy and share allowed when check passes");
  });
  console.log("ok  deid copy/share gate");
})().catch((e) => { console.error(e); process.exit(1); });
