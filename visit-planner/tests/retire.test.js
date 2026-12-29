#!/usr/bin/env node
/* Headless retirement check: install the archived PWA, then serve the tombstone + kill-switch. */
"use strict";
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const assert = require("assert");

const repoRoot = path.join(__dirname, "..", "..");
const retiredRoot = path.join(__dirname, "..");
const PRE_SHA = process.env.VISIT_PLANNER_PRE_SHA || "fea91fa39f3346e5e7e2be07457eb1ad6d288f87";
const ARTIFACT_DIR = process.env.VISIT_PLANNER_ARTIFACT_DIR || "/opt/cursor/artifacts";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

function chromePath() {
  return ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/local/bin/google-chrome"].find((p) => fs.existsSync(p));
}

function loadPuppeteer() {
  const tries = ["puppeteer-core", "/tmp/vp-retire-test/node_modules/puppeteer-core", "/tmp/vp-test-deps/node_modules/puppeteer-core"];
  for (const name of tries) {
    try { return require(name); } catch (e) {}
  }
  return null;
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const from = path.join(src, name);
    const to = path.join(dest, name);
    if (fs.statSync(from).isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

function extractOldSite(dest) {
  fs.mkdirSync(dest, { recursive: true });
  const archive = spawnSync("git", ["archive", PRE_SHA, "visit-planner"], { cwd: repoRoot, maxBuffer: 50 * 1024 * 1024 });
  if (archive.status) throw new Error("git archive failed: " + (archive.stderr || archive.stdout));
  const tar = spawnSync("tar", ["-x", "-C", dest], { input: archive.stdout, maxBuffer: 50 * 1024 * 1024 });
  if (tar.status) throw new Error("tar extract failed: " + tar.stderr);
}

function startServer(getRoot) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const root = getRoot();
      let p = decodeURIComponent((req.url || "/").split("?")[0]);
      if (p === "/visit-planner") {
        res.writeHead(302, { Location: "/visit-planner/" });
        res.end();
        return;
      }
      if (p.endsWith("/")) p += "index.html";
      const fp = path.normalize(path.join(root, p));
      if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end("not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": mime[path.extname(fp)] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

async function snapshot(page) {
  return page.evaluate(async () => {
    const regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
    const cacheNames = window.caches ? await caches.keys() : [];
    const cacheEntries = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      cacheEntries.push({ name, urls: reqs.map((r) => r.url) });
    }
    return {
      text: (document.body && document.body.innerText || "").trim(),
      title: document.title,
      scripts: Array.prototype.map.call(document.scripts, (s) => s.src || "inline"),
      controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      registrations: regs.map((r) => ({ scope: r.scope, script: r.active && r.active.scriptURL })),
      cacheNames,
      cacheEntries,
      localStorage: {
        state: localStorage.getItem("visitPlannerPWA.v1"),
        snapshots: localStorage.getItem("visitPlannerPWA.snapshots")
      }
    };
  });
}

async function waitFor(page, predicate, timeoutMs, label) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = await snapshot(page);
    if (predicate(last)) return last;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(label + " timed out: " + JSON.stringify(last, null, 2));
}

(async () => {
  const chrome = chromePath();
  if (!chrome) throw new Error("找不到 Chrome");
  const puppeteer = loadPuppeteer();
  if (!puppeteer) throw new Error("找不到 puppeteer-core；請先安裝到 /tmp/vp-retire-test");

  const work = fs.mkdtempSync(path.join(os.tmpdir(), "vp-retire-"));
  const oldRoot = path.join(work, "old");
  const newRoot = path.join(work, "new");
  extractOldSite(oldRoot);
  fs.mkdirSync(path.join(newRoot, "visit-planner"), { recursive: true });
  copyDir(retiredRoot, path.join(newRoot, "visit-planner"));

  let serving = "old";
  const srv = await startServer(() => (serving === "old" ? oldRoot : newRoot));
  const port = srv.address().port;
  const origin = "http://127.0.0.1:" + port;
  const appUrl = origin + "/visit-planner/";

  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "vp-retire-chrome-"));
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    userDataDir: userDir,
    args: ["--no-sandbox", "--disable-gpu", "--window-size=390,844"]
  });

  const results = { preSha: PRE_SHA, origin, steps: [] };
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.goto(appUrl, { waitUntil: "networkidle0", timeout: 30000 });

    const installed = await waitFor(page, (s) => {
      return s.registrations.length === 1
        && s.controller
        && s.cacheNames.some((n) => n.indexOf("visit-planner-") === 0)
        && /外訪排程/.test(s.text);
    }, 15000, "old PWA install");
    results.steps.push({ name: "installed-old-pwa", snapshot: installed });

    await page.evaluate(() => {
      localStorage.setItem("visitPlannerPWA.v1", JSON.stringify({ clients: [{ id: "keep-me", name: "測試客戶" }] }));
      localStorage.setItem("visitPlannerPWA.snapshots", JSON.stringify([{ id: "snap-keep", clientCount: 1 }]));
    });

    serving = "new";
    await page.goto(appUrl, { waitUntil: "networkidle0", timeout: 30000 });
    await page.evaluate(async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(function () {})));
    });

    const retired = await waitFor(page, (s) => {
      return s.text === "已改用 iOS App"
        && s.registrations.length === 0
        && s.cacheNames.length === 0
        && !s.controller;
    }, 20000, "kill-switch");
    results.steps.push({ name: "after-kill-switch", snapshot: retired });

    assert.strictEqual(retired.text, "已改用 iOS App");
    assert.deepStrictEqual(retired.registrations, []);
    assert.deepStrictEqual(retired.cacheNames, []);
    assert.strictEqual(retired.controller, false);
    assert.ok(retired.localStorage.state && retired.localStorage.state.indexOf("keep-me") >= 0, "tombstone must not wipe localStorage customer data");
    assert.ok(retired.localStorage.snapshots && retired.localStorage.snapshots.indexOf("snap-keep") >= 0, "tombstone must not wipe snapshot localStorage");
    assert.ok(!retired.scripts.some((src) => /admin\.js|engine\.js|map\.js|leaflet/.test(src)), "tombstone must not load old JS");

    const swRes = await page.evaluate(async (url) => {
      const r = await fetch(url, { cache: "no-store" });
      return { status: r.status, body: await r.text() };
    }, origin + "/visit-planner/sw.js");
    assert.strictEqual(swRes.status, 200);
    assert.ok(swRes.body.indexOf("Kill-switch") >= 0);
    assert.ok(swRes.body.indexOf("visit-planner-v7") < 0);

    for (const sub of ["index.html", "manifest.webmanifest", "engine.js", "admin.js", "map.js"]) {
      const res = await page.evaluate(async (url) => {
        const r = await fetch(url, { cache: "no-store" });
        return { status: r.status, type: r.headers.get("content-type"), body: await r.text() };
      }, origin + "/visit-planner/" + sub);
      if (sub === "index.html") {
        assert.strictEqual(res.status, 200);
        assert.ok(res.body.indexOf("已改用 iOS App") >= 0);
        assert.ok(res.body.indexOf("admin.js") < 0);
      } else {
        assert.strictEqual(res.status, 404, sub + " should no longer be served");
      }
    }

    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
    const shot = path.join(ARTIFACT_DIR, "visit-planner-retired.png");
    await page.screenshot({ path: shot, fullPage: true });
    results.screenshot = shot;
    results.ok = true;
    const report = path.join(ARTIFACT_DIR, "visit-planner-retire-test.json");
    fs.writeFileSync(report, JSON.stringify(results, null, 2));
    console.log(JSON.stringify({
      ok: true,
      preSha: PRE_SHA,
      installedCaches: installed.cacheNames,
      installedRegistrations: installed.registrations,
      afterText: retired.text,
      afterRegistrations: retired.registrations,
      afterCaches: retired.cacheNames,
      localStoragePreserved: true,
      screenshot: shot,
      report
    }, null, 2));
  } finally {
    await browser.close();
    srv.close();
  }
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
