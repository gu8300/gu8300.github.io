/* 匯入多欄補抓測試：只用虛構測試資料，不含真實個資或私人地址。 */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var enginePath = path.join(__dirname, "engine.js");
var ctx = { console: console, TextDecoder: TextDecoder, TextEncoder: TextEncoder };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(enginePath, "utf8"), ctx);
var E = ctx.VisitEngine;

var failed = 0;
var passed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log("PASS  " + msg); }
  else { failed++; console.error("FAIL  " + msg); }
}
function eq(actual, expected, msg) {
  assert(actual === expected, msg + " | expected=" + JSON.stringify(expected) + " actual=" + JSON.stringify(actual));
}

var ADDR_A = "測試市測試區甲路1號";
var ADDR_B = "測試市測試區乙路2號";
var ADDR_C1 = "測試市測試區丙路3號";
var ADDR_C2 = "測試市測試區丙路備援3號";
var ADDR_D = "測試市測試區丁路4號";
var PHONE_A = "0900000001";
var PHONE_B = "0900000002";
var PHONE_C_HOME = "030000001";
var PHONE_C_MOBILE = "0900000003";
var PHONE_D = "0900000004";

function recByName(records, name) {
  return records.filter(function (r) { return r.name === name; })[0];
}

// 1) 同時有「地址」與「聯絡地址」
(function () {
  var csv = [
    "姓名,地址,聯絡地址,電話",
    "測試客戶A," + ADDR_A + ",," + PHONE_A,
    "測試客戶B,," + ADDR_B + "," + PHONE_B,
    "測試客戶C," + ADDR_C1 + "," + ADDR_C2 + ",0900000003",
    "測試客戶D,-," + ADDR_D + "," + PHONE_D
  ].join("\n");
  var rows = E.parseCSV(csv);
  var map = E.guessMapping(rows[0]);
  eq(rows[0][map.address], "地址", "主地址欄優先對應「地址」");
  var rr = E.rowsToRecords(rows);
  eq(rr.records.length, 4, "地址雙欄匯入應得到 4 筆");
  eq(recByName(rr.records, "測試客戶A").address, ADDR_A, "A 只有地址欄");
  eq(recByName(rr.records, "測試客戶B").address, ADDR_B, "B 只有聯絡地址欄");
  eq(recByName(rr.records, "測試客戶C").address, ADDR_C1, "C 兩欄都有時優先取地址");
  assert(String(recByName(rr.records, "測試客戶C").note).indexOf(ADDR_C2) >= 0, "C 另一組地址寫入備註，避免漏資料");
  eq(recByName(rr.records, "測試客戶D").address, ADDR_D, "D 地址為佔位符時改抓聯絡地址");
})();

// 2) 同時有「電話」與「手機」
(function () {
  var csv = [
    "客戶名稱,電話,手機,地址",
    "測試客戶E," + PHONE_C_HOME + ",," + ADDR_A,
    "測試客戶F,," + PHONE_B + "," + ADDR_B,
    "測試客戶G," + PHONE_C_HOME + "," + PHONE_C_MOBILE + "," + ADDR_C1,
    "測試客戶H,無," + PHONE_D + "," + ADDR_D
  ].join("\n");
  var rr = E.rowsToRecords(E.parseCSV(csv));
  eq(recByName(rr.records, "測試客戶E").phone, PHONE_C_HOME, "E 只有電話欄");
  eq(recByName(rr.records, "測試客戶F").phone, PHONE_B, "F 只有手機欄");
  eq(recByName(rr.records, "測試客戶G").phone, PHONE_C_HOME, "G 兩欄都有時優先取電話");
  assert(String(recByName(rr.records, "測試客戶G").note).indexOf(PHONE_C_MOBILE) >= 0, "G 另一組電話寫入備註");
  eq(recByName(rr.records, "測試客戶H").phone, PHONE_D, "H 電話為佔位符時改抓手機");
})();

