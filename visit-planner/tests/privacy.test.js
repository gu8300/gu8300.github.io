/* 隱私掃描：visit-planner 原始碼不得含真實客戶個資或預填私人出發地址。全部以合成規則檢查。 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const files = [];
function walk(dir) {
  fs.readdirSync(dir).forEach((name) => {
    if (name === "vendor" || name === "tests" || name === "road_intersections.json") return;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(js|html|webmanifest|css|txt|svg)$/.test(name)) files.push(p);
  });
}
walk(root);

const text = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
const engine = fs.readFileSync(path.join(root, "engine.js"), "utf8");

assert.ok(/address:\s*""/.test(engine), "預設出發點地址必須空白");
assert.ok(!/DEFAULT_ORIGINS[\s\S]{0,400}address:\s*"[^"]+"/.test(engine), "預設出發點不可預填地址");

const phones = text.match(/09\d{8}/g) || [];
assert.deepStrictEqual(phones, [], "原始碼不可出現手機號碼");

const emails = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
assert.deepStrictEqual(emails, [], "原始碼不可出現電子郵件");

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
["JSON", "localStorage", "snapshot", "_origins", "快照"].forEach((term) => {
  assert.ok(visible.indexOf(term) < 0, "畫面文字不可出現「" + term + "」");
});
assert.ok(visible.indexOf("匯入名單或備份檔") >= 0);
assert.ok(visible.indexOf("匯出備份檔") >= 0);
assert.ok(visible.indexOf("更多設定") >= 0);
assert.ok(visible.indexOf("復原到先前版本") >= 0);

console.log("ok  privacy scan (" + files.length + " files)");
