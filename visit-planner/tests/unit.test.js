/* 外訪排程 v7 單元測試：全部使用虛擬合成資料。 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const rootDir = path.join(__dirname, "..");
const sandbox = {
  console, setTimeout, clearTimeout, TextDecoder, TextEncoder, Blob, Response, DecompressionStream, URL,
  crypto: require("crypto").webcrypto,
  localStorage: (() => {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
      _map: m
    };
  })()
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(rootDir, "admin.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(rootDir, "engine.js"), "utf8"), sandbox);
const A = sandbox.VisitAdmin;
const E = sandbox.VisitEngine;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok  " + name); }
  catch (e) { failed++; console.error("FAIL " + name + "\n    " + (e && e.stack || e)); }
}
async function testAsync(name, fn) {
  try { await fn(); passed++; console.log("ok  " + name); }
  catch (e) { failed++; console.error("FAIL " + name + "\n    " + (e && e.stack || e)); }
}

function synthState() {
  const s = E.defaultState();
  s.origins[0].address = "桃園市桃園區測試路一段";
  s.origins[0].lat = 24.9937; s.origins[0].lon = 121.3010;
  return s;
}
function addClient(state, f) {
  const c = E.newClient(state, f);
  state.clients.push(c);
  return c;
}

test("地址解析：桃園／台中／新北永和", () => {
  assert.deepStrictEqual([A.parseAdmin("桃園市桃園區合成路1號").city, A.parseAdmin("桃園市桃園區合成路1號").district], ["桃園市", "桃園區"]);
  assert.deepStrictEqual([A.parseAdmin("台中市西屯區合成路").city, A.parseAdmin("台中市西屯區合成路").district], ["台中市", "西屯區"]);
  assert.deepStrictEqual([A.parseAdmin("新北市永和區合成路").city, A.parseAdmin("新北市永和區合成路").district], ["新北市", "永和區"]);
});
test("地址解析：舊制楊梅鎮／桃園縣、苗栗頭份市", () => {
  const a = A.parseAdmin("桃園縣楊梅鎮合成路");
  assert.strictEqual(a.city, "桃園市"); assert.strictEqual(a.district, "楊梅區");
  const b = A.parseAdmin("苗栗縣頭份市合成路");
  assert.strictEqual(b.city, "苗栗縣"); assert.strictEqual(b.district, "頭份市");
});
test("地址解析：無縣市僅行政區、同名東區、藝文特區、郵遞區號、無區名", () => {
  assert.strictEqual(A.parseAdmin("龜山區合成路").district, "龜山區");
  assert.strictEqual(A.parseAdmin("永和區合成路").city, "新北市");
  const east = A.parseAdmin("東區合成路");
  assert.strictEqual(east.district, "東區");
  assert.strictEqual(east.city, "未知縣市");
  assert.strictEqual(A.parseAdmin("藝文特區合成路").district, "未知行政區");
  assert.strictEqual(A.parseAdmin("330台灣桃園市桃園區合成路").city, "桃園市");
  assert.strictEqual(A.parseAdmin("只有路名合成路").city, "未知縣市");
  assert.strictEqual(A.parseAdmin("只有路名合成路").district, "未知行政區");
});
test("同名行政區在全部縣市模式要標縣市", () => {
  assert.strictEqual(A.districtLabel("台中市", "東區", true), "東區・台中市");
  assert.strictEqual(A.districtLabel("台中市", "東區", false), "東區");
});
test("無縣市僅行政區可向其他客戶借用唯一縣市", () => {
  const list = A.resolveClientsAdmin([
    { address: "台中市東區合成路" },
    { address: "東區另一條合成路" }
  ]);
  assert.strictEqual(list[1].city, "台中市");
  assert.strictEqual(list[1].district, "東區");
});

test("跨縣市合成地址：定位、篩選、排程與地圖不中斷", () => {
  const samples = [
    { address: "新北市永和區合成路1號", city: "新北市", district: "永和區" },
    { address: "台北市大安區合成路2號", city: "台北市", district: "大安區" },
    { address: "新竹縣竹北市合成路3號", city: "新竹縣", district: "竹北市" },
    { address: "高雄市左營區合成路4號", city: "高雄市", district: "左營區" }
  ];
  samples.forEach((row) => {
    const parsed = A.parseAdmin(row.address);
    assert.strictEqual(parsed.city, row.city);
    assert.strictEqual(parsed.district, row.district);
    const g = E.geocode(row.address);
    assert.ok(g, row.address);
    assert.strictEqual(g.district, row.district);
    assert.ok(g.lat != null && g.lon != null, row.address + " 應有縣市約略座標");
    assert.ok(g.lat > 21 && g.lat < 27 && g.lon > 118 && g.lon < 123, row.address + " 座標應落在台灣範圍");
    const loc = E.locateClient({ address: row.address, note: "" });
    assert.ok(loc && loc.label, row.address);
    assert.ok(String(loc.label).indexOf(row.district) >= 0 || String(loc.label).indexOf("合成路") >= 0);
  });
  const unknown = E.geocode("只有路名合成路");
  assert.ok(unknown);
  const locUnknown = E.locateClient({ address: "只有路名合成路", note: "" });
  assert.ok(locUnknown);

  const s = synthState();
  samples.forEach((row, i) => {
    const c = addClient(s, { name: "跨縣合成" + (i + 1), address: row.address, type: "拜訪" });
    c.selectedForRoute = true;
  });
  const admins = E.clientAdminList(s);
  assert.strictEqual(admins[0].city, "新北市");
  assert.strictEqual(admins[1].city, "台北市");
  E.refreshPlaces(s);
  s.clients.forEach((c) => {
    assert.ok(c.place);
    const geo = E.clientGeo(c);
    assert.ok(geo);
  });
  const r = E.planSelected(s, { originId: "ty", date: "2026-04-01" });
  E.applyPlan(s, r.plan);
  assert.strictEqual(s.plan.stops.length, 4);
  const model = E.dayMapModel(s, s.plan);
  assert.strictEqual(model.stops.length, 4);
  model.stops.forEach((st) => {
    if (st.lat != null) assert.ok(st.lat > 21 && st.lat < 27);
  });
});

test("同電話不同姓名：備份智慧合併與 Excel 追加視為同一客戶", () => {
  const local = synthState();
  const incoming = synthState();
  const a = addClient(local, { name: "合成王小明", phone: "0900-000-011", address: "桃園市桃園區合成路11號", type: "拜訪" });
  a.updatedAt = "2026-04-01T00:00:00.000Z";
  E.addVisitHistory(a, "拜訪", "2026-04-01T09:00:00.000Z");
  const b = addClient(incoming, { name: "合成王小銘", phone: "0900000011", address: "新北市永和區合成路11號", type: "拜訪" });
  b.updatedAt = "2026-04-12T00:00:00.000Z";
  E.addVisitHistory(b, "丈量", "2026-04-12T10:00:00.000Z");
  E.addOrder(b, { date: "2026-04-12", item: "合成窗", amount: 500 });
  E.smartMergeState(local, incoming);
  assert.strictEqual(local.clients.length, 1);
  assert.strictEqual(local.clients[0].name, "合成王小銘");
  assert.ok(local.clients[0].visitHistory.some((v) => v.type === "拜訪"));
  assert.ok(local.clients[0].visitHistory.some((v) => v.type === "丈量"));
  assert.strictEqual(local.clients[0].orders.length, 1);

  const sheet = synthState();
  addClient(sheet, { name: "合成林美華", phone: "0900000012", address: "新北市永和區合成路12號" });
  const excel = E.mergeRecords(sheet, [{ name: "合成林美花", phone: "0900 000 012", address: "新北市永和區合成路12號" }], { appendSafe: true });
  assert.strictEqual(excel.added, 0);
  assert.strictEqual(sheet.clients.length, 1);

  const blank = synthState();
  addClient(blank, { name: "合成空號甲", phone: "", address: "台北市大安區合成一路" });
  const blankRep = E.mergeRecords(blank, [{ name: "合成空號乙", phone: "", address: "台北市大安區合成二路" }], { appendSafe: true });
  assert.strictEqual(blankRep.added, 1);
  assert.strictEqual(blank.clients.length, 2);
  assert.strictEqual(E.validMatchPhone(""), false);
  assert.strictEqual(E.sameValidPhone("0900-000-011", "0900000011"), true);
});

test("新時間標準：拜訪 25／10–40、丈量 75／60–90", () => {
  assert.strictEqual(E.DEFAULT_STAY["拜訪"], 25);
  assert.strictEqual(E.DEFAULT_STAY["丈量"], 75);
  assert.strictEqual(E.clampStay("拜訪", 25), 25);
  assert.strictEqual(E.clampStay("拜訪", 8), 10);
  assert.strictEqual(E.clampStay("拜訪", 50), 40);
  assert.strictEqual(E.clampStay("丈量", 75), 75);
  assert.strictEqual(E.clampStay("丈量", 50), 60);
  assert.strictEqual(E.clampStay("丈量", 120), 90);
});

test("手動選客一鍵排最順、已完成鎖定、今日改期移出、補挑重排", () => {
  const s = synthState();
  const a = addClient(s, { name: "合成甲", address: "桃園市桃園區合成一路1號", type: "拜訪" });
  const b = addClient(s, { name: "合成乙", address: "桃園市中壢區合成二路2號", type: "丈量" });
  const c = addClient(s, { name: "合成丙", address: "桃園市八德區合成三路3號", type: "拜訪" });
  a.selectedForRoute = true; b.selectedForRoute = true;
  const r = E.planSelected(s, { originId: "ty", date: "2026-04-01" });
  E.applyPlan(s, r.plan);
  assert.strictEqual(s.plan.stops.length, 2);
  E.setStopState(s, s.plan.stops[0].id, "done");
  const doneId = s.plan.stops[0].id;
  const pendingId = s.plan.stops[1].id;
  assert.ok(E.findById(s, doneId).visitHistory.length >= 1);
  E.postponeStop(s, pendingId);
  assert.ok(!s.plan.stops.some((x) => x.id === pendingId));
  assert.strictEqual(E.findById(s, pendingId).status !== "已完成", true);
  c.selectedForRoute = true;
  E.replanRemaining(s);
  assert.ok(s.plan.stops.some((x) => x.id === doneId && x.state === "done"));
  assert.ok(s.plan.stops.some((x) => x.id === c.id));
});

test("四階段進度、最近拜訪、訂單與 JSON 匯出匯入相容", () => {
  const s = synthState();
  const c = addClient(s, { name: "合成丁", phone: "0900000001", address: "桃園市桃園區合成路9號", type: "拜訪" });
  E.toggleStage(c, "丈量報價");
  assert.strictEqual(c.stage, "丈量報價");
  E.toggleStage(c, "丈量報價");
  assert.strictEqual(c.stage, "");
  E.toggleStage(c, "下單");
  E.addVisitHistory(c, "拜訪", "2026-04-01T09:00:00.000Z");
  E.addVisitHistory(c, "丈量", "2026-04-02T09:00:00.000Z");
  E.addOrder(c, { date: "2026-04-03", item: "合成窗簾", amount: 12800 });
  const backup = E.exportBackup(s);
  const parsed = E.parseBackup(backup);
  assert.strictEqual(parsed.state.clients[0].stage, "下單");
  assert.strictEqual(parsed.state.clients[0].orders[0].amount, 12800);
  const v6 = { version: 1, clients: [{ id: "old1", name: "舊客", phone: "0900000002", address: "桃園市桃園區舊路1號", type: "拜訪", stay: 12, status: "待排" }], origins: s.origins, settings: s.settings };
  E.migrateState(v6);
  assert.strictEqual(v6.clients[0].stay, 25);
  assert.ok(Array.isArray(v6.clients[0].visitHistory));
  assert.ok(Array.isArray(v6.clients[0].orders));
});

test("xlsx 追加匯入不覆蓋手動修改的地址／拜訪／訂單", () => {
  const s = synthState();
  const c = addClient(s, { name: "合成戊", phone: "0900000003", address: "桃園市桃園區原路1號", code: "VP001", type: "拜訪" });
  c.address = "桃園市桃園區手改路88號";
  E.markEdited(c, ["address"]);
  E.addVisitHistory(c, "拜訪", "2026-04-04T10:00:00.000Z");
  E.addOrder(c, { date: "2026-04-04", item: "合成紗窗", amount: 3600 });
  E.toggleStage(c, "安裝驗收");
  const rep = E.mergeRecords(s, [{ name: "合成戊", phone: "0900000003", address: "桃園市桃園區原路1號", code: "VP001", type: "丈量" }], { appendSafe: true });
  assert.strictEqual(rep.keptExisting, 1);
  assert.strictEqual(c.address, "桃園市桃園區手改路88號");
  assert.strictEqual(c.stage, "安裝驗收");
  assert.strictEqual(c.visitHistory.length, 1);
  assert.strictEqual(c.orders.length, 1);
  assert.strictEqual(c.type, "拜訪");
});

test("JSON 智慧合併：較新基本資料勝出，拜訪／訂單取聯集", () => {
  const phone = synthState();
  const mac = synthState();
  const p1 = addClient(phone, { id: "c-share", name: "合成己", phone: "0900000004", address: "桃園市桃園區舊址1號", type: "拜訪" });
  p1.updatedAt = "2026-04-01T00:00:00.000Z";
  const m1 = addClient(mac, { id: "c-share", name: "合成己", phone: "0900000004", address: "桃園市桃園區舊址1號", type: "拜訪" });
  m1.updatedAt = "2026-04-01T00:00:00.000Z";
  p1.address = "桃園市桃園區手機新址2號";
  E.addVisitHistory(p1, "拜訪", "2026-04-10T12:00:00.000Z");
  E.addOrder(p1, { date: "2026-04-10", item: "手機訂單", amount: 1000 });
  E.markEdited(p1, ["address"]);
  p1.updatedAt = "2026-04-10T12:00:00.000Z";
  m1.stage = "下單";
  E.addVisitHistory(m1, "丈量", "2026-04-08T08:00:00.000Z");
  E.addOrder(m1, { date: "2026-04-08", item: "Mac訂單", amount: 2000 });
  m1.updatedAt = "2026-04-09T12:00:00.000Z";
  addClient(phone, { name: "手機新客", phone: "0900000005", address: "桃園市中壢區合成路5號" });
  addClient(mac, { name: "Mac新客", phone: "0900000006", address: "桃園市八德區合成路6號" });
  const rep = E.smartMergeState(mac, phone);
  const merged = mac.clients.find((c) => c.id === "c-share");
  assert.strictEqual(merged.address, "桃園市桃園區手機新址2號");
  assert.ok(merged.visitHistory.some((v) => v.type === "拜訪"));
  assert.ok(merged.visitHistory.some((v) => v.type === "丈量"));
  assert.strictEqual(merged.orders.length, 2);
  assert.ok(mac.clients.some((c) => c.name === "手機新客"));
  assert.ok(mac.clients.some((c) => c.name === "Mac新客"));
  assert.ok(rep.added >= 1);
});

test("快照：匯入前產生、還原退回、超過 10 筆只留最新 10", () => {
  sandbox.localStorage._map.clear();
  const s = synthState();
  addClient(s, { name: "快照甲", address: "桃園市桃園區合成路1號" });
  const before = JSON.stringify(E.stripCache(s));
  E.saveSnapshot(s, "匯入 Excel 前");
  addClient(s, { name: "快照乙", address: "桃園市中壢區合成路2號" });
  const snaps = E.loadSnapshots();
  assert.strictEqual(snaps.length, 1);
  const restored = E.restoreSnapshot(s, snaps[0].id);
  assert.strictEqual(JSON.stringify(restored.clients.map((c) => c.name)), JSON.stringify(["快照甲"]));
  assert.strictEqual(JSON.parse(before).clients.length, 1);
  for (let i = 0; i < 12; i++) E.saveSnapshot(s, "測試快照" + i);
  assert.strictEqual(E.loadSnapshots().length, 10);
});

(async () => {
  await testAsync("xlsx _origins 工作表自動帶入出發點", async () => {
    const xlsx = E.buildXlsx([
      { name: "客戶名單", columns: ["姓名", "電話", "地址"], rows: [["合成庚", "0900000007", "桃園市桃園區合成路7號"]] },
      { name: "_origins", columns: ["id", "name", "address", "lat", "lon"], rows: [["ty", "合成出發點A", "桃園市桃園區出發測試路", 24.99, 121.30], ["tc", "合成出發點B", "台中市西屯區出發測試路", 24.16, 120.64]] }
    ]);
    const tables = await E.readWorkbook(xlsx);
    const split = E.splitWorkbookTables(tables);
    assert.strictEqual(split.originTables.length, 1);
    const s = E.defaultState();
    assert.strictEqual(s.origins[0].address, "");
    const applied = E.applyOriginsFromSheet(s, split.originTables[0].rows);
    assert.strictEqual(applied.applied, 2);
    assert.strictEqual(s.origins[0].address, "桃園市桃園區出發測試路");
    assert.ok(s.origins[0].lat);
    const plain = E.buildXlsx([{ name: "客戶名單", columns: ["姓名", "地址"], rows: [["合成辛", "桃園市桃園區合成路8號"]] }]);
    const t2 = await E.readWorkbook(plain);
    assert.strictEqual(E.splitWorkbookTables(t2).originTables.length, 0);
  });

  await testAsync("一般 xlsx 無 _origins 仍可匯入客戶", async () => {
    const xlsx = E.buildXlsx([{ name: "客戶名單", columns: ["姓名", "電話", "地址"], rows: [["合成壬", "0900000008", "新北市永和區合成路8號"]] }]);
    const tables = await E.readWorkbook(xlsx);
    const s = E.defaultState();
    const rec = E.rowsToRecords(tables[0].rows);
    const rep = E.mergeRecords(s, rec.records, { appendSafe: true });
    assert.strictEqual(rep.added, 1);
    assert.strictEqual(s.origins[0].address, "");
  });

  test("去識別清單：合成姓名未外洩時 leakCheck 為空", () => {
    const s = synthState();
    addClient(s, { name: "合成甲", phone: "0900000011", address: "桃園市桃園區合成路11號", type: "拜訪" });
    const r = E.deidentifiedList(s, { originId: "ty", scope: "region" });
    assert.ok(r.text.indexOf("合成甲") < 0, "去識別清單不可含姓名");
    assert.ok(r.text.indexOf("0900000011") < 0, "去識別清單不可含電話");
    assert.ok(r.text.indexOf("11號") < 0, "去識別清單不可含門牌");
    assert.strictEqual(r.leaks.length, 0, "通過案例 leakCheck 應為空，實際 " + JSON.stringify(r.leaks));
  });
  test("去識別清單：姓名出現在輸出時 leakCheck 只回報代號、不回傳姓名", () => {
    const s = synthState();
    const c = addClient(s, { name: "外勤人員", phone: "0900000012", address: "桃園市桃園區合成路12號", type: "拜訪" });
    const r = E.deidentifiedList(s, { originId: "ty", scope: "region" });
    assert.ok(r.leaks.some((x) => x === "姓名:" + c.anon), "應標出姓名檢查失敗與代號");
    assert.ok(r.leaks.join("\n").indexOf("外勤人員") < 0, "失敗項目不可回傳姓名本身");
    assert.ok(r.leaks.join("\n").indexOf("0900000012") < 0, "失敗項目不可回傳電話本身");
  });
  test("去識別清單：門牌殘留時 leakCheck 不回傳地址原文", () => {
    const s = synthState();
    const c = addClient(s, { name: "合成乙", phone: "0900000013", address: "桃園市桃園區合成路13號", type: "拜訪" });
    c.place = { label: "桃園區合成路13號", kind: "road", lat: 24.99, lon: 121.30, for: c.address };
    const r = E.deidentifiedList(s, { originId: "ty", scope: "region" });
    assert.ok(r.leaks.some((x) => x.indexOf("門牌") === 0), "應標出門牌檢查失敗");
    r.leaks.forEach((x) => {
      assert.ok(x.indexOf("13號") < 0, "失敗項目不可回傳門牌：" + x);
      assert.ok(x.indexOf("合成路") < 0, "失敗項目不可回傳路名門牌：" + x);
    });
  });

  console.log("\n" + passed + " passed, " + failed + " failed");
  if (failed) process.exit(1);
})();