// 3) 其他核心欄位同義多欄補抓 + 備註合併
(function () {
  var csv = [
    "姓名,聯絡人,客戶代號,單號,行程類型,工作項目,狀態,進度,備註,說明,需求,地址",
    "-,測試客戶I,-,T-I01,-,丈量,-,已完成,上午可訪,需帶樣品,安裝需求," + ADDR_A,
    "測試客戶J,測試客戶J備援,T-J01,T-J99,拜訪,丈量,待排,暫緩,原備註,原備註,," + ADDR_B
  ].join("\n");
  var rr = E.rowsToRecords(E.parseCSV(csv));
  var i = recByName(rr.records, "測試客戶I");
  assert(!!i, "姓名空白時應從聯絡人補抓");
  eq(i.code, "T-I01", "代號空白時從單號補抓");
  eq(i.type, "丈量", "類型空白時從工作項目補抓");
  eq(i.status, "已完成", "狀態空白時從進度補抓");
  assert(i.note.indexOf("上午可訪") >= 0 && i.note.indexOf("需帶樣品") >= 0 && i.note.indexOf("安裝需求") >= 0, "備註類欄位應合併");
  assert(i.note.indexOf("；") >= 0, "合併備註使用；分隔");
  var j = recByName(rr.records, "測試客戶J");
  eq(j.name, "測試客戶J", "姓名主欄有值時保留主欄");
  eq(j.code, "T-J01", "代號主欄有值時保留主欄");
  eq(j.type, "拜訪", "類型主欄有值時保留主欄");
  eq(j.status, "待排", "狀態主欄有值時保留主欄");
  eq(j.note, "原備註", "重複備註去重");
})();

// 4) 手動對應仍優先指定欄，空白才回退
(function () {
  var csv = [
    "姓名,地址,聯絡地址",
    "測試客戶K," + ADDR_A + "," + ADDR_B,
    "測試客戶L,-," + ADDR_B
  ].join("\n");
  var rows = E.parseCSV(csv);
  var mapping = { name: 0, address: 2 };
  var rr = E.rowsToRecords(rows, mapping, 0);
  eq(recByName(rr.records, "測試客戶K").address, ADDR_B, "手動指定聯絡地址時優先用指定欄");
  assert(String(recByName(rr.records, "測試客戶K").note).indexOf(ADDR_A) >= 0, "手動對應時另一地址仍寫入備註");
  eq(recByName(rr.records, "測試客戶L").address, ADDR_B, "手動指定欄空白時回退其他地址欄");
})();

// 5) 只有聯絡地址、沒有地址欄
(function () {
  var csv = [
    "業主,聯絡地址,公司電話",
    "測試客戶M," + ADDR_A + "," + PHONE_A
  ].join("\n");
  var rows = E.parseCSV(csv);
  var map = E.guessMapping(rows[0]);
  assert(map.name != null && map.address != null && map.phone != null, "同義欄名應能自動對應");
  var rr = E.rowsToRecords(rows);
  eq(rr.records[0].name, "測試客戶M", "業主對應姓名");
  eq(rr.records[0].address, ADDR_A, "只有聯絡地址也能讀到");
  eq(rr.records[0].phone, PHONE_A, "公司電話對應電話");
})();

// 6) 重複匯入：補地址且不洗掉已完成／暫緩
(function () {
  var state = E.defaultState();
  var first = E.parseCSV([
    "姓名,內部客戶代號,地址,電話,狀態",
    "測試客戶N,T-N01,," + PHONE_A + ",",
    "測試客戶O,T-O01,," + PHONE_B + ","
  ].join("\n"));
  E.mergeRecords(state, E.rowsToRecords(first).records, {});
  eq(state.clients.length, 2, "首次匯入兩位無地址客戶");
  var n = state.clients.filter(function (c) { return c.code === "T-N01"; })[0];
  var o = state.clients.filter(function (c) { return c.code === "T-O01"; })[0];
  n.status = "已完成";
  o.status = "暫緩／沒案子";
  eq(n.address, "", "首次匯入後 N 仍無地址");
  var second = E.parseCSV([
    "姓名,內部客戶代號,地址,聯絡地址,電話,狀態",
    "測試客戶N,T-N01,-," + ADDR_A + "," + PHONE_A + ",待排",
    "測試客戶O,T-O01,," + ADDR_B + "," + PHONE_B + ",待排"
  ].join("\n"));
  var rep = E.mergeRecords(state, E.rowsToRecords(second).records, {});
  n = state.clients.filter(function (c) { return c.code === "T-N01"; })[0];
  o = state.clients.filter(function (c) { return c.code === "T-O01"; })[0];
  eq(n.address, ADDR_A, "重匯後 N 補上聯絡地址");
  eq(o.address, ADDR_B, "重匯後 O 補上聯絡地址");
  eq(n.status, "已完成", "重匯不可洗掉已完成進度");
  eq(o.status, "暫緩／沒案子", "重匯不可洗掉暫緩進度");
  assert(rep.keptProgress >= 2, "重匯應記錄保留進度");
})();

// 7) 欄名互搶：客戶地址不可被當成姓名
(function () {
  var map = E.guessMapping(["客戶", "客戶地址", "客戶代號", "聯絡電話"]);
  eq(map.name, 0, "客戶對應姓名");
  eq(map.address, 1, "客戶地址對應地址");
  eq(map.code, 2, "客戶代號對應代號");
  eq(map.phone, 3, "聯絡電話對應電話");
})();

// 8) 怪異欄名：靠內容反推地址／電話／姓名
(function () {
  var csv = [
    "A欄,B欄,居住處,手機2,其他",
    "林測試,T-W01," + ADDR_A + "," + PHONE_A + ",上午可訪",
    "陳樣本,T-W02," + ADDR_B + "," + PHONE_B + ",需帶樣品",
    "黃案例,T-W03," + ADDR_D + "," + PHONE_D + ","
  ].join("\n");
  var rows = E.parseCSV(csv);
  var map = E.inferMapping(rows, E.findHeaderRow(rows));
  assert(map.address != null && map.phone != null && map.name != null, "怪異欄名應能反推出姓名、地址、電話");
  var rr = E.rowsToRecords(rows);
  eq(rr.records.length, 3, "怪異欄名應匯入 3 筆且不漏列");
  eq(rr.records[0].name, "林測試", "A欄內容反推為姓名");
  eq(rr.records[0].address, ADDR_A, "居住處內容反推為地址");
  eq(rr.records[0].phone, PHONE_A, "手機2內容反推為電話");
  eq(rr.records[1].address, ADDR_B, "第二筆地址不可漏");
  eq(rr.records[2].phone, PHONE_D, "第三筆電話不可漏");
})();

// 9) 完全無關欄名，但內容是台灣地址與 09 電話
(function () {
  var csv = [
    "欄位3,客戶資訊,備忘,其他",
    "林測試," + ADDR_A + "," + PHONE_A + ",丈量",
    "陳樣本," + ADDR_B + "," + PHONE_B + ",拜訪",
    "黃案例," + ADDR_C1 + "," + PHONE_D + ",安裝"
  ].join("\n");
  var rr = E.rowsToRecords(E.parseCSV(csv));
  eq(rr.records.length, 3, "無關欄名仍應匯入 3 筆");
  eq(rr.records[0].name, "林測試", "欄位3 反推姓名");
  eq(rr.records[0].address, ADDR_A, "客戶資訊雖含「客戶」但內容是地址");
  eq(rr.records[0].phone, PHONE_A, "備忘欄內容反推電話");
  eq(rr.records[0].type, "丈量", "其他欄內容反推行程類型");
  eq(rr.records[1].address, ADDR_B, "無關欄名第二筆地址");
  eq(rr.records[2].phone, PHONE_D, "無關欄名第三筆電話");
})();

// 10) 完全沒有標題列
(function () {
  var csv = [
    "林測試," + ADDR_A + "," + PHONE_A,
    "陳樣本," + ADDR_B + "," + PHONE_B
  ].join("\n");
  var rows = E.parseCSV(csv);
  eq(E.findHeaderRow(rows), -1, "資料列不應被誤判成標題");
  var rr = E.rowsToRecords(rows);
  eq(rr.records.length, 2, "無標題仍應保留全部資料列");
  eq(rr.records[0].name, "林測試", "無標題第一筆姓名");
  eq(rr.records[0].address, ADDR_A, "無標題第一筆地址");
  eq(rr.records[0].phone, PHONE_A, "無標題第一筆電話");
  eq(rr.records[1].address, ADDR_B, "無標題第二筆地址");
})();

// 11) 單格逐列補救：地址欄空白，未歸類欄偶發出現地址
(function () {
  var csv = [
    "姓名,地址,其他,電話",
    "林測試,," + ADDR_A + "," + PHONE_A,
    "陳樣本," + ADDR_B + ",一般備註," + PHONE_B,
    "黃案例," + ADDR_C1 + ",另一備註," + PHONE_D,
    "吳樣本," + ADDR_D + ",再一筆備註,0900000005"
  ].join("\n");
  var rr = E.rowsToRecords(E.parseCSV(csv));
  eq(rr.records[0].address, ADDR_A, "地址欄空白時應從其他欄單格補救");
  eq(rr.records[0].phone, PHONE_A, "補救列電話仍正確");
  eq(rr.records[1].address, ADDR_B, "其他列仍走主地址欄");
})();

// 12) Excel 路徑：同一套 rowsToRecords 也能吃 xlsx
(function () {
  var xlsx = E.buildXlsx([{
    name: "測試名單",
    columns: ["姓名", "地址", "聯絡地址", "電話", "手機"],
    rows: [
      ["測試客戶P", ADDR_A, "", PHONE_A, ""],
      ["測試客戶Q", "", ADDR_B, "", PHONE_B]
    ]
  }]);
  return E.readWorkbook(xlsx).then(function (sheets) {
    var rr = E.rowsToRecords(sheets[0].rows);
    eq(recByName(rr.records, "測試客戶P").address, ADDR_A, "xlsx：P 讀到地址欄");
    eq(recByName(rr.records, "測試客戶Q").address, ADDR_B, "xlsx：Q 讀到聯絡地址欄");
    eq(recByName(rr.records, "測試客戶Q").phone, PHONE_B, "xlsx：Q 讀到手機欄");
  });
})().then(finish, function (err) {
  failed++;
  console.error("FAIL  xlsx 匯入", err);
  finish();
});

function finish() {
// 9) 零個資：測試資料與本測試檔不得含真實手機或門牌樣式以外的可疑個資
(function () {
  var selfText = fs.readFileSync(__filename, "utf8");
  var engineText = fs.readFileSync(enginePath, "utf8");
  var blob = selfText + "\n" + engineText;
  var phonesFound = blob.match(/09\d{8}/g) || [];
  phonesFound.forEach(function (p) { assert(/^09000000\d\d$/.test(p), "若出現手機號必須是虛構測試號 " + p); });
  if (!phonesFound.length) assert(true, "未出現手機號");
  assert(selfText.indexOf(ADDR_A) >= 0 && /測試市測試區/.test(selfText), "測試地址均為虛構測試市");
  var phones = [PHONE_A, PHONE_B, PHONE_C_MOBILE, PHONE_D];
  phones.forEach(function (p) { assert(/^09000000\d\d$/.test(p), "測試電話為虛構號 " + p); });
})();

  console.log("\n結果：" + passed + " 通過，" + failed + " 失敗");
  if (failed) process.exit(1);
}
