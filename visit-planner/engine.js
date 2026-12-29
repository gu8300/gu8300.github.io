/* 外訪排程引擎：完全離線、確定性、零外部連線。桌機分頁與手機離線單頁共用同一份。 */
(function (root) {
  "use strict";
  var VERSION = 7;
  var STATUS = ["待排", "今日已排", "已完成", "暫緩／沒案子"];
  var TYPES = ["丈量", "拜訪"];
  var STAGES = ["丈量報價", "下單", "安裝驗收", "請款關帳"];
  var DEFAULT_STAY = { "丈量": 75, "拜訪": 25 };
  var STAY_RANGE = { "丈量": [60, 90], "拜訪": [10, 40] };
  var STAY_STEP = 5;
  var SNAP_KEY = "visitPlannerPWA.snapshots";
  var SNAP_MAX = 10;
  var BASIC_FIELDS = ["name", "company", "phone", "address", "stage", "type", "stay", "status", "note", "code"];

  var DISTRICTS = {
    "桃園": {
      "桃園區": [24.9937, 121.3010], "中壢區": [24.9654, 121.2249], "平鎮區": [24.9107, 121.2166],
      "八德區": [24.9469, 121.2905], "楊梅區": [24.9077, 121.1459], "蘆竹區": [25.0469, 121.2916],
      "大溪區": [24.8836, 121.2867], "龍潭區": [24.8640, 121.2163], "龜山區": [25.0197, 121.3625],
      "大園區": [25.0636, 121.1969], "觀音區": [25.0357, 121.1130], "新屋區": [24.9724, 121.1054],
      "復興區": [24.8207, 121.3524]
    },
    "台中": {
      "中區": [24.1436, 120.6794], "東區": [24.1368, 120.6975], "南區": [24.1207, 120.6630],
      "西區": [24.1413, 120.6636], "北區": [24.1578, 120.6817], "西屯區": [24.1812, 120.6167],
      "南屯區": [24.1384, 120.6170], "北屯區": [24.1822, 120.6863], "豐原區": [24.2521, 120.7225],
      "東勢區": [24.2585, 120.8278], "大甲區": [24.3487, 120.6224], "清水區": [24.2687, 120.5762],
      "沙鹿區": [24.2334, 120.5662], "梧棲區": [24.2550, 120.5316], "后里區": [24.3094, 120.7103],
      "神岡區": [24.2578, 120.6620], "潭子區": [24.2093, 120.7053], "大雅區": [24.2287, 120.6478],
      "新社區": [24.2339, 120.8097], "石岡區": [24.2748, 120.7803], "外埔區": [24.3320, 120.6540],
      "大安區": [24.3461, 120.5866], "烏日區": [24.1044, 120.6239], "大肚區": [24.1536, 120.5411],
      "龍井區": [24.1926, 120.5456], "霧峰區": [24.0616, 120.7002], "太平區": [24.1264, 120.7185],
      "大里區": [24.0993, 120.6778], "和平區": [24.2760, 121.0000]
    }
  };
  var AREAS = {
    "桃園": {
      "藝文特區": [25.0175, 121.3005], "中路": [24.9930, 121.2830], "青埔": [25.0130, 121.2150],
      "南崁": [25.0500, 121.2880], "內壢": [24.9730, 121.2580], "龍岡": [24.9200, 121.2400],
      "埔心": [24.9180, 121.1830], "大湳": [24.9560, 121.2960], "經國特區": [25.0050, 121.2960]
    },
    "台中": {
      "七期": [24.1630, 120.6400], "水湳": [24.1830, 120.6520], "逢甲": [24.1790, 120.6460],
      "單元二": [24.1560, 120.6420], "十四期": [24.1810, 120.7050]
    }
  };
  var ROADS = [
    ["桃園", "桃園區", "中埔一街", 25.0209, 121.2983], ["桃園", "桃園區", "中埔二街", 25.0200, 121.2960],
    ["桃園", "桃園區", "中埔三街", 25.0190, 121.2940], ["桃園", "桃園區", "中埔六街", 25.0170, 121.2930],
    ["桃園", "桃園區", "同德十二街", 25.0195, 121.3010], ["桃園", "桃園區", "同德六街", 25.0170, 121.3030],
    ["桃園", "桃園區", "同德五街", 25.0160, 121.3050], ["桃園", "桃園區", "大興西路", 25.0150, 121.2960],
    ["桃園", "桃園區", "中正路", 25.0080, 121.3110], ["桃園", "桃園區", "藝文一街", 25.0170, 121.2990],
    ["桃園", "桃園區", "藝文二街", 25.0160, 121.3010], ["桃園", "桃園區", "新埔六街", 25.0140, 121.3050],
    ["桃園", "桃園區", "新埔七街", 25.0130, 121.3070], ["桃園", "桃園區", "慈文路", 25.0120, 121.2990],
    ["桃園", "桃園區", "南平路", 25.0090, 121.2960], ["桃園", "桃園區", "經國路", 25.0060, 121.2960],
    ["桃園", "桃園區", "春日路", 25.0130, 121.3120], ["桃園", "桃園區", "莊敬路", 25.0170, 121.3090],
    ["桃園", "桃園區", "國際路", 25.0060, 121.2930], ["桃園", "桃園區", "文中路", 25.0100, 121.2900],
    ["桃園", "桃園區", "正光路", 25.0080, 121.2870], ["桃園", "桃園區", "中山路", 24.9960, 121.3130],
    ["桃園", "桃園區", "復興路", 24.9920, 121.3130], ["桃園", "桃園區", "成功路", 24.9900, 121.3060],
    ["桃園", "桃園區", "三民路", 24.9880, 121.3110], ["桃園", "桃園區", "民生路", 24.9910, 121.3180],
    ["桃園", "桃園區", "縣府路", 24.9930, 121.3010], ["桃園", "桃園區", "桃鶯路", 24.9870, 121.3180],
    ["桃園", "桃園區", "永安路", 25.0000, 121.2900], ["桃園", "桃園區", "大業路", 25.0010, 121.3090],
    ["桃園", "桃園區", "力行路", 24.9960, 121.3210], ["桃園", "桃園區", "寶慶路", 24.9980, 121.3080],
    ["桃園", "八德區", "介壽路", 24.9460, 121.2960], ["桃園", "八德區", "興豐路", 24.9400, 121.2900],
    ["桃園", "八德區", "廣福路", 24.9350, 121.2870], ["桃園", "八德區", "和平路", 24.9300, 121.2840],
    ["桃園", "八德區", "建國路", 24.9500, 121.2870], ["桃園", "八德區", "長興路", 24.9440, 121.2990],
    ["桃園", "中壢區", "中央西路", 24.9560, 121.2250], ["桃園", "中壢區", "中央東路", 24.9540, 121.2300],
    ["桃園", "中壢區", "中正路", 24.9600, 121.2200], ["桃園", "中壢區", "中華路", 24.9530, 121.2160],
    ["桃園", "中壢區", "元化路", 24.9620, 121.2260], ["桃園", "中壢區", "新生路", 24.9660, 121.2180],
    ["桃園", "中壢區", "環中東路", 24.9680, 121.2400], ["桃園", "中壢區", "中園路", 24.9700, 121.2050],
    ["桃園", "中壢區", "龍岡路", 24.9280, 121.2400], ["桃園", "中壢區", "延平路", 24.9500, 121.2120],
    ["桃園", "中壢區", "領航北路", 25.0130, 121.2150], ["桃園", "中壢區", "高鐵南路", 25.0080, 121.2140],
    ["桃園", "中壢區", "青埔路", 25.0100, 121.2100], ["桃園", "中壢區", "文化路", 24.9700, 121.2560],
    ["桃園", "平鎮區", "中豐路", 24.9100, 121.2160], ["桃園", "平鎮區", "環南路", 24.9200, 121.2100],
    ["桃園", "平鎮區", "延平路", 24.9050, 121.2100], ["桃園", "平鎮區", "金陵路", 24.9000, 121.2200],
    ["桃園", "平鎮區", "振興路", 24.9300, 121.2150],
    ["桃園", "蘆竹區", "南崁路", 25.0480, 121.2930], ["桃園", "蘆竹區", "中正路", 25.0500, 121.2900],
    ["桃園", "蘆竹區", "南昌路", 25.0530, 121.2870], ["桃園", "蘆竹區", "長興路", 25.0400, 121.2900],
    ["桃園", "蘆竹區", "大竹路", 25.0300, 121.2700], ["桃園", "蘆竹區", "吉林路", 25.0560, 121.2920],
    ["桃園", "龜山區", "萬壽路", 25.0200, 121.3500], ["桃園", "龜山區", "文化一路", 25.0560, 121.3700],
    ["桃園", "龜山區", "文化二路", 25.0580, 121.3660], ["桃園", "龜山區", "復興一路", 25.0250, 121.3700],
    ["桃園", "龜山區", "文青路", 25.0400, 121.3700], ["桃園", "龜山區", "忠義路", 25.0300, 121.3400],
    ["桃園", "大溪區", "介壽路", 24.8830, 121.2870], ["桃園", "大溪區", "員林路", 24.8800, 121.2900],
    ["桃園", "大溪區", "復興路", 24.8810, 121.2840],
    ["桃園", "楊梅區", "中山路", 24.9080, 121.1460], ["桃園", "楊梅區", "大模街", 24.9100, 121.1500],
    ["桃園", "楊梅區", "新農街", 24.9120, 121.1430], ["桃園", "楊梅區", "永美路", 24.9200, 121.1300],
    ["桃園", "楊梅區", "梅獅路", 24.9050, 121.1400],
    ["桃園", "龍潭區", "中正路", 24.8640, 121.2160], ["桃園", "龍潭區", "北龍路", 24.8700, 121.2100],
    ["桃園", "龍潭區", "中興路", 24.8600, 121.2200], ["桃園", "龍潭區", "龍元路", 24.8550, 121.2100],
    ["桃園", "大園區", "中正東路", 25.0640, 121.1970], ["桃園", "大園區", "航翔路", 25.0700, 121.2200],
    ["桃園", "大園區", "中山北路", 25.0600, 121.2000],
    ["桃園", "觀音區", "中山路", 25.0350, 121.1130], ["桃園", "觀音區", "成功路", 25.0300, 121.1100],
    ["桃園", "新屋區", "中山路", 24.9720, 121.1050], ["桃園", "新屋區", "中華路", 24.9700, 121.1030],
    ["台中", "北屯區", "文心路", 24.1700, 120.6860], ["台中", "北屯區", "崇德路", 24.1800, 120.6850],
    ["台中", "北屯區", "北屯路", 24.1700, 120.6920], ["台中", "北屯區", "松竹路", 24.1800, 120.7000],
    ["台中", "北屯區", "昌平路", 24.1700, 120.7050], ["台中", "北屯區", "太原路", 24.1650, 120.6950],
    ["台中", "北屯區", "天津路", 24.1650, 120.6880], ["台中", "北屯區", "軍福路", 24.1750, 120.7100],
    ["台中", "北屯區", "祥順路", 24.1680, 120.7080], ["台中", "北屯區", "東山路", 24.1800, 120.7200],
    ["台中", "北屯區", "梅川東路", 24.1680, 120.6830],
    ["台中", "西屯區", "台灣大道", 24.1700, 120.6400], ["台中", "西屯區", "市政路", 24.1600, 120.6420],
    ["台中", "西屯區", "河南路", 24.1700, 120.6450], ["台中", "西屯區", "青海路", 24.1750, 120.6500],
    ["台中", "西屯區", "文心路", 24.1650, 120.6700], ["台中", "西屯區", "逢甲路", 24.1790, 120.6460],
    ["台中", "西屯區", "黎明路", 24.1560, 120.6500], ["台中", "西屯區", "西屯路", 24.1810, 120.6350],
    ["台中", "西屯區", "朝富路", 24.1640, 120.6380],
    ["台中", "南屯區", "公益路", 24.1510, 120.6450], ["台中", "南屯區", "五權西路", 24.1400, 120.6450],
    ["台中", "南屯區", "文心路", 24.1450, 120.6500], ["台中", "南屯區", "黎明路", 24.1400, 120.6400],
    ["台中", "南屯區", "向上路", 24.1450, 120.6350], ["台中", "南屯區", "大墩路", 24.1480, 120.6430],
    ["台中", "北區", "三民路", 24.1560, 120.6830], ["台中", "北區", "進化路", 24.1600, 120.6830],
    ["台中", "北區", "崇德路", 24.1620, 120.6820], ["台中", "北區", "文心路", 24.1600, 120.6720],
    ["台中", "北區", "學士路", 24.1530, 120.6800], ["台中", "北區", "太原路", 24.1580, 120.6900],
    ["台中", "西區", "公益路", 24.1500, 120.6620], ["台中", "西區", "美村路", 24.1450, 120.6620],
    ["台中", "西區", "向上路", 24.1480, 120.6600], ["台中", "西區", "五權路", 24.1400, 120.6660],
    ["台中", "西區", "台灣大道", 24.1530, 120.6640],
    ["台中", "東區", "復興路", 24.1370, 120.6970], ["台中", "東區", "建成路", 24.1350, 120.7000],
    ["台中", "東區", "十甲路", 24.1350, 120.7050], ["台中", "東區", "自由路", 24.1360, 120.6900],
    ["台中", "南區", "復興路", 24.1200, 120.6700], ["台中", "南區", "建成路", 24.1180, 120.6720],
    ["台中", "南區", "五權南路", 24.1220, 120.6640], ["台中", "南區", "忠明南路", 24.1250, 120.6600],
    ["台中", "中區", "台灣大道", 24.1400, 120.6800], ["台中", "中區", "三民路", 24.1420, 120.6820],
    ["台中", "大里區", "中興路", 24.1000, 120.6800], ["台中", "大里區", "國光路", 24.1050, 120.6800],
    ["台中", "大里區", "德芳路", 24.0950, 120.6850], ["台中", "大里區", "益民路", 24.1000, 120.6750],
    ["台中", "太平區", "中山路", 24.1260, 120.7180], ["台中", "太平區", "樹孝路", 24.1300, 120.7150],
    ["台中", "太平區", "太平路", 24.1250, 120.7250], ["台中", "太平區", "中興路", 24.1200, 120.7100],
    ["台中", "豐原區", "中正路", 24.2520, 120.7200], ["台中", "豐原區", "圓環東路", 24.2500, 120.7250],
    ["台中", "豐原區", "豐原大道", 24.2450, 120.7180], ["台中", "豐原區", "三豐路", 24.2550, 120.7150],
    ["台中", "潭子區", "中山路", 24.2100, 120.7050], ["台中", "潭子區", "潭興路", 24.2080, 120.7100],
    ["台中", "潭子區", "雅潭路", 24.2150, 120.7000],
    ["台中", "大雅區", "中清路", 24.2290, 120.6480], ["台中", "大雅區", "雅潭路", 24.2250, 120.6550],
    ["台中", "大雅區", "學府路", 24.2260, 120.6450],
    ["台中", "沙鹿區", "沙田路", 24.2330, 120.5660], ["台中", "沙鹿區", "中山路", 24.2350, 120.5700],
    ["台中", "沙鹿區", "台灣大道", 24.2250, 120.5700],
    ["台中", "烏日區", "中山路", 24.1040, 120.6240], ["台中", "烏日區", "新興路", 24.1060, 120.6300]
  ];
  var DEFAULT_TC_ORIGIN_NAME = "文心威秀";
  var DEFAULT_ORIGINS = [
    { id: "ty", name: "出發點 A（桃園）", address: "", lat: null, lon: null, region: "桃園", builtin: true },
    { id: "tc", name: DEFAULT_TC_ORIGIN_NAME, address: "", lat: null, lon: null, region: "台中", builtin: true }
  ];
  function toHalf(s) {
    return String(s == null ? "" : s).replace(/[\uFF01-\uFF5E]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, " ");
  }
  function norm(s) { return toHalf(s).replace(/臺/g, "台").replace(/\s+/g, " ").trim(); }
  function digits(s) { return toHalf(s).replace(/\D/g, ""); }
  function normPhone(p) {
    var d = digits(p);
    if (d.length > 9 && d.indexOf("886") === 0) d = "0" + d.slice(3);
    return d;
  }
  function normAddr(a) {
    return toHalf(a).replace(/臺/g, "台").replace(/[\s、，,。]/g, "");
  }
  function normName(n) {
    return toHalf(n).replace(/\s+/g, "");
  }
  function isOldDefaultTcOriginName(name) {
    var n = String(name == null ? "" : name).trim();
    if (!n) return true;
    if (n === "台中" || n === "臺中" || n === "出發點 B" || n === "出發點B") return true;
    return /^出發點\s*B/.test(n);
  }
  function migrateDefaultOrigins(state) {
    if (!state || !Array.isArray(state.origins)) return false;
    var changed = false;
    state.origins.forEach(function (o) {
      if (!o || o.id !== "tc") return;
      if (isOldDefaultTcOriginName(o.name) && o.name !== DEFAULT_TC_ORIGIN_NAME) {
        o.name = DEFAULT_TC_ORIGIN_NAME;
        changed = true;
      }
    });
    return changed;
  }

  function adminApi() { return root.VisitAdmin || null; }
  function regionKeyFromCity(city) {
    if (!city) return "";
    if (/桃園/.test(city)) return "桃園";
    if (/台中/.test(city)) return "台中";
    return city;
  }
  function detectRegion(addr) {
    var A = adminApi();
    if (A) {
      var p = A.parseAdmin(addr);
      if (!p.unknownCity) return regionKeyFromCity(p.city);
    }
    var a = norm(addr);
    if (/桃園/.test(a)) return "桃園";
    if (/台中/.test(a)) return "台中";
    var d = detectDistrict(a, null);
    if (d) return d.region;
    for (var r in AREAS) for (var k in AREAS[r]) if (a.indexOf(k) >= 0) return r;
    return "";
  }
  function detectDistrict(addr, region) {
    var A = adminApi();
    if (A) {
      var p = A.parseAdmin(addr);
      if (!p.unknownDistrict) {
        var rk = regionKeyFromCity(p.city);
        if (!region || !rk || rk === region || p.unknownCity) return { region: rk || region || "", district: p.district };
      }
    }
    var a = norm(addr);
    var regions = region ? [region] : ["桃園", "台中"];
    var exact = null, loose = null;
    regions.forEach(function (r) {
      if (!DISTRICTS[r]) return;
      Object.keys(DISTRICTS[r]).forEach(function (d) {
        if (a.indexOf(d) >= 0) { if (!exact) exact = { region: r, district: d }; return; }
        var short = d.replace(/區$/, "");
        if (!loose && short.length >= 2 && a.indexOf(short) >= 0 && !/路|街/.test(a.slice(a.indexOf(short), a.indexOf(short) + short.length + 1))) loose = { region: r, district: d };
      });
    });
    return exact || loose;
  }
  var ROAD_RE = /([\u4e00-\u9fff]{1,6}?(?:大道|路|街))((?:[一二三四五六七八九十]|\d{1,2})段)?/;
  function extractRoad(addr, district) {
    var a = norm(addr);
    if (district) {
      var i = a.indexOf(district);
      if (i >= 0) a = a.slice(i + district.length);
      else { var s = district.replace(/區$/, ""); var j = a.indexOf(s); if (j >= 0) a = a.slice(j + s.length); }
    } else {
      a = a.replace(/^(台灣)?(桃園市|台中市|桃園|台中)/, "");
    }
    a = a.replace(/^[\u4e00-\u9fff]{1,3}區/, "");
    a = a.replace(/^[\u4e00-\u9fff]{1,4}里(?=[\u4e00-\u9fff]{2,}(?:路|街|大道))/, "");
    var m = a.match(ROAD_RE);
    if (!m) return "";
    var road = m[1].replace(/^.*?(?:里|村)(?=[\u4e00-\u9fff]{2,})/, "");
    var seg = m[2] || "";
    if (seg) { var n = seg.replace("段", ""); if (/^\d+$/.test(n)) { var cn = "一二三四五六七八九十"; seg = (cn[+n - 1] || n) + "段"; } }
    return road + seg;
  }
  function roadBase(road) { return String(road || "").replace(/[一二三四五六七八九十\d]+段$/, ""); }
  function houseNo(addr) {
    var a = norm(addr);
    var m = a.match(/(\d+)(?:之\d+)?號/);
    if (m) return +m[1];
    var lane = a.match(/(\d+)巷/);
    return lane ? +lane[1] : null;
  }
  function community(addr, note) {
    var a = norm(addr) + " " + norm(note || "");
    var m = a.match(/([\u4e00-\u9fffA-Za-z0-9]{2,8}(?:社區|大樓|華廈|公寓|大廈|花園|名邸|帝寶))/);
    return m ? m[1] : "";
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function geocode(addr, note) {
    var a = norm(addr);
    var region = detectRegion(a);
    var dd = detectDistrict(a, region || null);
    var district = dd ? dd.district : "";
    if (dd && !region) region = dd.region;
    var road = extractRoad(a, district);
    var base = roadBase(road);
    var res = { region: region, district: district, road: road, level: "unknown", lat: null, lon: null };
    var cand = [];
    if (base) {
      ROADS.forEach(function (r) {
        if (region && r[0] !== region) return;
        if (r[2] === road || r[2] === base || roadBase(r[2]) === base) cand.push(r);
      });
      if (cand.length > 1 && district) {
        var same = cand.filter(function (r) { return r[1] === district; });
        if (same.length) cand = same;
      }
      if (cand.length) {
        var pick = cand[0];
        res.lat = pick[3]; res.lon = pick[4]; res.level = "road";
        if (!res.district) res.district = pick[1];
        if (!res.region) res.region = pick[0];
      }
    }
    if (res.lat == null && region) {
      var areas = AREAS[region] || {};
      for (var k in areas) if (a.indexOf(k) >= 0) { res.lat = areas[k][0]; res.lon = areas[k][1]; res.level = "area"; break; }
    }
    if (res.lat == null && district && region) {
      var distMap = DISTRICTS[region];
      var c = distMap && distMap[district];
      if (c && c.length >= 2) {
        res.lat = c[0]; res.lon = c[1]; res.level = "district";
        if (base) { var h = hashStr(base); res.lat += ((h % 1000) / 1000 - 0.5) * 0.012; res.lon += (((h >>> 10) % 1000) / 1000 - 0.5) * 0.012; res.level = "road-est"; }
      }
    }
    if (res.lat == null && region) {
      if (region === "桃園") { res.lat = 24.9937; res.lon = 121.3010; }
      else if (region === "台中") { res.lat = 24.1477; res.lon = 120.6736; }
      else {
        var A2 = adminApi();
        var cc = A2 && (A2.cityCenter(region) || A2.cityCenter(region + "市") || A2.cityCenter(region + "縣"));
        if (cc) { res.lat = cc[0]; res.lon = cc[1]; }
      }
      if (res.lat != null) res.level = "region";
    }
    if (res.lat == null) {
      var A3 = adminApi();
      var parsed = A3 ? A3.parseAdmin(a) : null;
      if (parsed && !parsed.unknownCity) {
        var cc2 = A3.cityCenter(parsed.city);
        if (cc2) { res.lat = cc2[0]; res.lon = cc2[1]; res.region = regionKeyFromCity(parsed.city); res.district = parsed.unknownDistrict ? "" : parsed.district; res.level = "region"; }
      }
    }
    if (res.lat == null) { res.level = "unknown"; }
    var hn = houseNo(a);
    if (hn != null && res.level !== "unknown") {
      var off = Math.min(hn, 1200) / 1200 * 0.004;
      res.lat += off * 0.6; res.lon += off * (hn % 2 ? 1 : -1) * 0.5;
    }
    res.group = (res.region || "?") + "/" + (res.district || "?") + "/" + (base || "?");
    res.community = community(addr, note);
    return res;
  }

  function haversine(a, b) {
    if (!a || !b || a.lat == null || a.lon == null || b.lat == null || b.lon == null) return 25;
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad, dLon = (b.lon - a.lon) * toRad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function roadKm(a, b) { return haversine(a, b) * 1.35; }
  function travelMin(a, b) {
    var km = roadKm(a, b);
    if (km < 0.05) return 1;
    var speed = km < 3 ? 22 : km < 15 ? 30 : 55;
    return Math.max(2, Math.round(km / speed * 60 + 3));
  }

  function pathKm(start, pts, order) {
    var km = 0, prev = start;
    order.forEach(function (i) { km += roadKm(prev, pts[i]); prev = pts[i]; });
    return km;
  }
  function nearestNeighbor(start, pts) {
    var left = pts.map(function (_, i) { return i; }), order = [], cur = start;
    while (left.length) {
      var bi = 0, bd = Infinity;
      for (var k = 0; k < left.length; k++) {
        var d = roadKm(cur, pts[left[k]]);
        if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && String(pts[left[k]].key) < String(pts[left[bi]].key))) { bd = d; bi = k; }
      }
      var idx = left.splice(bi, 1)[0];
      order.push(idx); cur = pts[idx];
    }
    return order;
  }
  function twoOpt(start, pts, order) {
    order = order.slice();
    var n = order.length, improved = true, guard = 0;
    while (improved && guard++ < 200) {
      improved = false;
      for (var i = 0; i < n - 1; i++) {
        for (var j = i + 1; j < n; j++) {
          var a = i === 0 ? start : pts[order[i - 1]], b = pts[order[i]], c = pts[order[j]], d = j + 1 < n ? pts[order[j + 1]] : null;
          var before = roadKm(a, b) + (d ? roadKm(c, d) : 0);
          var after = roadKm(a, c) + (d ? roadKm(b, d) : 0);
          if (after < before - 1e-9) {
            var seg = order.slice(i, j + 1).reverse();
            order.splice.apply(order, [i, seg.length].concat(seg));
            improved = true;
          }
        }
      }
    }
    return order;
  }
  function clusterGroups(pts, order) {
    var out = [], seen = {};
    order.forEach(function (i) {
      if (seen[i]) return;
      var g = pts[i].group;
      var same = order.filter(function (k) { return !seen[k] && pts[k].group === g; });
      same.sort(function (x, y) {
        var cx = pts[x].community || "", cy = pts[y].community || "";
        if (cx !== cy) return cx < cy ? -1 : 1;
        var hx = pts[x].house == null ? 1e9 : pts[x].house, hy = pts[y].house == null ? 1e9 : pts[y].house;
        return hx - hy || (String(pts[x].key) < String(pts[y].key) ? -1 : 1);
      });
      same.forEach(function (k) { seen[k] = 1; out.push(k); });
    });
    return out;
  }
  function optimizeRoute(start, pts) {
    if (!pts.length) return { order: [], nnKm: 0, optKm: 0 };
    var nn = nearestNeighbor(start, pts);
    var nnKm = pathKm(start, pts, nn);
    var op = twoOpt(start, pts, nn);
    var optKm = pathKm(start, pts, op);
    var grouped = clusterGroups(pts, op);
    var gKm = pathKm(start, pts, grouped);
    // 同路／同社區集中排列，若因此多繞超過 8% 就不強制集中
    if (gKm <= optKm * 1.08) { op = grouped; optKm = gKm; }
    if (optKm > nnKm + 1e-9) { op = nn; optKm = nnKm; }
    return { order: op, nnKm: nnKm, optKm: optKm };
  }
  function defaultState() {
    return {
      version: VERSION, clients: [], origins: JSON.parse(JSON.stringify(DEFAULT_ORIGINS)),
      settings: { originId: "ty", crossRegion: false, targetMin: 7, targetMax: 8, workHours: 8, startTime: "09:00", customOrigins: [] },
      plan: null, plans: [], anonSeq: 0, anonPool: [], lastBackupAt: "", savedAt: "", progressExportedAt: ""
    };
  }
  function uid() { return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function todayStr(d) { d = d || new Date(); var p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
  function addDays(ds, n) { var p = ds.split("-").map(Number); var d = new Date(p[0], p[1] - 1, p[2] + n); return todayStr(d); }
  function randInt(n) {
    if (root.crypto && root.crypto.getRandomValues) { var a = new Uint32Array(1); root.crypto.getRandomValues(a); return a[0] % n; }
    return Math.floor(Math.random() * n);
  }
  function anonLabel(n) { var s = String(n); while (s.length < 3) s = "0" + s; return "C" + s; }
  function assignAnon(state) {
    var used = {};
    state.clients.forEach(function (c) { if (c.anon) used[String(c.anon).toUpperCase()] = 1; });
    if ((!state.anonPool || !state.anonPool.length) && !state.anonSeq && !state.clients.length) {
      var pool = []; for (var i = 1; i <= 999; i++) pool.push(i);
      for (var j = pool.length - 1; j > 0; j--) { var k = randInt(j + 1); var t = pool[j]; pool[j] = pool[k]; pool[k] = t; }
      state.anonPool = pool;
    }
    var code;
    do {
      var num;
      if (state.anonPool && state.anonPool.length) num = state.anonPool.pop();
      else { state.anonSeq = Math.max(state.anonSeq || 0, 999) + 1; num = state.anonSeq; }
      code = anonLabel(num);
    } while (used[code]);
    return code;
  }
  function ensureAnons(state) { state.clients.forEach(function (c) { if (!c.anon) c.anon = assignAnon(state); }); }

  function normType(v) {
    var s = norm(v);
    if (/丈量|測量|量尺/.test(s)) return "丈量";
    if (/拜訪|拜會|回訪|洽談|訪/.test(s)) return "拜訪";
    return "";
  }
  function normStatus(v) {
    var s = norm(v);
    if (!s) return "";
    if (/暫緩|沒案子|無案|暫停|不需要|取消/.test(s)) return "暫緩／沒案子";
    if (/已完成|完成|已丈量|已拜訪|結案/.test(s)) return "已完成";
    if (/今日已排|已排/.test(s)) return "今日已排";
    return "待排";
  }
  function clampStay(type, v) {
    var n = parseInt(toHalf(v), 10);
    var range = STAY_RANGE[type] || STAY_RANGE["拜訪"];
    if (!isFinite(n) || n <= 0) return DEFAULT_STAY[type] || 25;
    return Math.max(range[0], Math.min(range[1], n));
  }
  function nowIso() { return new Date().toISOString(); }
  function emptyHistory() { return []; }
  function normStage(v) {
    var s = norm(v);
    return STAGES.indexOf(s) >= 0 ? s : "";
  }
  function migrateStay(type, stay) {
    var n = parseInt(stay, 10);
    if (type === "拜訪" && (stay == null || stay === "" || n === 12)) return 25;
    if (type === "丈量" && (stay == null || stay === "" || n === 45)) return 75;
    return clampStay(type, stay);
  }
  function ensureClientShape(c) {
    if (!c || typeof c !== "object") return c;
    if (c.company == null) c.company = "";
    if (!Array.isArray(c.visitHistory)) c.visitHistory = [];
    if (!Array.isArray(c.orders)) c.orders = [];
    if (c.stage == null) c.stage = "";
    if (c.selectedForRoute == null) c.selectedForRoute = false;
    if (c.manuallyEdited == null) c.manuallyEdited = false;
    if (!c.fieldUpdatedAt || typeof c.fieldUpdatedAt !== "object") c.fieldUpdatedAt = {};
    if (!c.updatedAt) c.updatedAt = nowIso();
    c.type = normType(c.type) || c.type || "拜訪";
    c.stay = migrateStay(c.type, c.stay);
    return c;
  }
  function markEdited(c, fields) {
    if (!c) return c;
    var t = nowIso();
    c.manuallyEdited = true;
    c.updatedAt = t;
    if (!c.fieldUpdatedAt) c.fieldUpdatedAt = {};
    (fields || BASIC_FIELDS).forEach(function (f) { c.fieldUpdatedAt[f] = t; });
    return c;
  }
  function newClient(state, f) {
    var type = normType(f.type) || "拜訪";
    var c = {
      id: f.id || uid(), anon: "", name: norm(f.name), company: norm(f.company || ""), phone: norm(f.phone), code: norm(f.code), address: norm(f.address),
      type: type, stay: f.stay ? clampStay(type, f.stay) : DEFAULT_STAY[type], status: normStatus(f.status) || "待排",
      lastVisit: norm(f.lastVisit || ""), note: String(f.note == null ? "" : f.note).trim(), updatedAt: nowIso(),
      stage: normStage(f.stage), visitHistory: Array.isArray(f.visitHistory) ? f.visitHistory.slice() : [],
      orders: Array.isArray(f.orders) ? f.orders.slice() : [], selectedForRoute: !!f.selectedForRoute,
      manuallyEdited: !!f.manuallyEdited, fieldUpdatedAt: f.fieldUpdatedAt && typeof f.fieldUpdatedAt === "object" ? f.fieldUpdatedAt : {}
    };
    c.anon = f.anon && /^C\d{3,4}$/i.test(f.anon) && !state.clients.some(function (x) { return x.anon === String(f.anon).toUpperCase(); }) ? String(f.anon).toUpperCase() : assignAnon(state);
    return c;
  }

  var FIELD_ALIASES = {
    name: ["姓名", "客戶姓名", "名字", "客戶名稱", "名稱", "聯絡人", "業主", "客戶", "貴姓", "稱呼", "name"],
    company: ["公司", "公司名稱", "行號", "店名", "企業", "company"],
    phone: ["電話", "手機", "聯絡電話", "行動電話", "市話", "家電", "公司電話", "電話號碼", "手機號碼", "phone", "tel", "mobile"],
    code: ["內部客戶代號", "客戶代號", "客戶編號", "內部代號", "代號", "編號", "案號", "單號", "會員編號", "code"],
    address: ["地址", "住址", "客戶地址", "聯絡地址", "通訊地址", "送貨地址", "施工地址", "案場地址", "安裝地址", "裝機地址", "戶籍地址", "府上地址", "地點", "位置", "address"],
    type: ["行程類型", "類型", "行程", "工作類型", "項目", "工作項目", "服務項目", "類別", "type"],
    status: ["狀態", "進度", "進度狀態", "目前狀態", "status"],
    stay: ["停留分鐘", "停留", "預估分鐘", "停留時間"],
    note: ["備註", "說明", "註記", "備注", "附註", "注意事項", "需求", "案情", "品項", "內容", "備註事項", "note", "remark"],
    lastVisit: ["最後拜訪日期", "最後拜訪", "上次拜訪", "拜訪日期"],
    anon: ["隨機代號", "去識別代號", "匿名代號"]
  };
  var CORE_FALLBACK_FIELDS = ["name", "phone", "code", "address", "type", "status", "note"];
  function headerKey(h) {
    return norm(h).toLowerCase().replace(/[\s_\-／/]/g, "");
  }
  function isBlankCell(v) {
    var s = String(v == null ? "" : v).trim();
    if (!s) return true;
    var t = toHalf(s).replace(/\s+/g, "").toLowerCase();
    if (!t) return true;
    if (/^[\-—–－_./\\*＊]+$/.test(t)) return true;
    return /^(無|没有|沒有|n\/a|na|null|undefined|none|nil|空白)$/.test(t);
  }
  function aliasScore(header, field) {
    var h = headerKey(header);
    if (!h) return 0;
    var al = FIELD_ALIASES[field] || [];
    var best = 0;
    for (var k = 0; k < al.length; k++) {
      var a = headerKey(al[k]);
      if (!a) continue;
      if (h === a) best = Math.max(best, 10000 - k);
      else if (a.length >= 2 && h.indexOf(a) >= 0) best = Math.max(best, 1000 + a.length * 20 - k);
    }
    if (field === "address" && /地址|住址/.test(h)) best = Math.max(best, 1800);
    if (field === "phone" && /電話|手機|市話/.test(h)) best = Math.max(best, 1800);
    return best;
  }
  function bestFieldForHeader(header) {
    var bestF = null, bestS = 0;
    Object.keys(FIELD_ALIASES).forEach(function (f) {
      var s = aliasScore(header, f);
      if (s > bestS) { bestS = s; bestF = f; }
    });
    return bestS > 0 ? bestF : null;
  }
  function headerMatchKind(header, field) {
    var h = headerKey(header);
    if (!h) return "";
    var al = FIELD_ALIASES[field] || [];
    for (var k = 0; k < al.length; k++) {
      var a = headerKey(al[k]);
      if (!a) continue;
      if (h === a) return "strong";
      if (a.length >= 2 && h.indexOf(a) >= 0) return "weak";
    }
    if (field === "address" && /地址|住址/.test(h)) return "weak";
    if (field === "phone" && /電話|手機|市話/.test(h)) return "weak";
    return "";
  }
  function guessMapping(headers) {
    var map = {}, bestScore = {};
    (headers || []).forEach(function (h, i) {
      var f = bestFieldForHeader(h);
      if (!f) return;
      var s = aliasScore(h, f);
      if (map[f] == null || s > bestScore[f] || (s === bestScore[f] && i < map[f])) {
        map[f] = i;
        bestScore[f] = s;
      }
    });
    return map;
  }
  function looksLikeTwAddress(v) {
    var a = norm(v);
    if (!a || a.length < 4) return false;
    if (/[縣市區鄉鎮]/.test(a) && /[路街道巷弄號樓]/.test(a)) return true;
    if (/[路街道].*\d+\s*號/.test(a)) return true;
    if (/(特區|重劃區|社區|大樓|商圈|園區).{0,12}\d+/.test(a) && /號|樓/.test(a)) return true;
    return false;
  }
  function looksLikeTwPhone(v) {
    var raw = toHalf(v);
    var d = digits(raw);
    if (/^09\d{8}$/.test(d) || /^8869\d{8}$/.test(d) || /^0[2-8]\d{7,8}$/.test(d)) return true;
    if (/09\d{8}/.test(d) || /8869\d{8}/.test(d)) return true;
    var m = raw.match(/0[2-8][\d\-\s]{7,12}/);
    if (m && /^0[2-8]\d{7,8}$/.test(digits(m[0]))) return true;
    return false;
  }
  function looksLikeTypeValue(v) {
    var s = norm(v);
    return /^(丈量|拜訪|安裝|維修)$/.test(s) || /^(丈量|拜訪|安裝|維修)[\s\/、,，]/.test(s);
  }
  function looksLikeNameValue(v) {
    var s = norm(v);
    if (!s || looksLikeTwAddress(s) || looksLikeTwPhone(s) || looksLikeTypeValue(s)) return false;
    if (/[路街號區市縣鄉鎮巷弄樓]/.test(s)) return false;
    if (/(先生|小姐|太太|女士|師傅|店長)$/.test(s) && /^[\u4e00-\u9fff]{2,8}(先生|小姐|太太|女士|師傅|店長)$/.test(s)) return true;
    return /^[\u4e00-\u9fff]{2,4}$/.test(s);
  }
  function looksLikeCodeValue(v) {
    var s = norm(v).replace(/\s/g, "");
    return /^[A-Za-z]{1,4}[-_]?\d{2,6}$/.test(s);
  }
  function columnSample(rows, headerRow, col) {
    var start = headerRow >= 0 ? headerRow + 1 : 0;
    var end = Math.min(rows.length, start + 40);
    var nonempty = 0, address = 0, phone = 0, type = 0, name = 0, code = 0;
    for (var r = start; r < end; r++) {
      var v = cellAt(rows[r] || [], col);
      if (isBlankCell(v)) continue;
      nonempty++;
      if (looksLikeTwAddress(v)) address++;
      if (looksLikeTwPhone(v)) phone++;
      if (looksLikeTypeValue(v)) type++;
      if (looksLikeNameValue(v)) name++;
      if (looksLikeCodeValue(v)) code++;
    }
    return { nonempty: nonempty, address: address, phone: phone, type: type, name: name, code: code };
  }
  function contentHits(stat, key) {
    var hits = stat[key] || 0;
    return !!(stat.nonempty && hits >= 1 && hits / stat.nonempty >= 0.3);
  }
  function bestContentField(stat, allowName, allowCode) {
    if (contentHits(stat, "phone")) return "phone";
    if (contentHits(stat, "address")) return "address";
    if (contentHits(stat, "type")) return "type";
    if (allowCode && contentHits(stat, "code")) return "code";
    if (allowName && contentHits(stat, "name")) return "name";
    return "";
  }
  function tableWidth(rows, headers, headerRow) {
    var n = (headers || []).length;
    var start = headerRow >= 0 ? headerRow + 1 : 0;
    for (var r = start; r < rows.length; r++) n = Math.max(n, (rows[r] || []).length);
    return n;
  }
  function fieldColumns(headers, field, map) {
    var cols = [], seen = {}, claimed = {};
    var primary = map && map[field] != null && map[field] !== "" ? +map[field] : null;
    if (primary != null && isFinite(primary)) { cols.push(primary); seen[primary] = 1; }
    if (map) Object.keys(map).forEach(function (f) {
      if (f !== field && map[f] != null && map[f] !== "") claimed[+map[f]] = 1;
    });
    (headers || []).forEach(function (h, i) {
      if (seen[i] || claimed[i]) return;
      if (bestFieldForHeader(h) === field) { cols.push(i); seen[i] = 1; return; }
      if (field === "address" && /地址|住址/.test(headerKey(h)) && !bestFieldForHeader(h)) { cols.push(i); seen[i] = 1; }
    });
    return cols;
  }
  function inferFieldColumns(rows, headers, headerRow, map, mappingLocked) {
    var cols = {};
    Object.keys(FIELD_ALIASES).forEach(function (f) {
      if (CORE_FALLBACK_FIELDS.indexOf(f) >= 0) {
        if (mappingLocked && (map[f] == null || map[f] === "")) cols[f] = [];
        else cols[f] = fieldColumns(headers, f, map);
      } else if (map[f] != null && map[f] !== "") cols[f] = [+map[f]];
      else cols[f] = [];
    });
    var width = tableWidth(rows, headers, headerRow);
    var owner = {}, strong = {};
    Object.keys(cols).forEach(function (f) {
      (cols[f] || []).forEach(function (i) {
        owner[i] = f;
        if (headers[i] && headerMatchKind(headers[i], f) === "strong") strong[i] = f;
      });
    });
    function addCol(field, i) {
      if (!cols[field]) cols[field] = [];
      if (cols[field].indexOf(i) < 0) cols[field].push(i);
      owner[i] = field;
    }
    function removeCol(field, i) {
      cols[field] = (cols[field] || []).filter(function (x) { return x !== i; });
      if (owner[i] === field) delete owner[i];
    }
    function tryAssign(i, inferred) {
      if (!inferred) return;
      if (mappingLocked && (map[inferred] == null || map[inferred] === "") && CORE_FALLBACK_FIELDS.indexOf(inferred) >= 0) return;
      if (mappingLocked && owner[i] && map[owner[i]] === i && owner[i] !== inferred) return;
      if (strong[i] && strong[i] !== inferred) return;
      if (owner[i] && owner[i] !== inferred) {
        if (strong[i]) return;
        var prev = owner[i];
        removeCol(prev, i);
        if (map[prev] === i) delete map[prev];
      }
      addCol(inferred, i);
    }
    for (var i = 0; i < width; i++) {
      var stat = columnSample(rows, headerRow, i);
      tryAssign(i, bestContentField(stat, false, false));
    }
    ["address", "phone", "type"].forEach(function (field) {
      if (mappingLocked && (map[field] == null || map[field] === "")) return;
      for (var c = 0; c < width; c++) {
        if (strong[c] && strong[c] !== field) continue;
        var st = columnSample(rows, headerRow, c);
        if (!contentHits(st, field)) continue;
        tryAssign(c, field);
      }
    });
    var nameFound = (cols.name || []).length > 0;
    var codeFound = (cols.code || []).length > 0;
    if (!nameFound || !codeFound) {
      for (var n = 0; n < width; n++) {
        if (owner[n]) continue;
        var ns = columnSample(rows, headerRow, n);
        if (!codeFound && contentHits(ns, "code")) { tryAssign(n, "code"); codeFound = true; continue; }
        if (!nameFound && contentHits(ns, "name")) { tryAssign(n, "name"); nameFound = true; }
      }
    }
    Object.keys(map).forEach(function (f) {
      if (map[f] != null && cols[f] && cols[f].indexOf(+map[f]) < 0) delete map[f];
    });
    Object.keys(cols).forEach(function (f) {
      if ((map[f] == null || map[f] === "") && cols[f] && cols[f].length) map[f] = cols[f][0];
    });
    return cols;
  }
  function inferMapping(rows, headerRow) {
    if (headerRow == null) headerRow = findHeaderRow(rows);
    var headers = headerRow >= 0 ? (rows[headerRow] || []) : [];
    var map = guessMapping(headers);
    inferFieldColumns(rows, headers, headerRow, map, false);
    return map;
  }
  function cellAt(row, i) {
    return row[i] == null ? "" : String(row[i]).trim();
  }
  function firstFilled(row, cols) {
    for (var i = 0; i < cols.length; i++) {
      var v = cellAt(row, cols[i]);
      if (!isBlankCell(v)) return v;
    }
    return "";
  }
  function samePhone(a, b) {
    var da = normPhone(a), db = normPhone(b);
    if (da && db) return da === db;
    return norm(a) === norm(b);
  }
  function appendNote(note, piece) {
    piece = String(piece == null ? "" : piece).trim();
    if (!piece || isBlankCell(piece)) return note || "";
    if (!note) return piece;
    if (note.indexOf(piece) >= 0) return note;
    return note + "；" + piece;
  }
  function extraFieldNote(header, field, value) {
    var label = norm(header);
    if (!label) label = field === "address" ? "另一地址" : "另一電話";
    return label + "：" + value;
  }
  function rowLooksLikeData(row) {
    var nonempty = 0, hits = 0;
    (row || []).forEach(function (cell) {
      var v = String(cell == null ? "" : cell).trim();
      if (isBlankCell(v)) return;
      nonempty++;
      if (looksLikeTwAddress(v) || looksLikeTwPhone(v) || looksLikeNameValue(v) || looksLikeCodeValue(v) || looksLikeTypeValue(v)) hits++;
    });
    return nonempty > 0 && hits / nonempty >= 0.4;
  }
  function rowLooksLikeHeader(row) {
    var m = guessMapping(row || []);
    if ((m.name != null || m.code != null || m.phone != null) && (m.address != null || m.phone != null || m.name != null)) return true;
    if (rowLooksLikeData(row)) return false;
    var labels = 0, nonempty = 0;
    (row || []).forEach(function (cell) {
      var v = String(cell == null ? "" : cell).trim();
      if (!v) return;
      nonempty++;
      if (v.length <= 12 && !looksLikeTwAddress(v) && !looksLikeTwPhone(v)) labels++;
    });
    return nonempty > 0 && labels === nonempty;
  }
  function findHeaderRow(rows) {
    for (var r = 0; r < Math.min(rows.length, 10); r++) {
      if (rowLooksLikeHeader(rows[r] || [])) return r;
    }
    if (rows[0] && rowLooksLikeData(rows[0])) return -1;
    return 0;
  }
  function classifiedIndex(cols) {
    var claimed = {};
    Object.keys(cols || {}).forEach(function (f) {
      (cols[f] || []).forEach(function (i) { claimed[i] = f; });
    });
    return claimed;
  }
  function rescueRowFields(row, rec, cols, headers) {
    var claimed = classifiedIndex(cols);
    var width = Math.max(row.length, (headers || []).length);
    if (!rec.address) {
      for (var i = 0; i < width; i++) {
        if (claimed[i] && claimed[i] !== "note") continue;
        var v = cellAt(row, i);
        if (!isBlankCell(v) && looksLikeTwAddress(v)) { rec.address = v; break; }
      }
    }
    if (!rec.phone) {
      for (var j = 0; j < width; j++) {
        if (claimed[j] && claimed[j] !== "note") continue;
        var p = cellAt(row, j);
        if (!isBlankCell(p) && looksLikeTwPhone(p)) { rec.phone = p; break; }
      }
    }
  }
  function rowsToRecords(rows, mapping, headerRow) {
    if (headerRow == null) headerRow = findHeaderRow(rows);
    var headers = headerRow >= 0 ? (rows[headerRow] || []) : [];
    var map = mapping ? Object.assign({}, mapping) : guessMapping(headers);
    var cols = inferFieldColumns(rows, headers, headerRow, map, !!mapping);
    var out = [];
    var start = headerRow >= 0 ? headerRow + 1 : 0;
    for (var r = start; r < rows.length; r++) {
      var row = rows[r] || [];
      var rec = {};
      ["name", "company", "code", "type", "status"].forEach(function (f) {
        rec[f] = firstFilled(row, cols[f] || []);
      });
      rec.address = firstFilled(row, cols.address || []);
      rec.phone = firstFilled(row, cols.phone || []);
      rescueRowFields(row, rec, cols, headers);
      var extras = [];
      (cols.address || []).forEach(function (ci) {
        var v = cellAt(row, ci);
        if (isBlankCell(v) || !rec.address) return;
        if (norm(v) === norm(rec.address)) return;
        extras.push(extraFieldNote(headers[ci], "address", v));
      });
      (cols.phone || []).forEach(function (ci) {
        var v = cellAt(row, ci);
        if (isBlankCell(v) || !rec.phone) return;
        if (samePhone(v, rec.phone)) return;
        extras.push(extraFieldNote(headers[ci], "phone", v));
      });
      var note = "";
      var noteCols = cols.note || [];
      if (mapping && (mapping.note == null || mapping.note === "") && extras.length) noteCols = [];
      noteCols.forEach(function (ci) {
        var v = cellAt(row, ci);
        if (!isBlankCell(v)) note = appendNote(note, v);
      });
      extras.forEach(function (piece) { note = appendNote(note, piece); });
      rec.note = note;
      ["stay", "lastVisit", "anon"].forEach(function (f) {
        if (cols[f] && cols[f].length) rec[f] = firstFilled(row, cols[f]);
      });
      if (!rec.name && !rec.phone && !rec.code && !rec.address) continue;
      rec._row = r + 1;
      out.push(rec);
    }
    return { records: out, mapping: map, headers: headers, headerRow: headerRow };
  }
  function keyCode(c) { return norm(c).toUpperCase().replace(/\s/g, ""); }
  function keyNP(n, p) { var nn = normName(n); var pp = normPhone(p); return nn && pp ? nn + "|" + pp : ""; }

  var STATUS_RANK = { "待排": 1, "暫緩／沒案子": 2, "今日已排": 3, "已完成": 4 };
  function statusRank(s) { return STATUS_RANK[s] || 0; }
  function filled(v) { return !isBlankCell(v); }
  function codeConflict(a, b) {
    var ca = filled(a) ? keyCode(a) : "", cb = filled(b) ? keyCode(b) : "";
    return !!(ca && cb && ca !== cb);
  }
  function phoneConflict(a, b) {
    var pa = filled(a) ? normPhone(a) : "", pb = filled(b) ? normPhone(b) : "";
    return !!(pa && pb && pa !== pb);
  }
  function addrConflict(a, b) {
    var aa = filled(a) ? normAddr(a) : "", ab = filled(b) ? normAddr(b) : "";
    return !!(aa && ab && aa !== ab);
  }
  function identityConflict(a, b) {
    return codeConflict(a.code, b.code) || phoneConflict(a.phone, b.phone) || addrConflict(a.address, b.address);
  }
  function namesEqual(a, b) {
    var na = normName(a), nb = normName(b);
    return !!(na && nb && na === nb);
  }
  function namesCompatibleAddr(a, b) {
    var na = normName(a), nb = normName(b);
    if (!na || !nb) return true;
    return na === nb;
  }
  function validMatchPhone(p) {
    var d = normPhone(p);
    return d.length === 9 || d.length === 10;
  }
  function sameValidPhone(a, b) {
    return validMatchPhone(a) && validMatchPhone(b) && normPhone(a) === normPhone(b);
  }
  function addrHasFeature(a) {
    var n = normAddr(a);
    return !!(n && /[路街道巷弄號樓]/.test(n));
  }
  function moreCompleteText(a, b, normFn) {
    var aa = filled(a) ? String(a).trim() : "", bb = filled(b) ? String(b).trim() : "";
    if (!aa) return bb;
    if (!bb) return aa;
    var na = normFn(aa), nb = normFn(bb);
    if (na === nb) return aa.length >= bb.length ? aa : bb;
    if (na && nb && (na.indexOf(nb) >= 0 || nb.indexOf(na) >= 0)) return na.length >= nb.length ? aa : bb;
    return na.length >= nb.length ? aa : bb;
  }
  function laterDate(a, b) {
    var aa = filled(a) ? String(a).trim() : "", bb = filled(b) ? String(b).trim() : "";
    if (!aa) return bb;
    if (!bb) return aa;
    return aa >= bb ? aa : bb;
  }
  function mergeClientFields(ex, incoming, opts) {
    opts = opts || {};
    var changed = false, keptProgress = 0;
    var nextName = moreCompleteText(ex.name, incoming.name, normName);
    if (nextName && nextName !== ex.name) { ex.name = nextName; changed = true; }
    if (!filled(ex.code) && filled(incoming.code)) { ex.code = norm(incoming.code); changed = true; }
    else if (filled(ex.code) && filled(incoming.code) && keyCode(ex.code) === keyCode(incoming.code)) {
      var nextCode = moreCompleteText(ex.code, incoming.code, keyCode);
      if (nextCode !== ex.code) { ex.code = nextCode; changed = true; }
    }
    function mergeAltField(field, normFn, label) {
      var cur = ex[field], nxt = incoming[field];
      if (!filled(nxt)) return;
      if (!filled(cur)) { ex[field] = field === "phone" || field === "address" ? String(nxt).trim() : norm(nxt); changed = true; return; }
      if (normFn(cur) === normFn(nxt)) {
        var sameKeep = moreCompleteText(cur, nxt, normFn);
        if (sameKeep !== cur) { ex[field] = sameKeep; changed = true; }
        return;
      }
      var keep = moreCompleteText(cur, nxt, normFn);
      var drop = keep === String(cur).trim() || normFn(keep) === normFn(cur) ? nxt : cur;
      if (keep !== cur) { ex[field] = keep; changed = true; }
      var noted = appendNote(ex.note, (label ? label + "：" : "") + String(drop).trim());
      if (noted !== ex.note) { ex.note = noted; changed = true; }
    }
    mergeAltField("phone", normPhone, "另一電話");
    mergeAltField("address", normAddr, "另一地址");
    var t = incoming.type ? normType(incoming.type) : "";
    if (t && !ex.type) { ex.type = t; if (!incoming.stay) ex.stay = DEFAULT_STAY[t]; changed = true; }
    else if (t && t !== ex.type && opts.overwriteType) { ex.type = t; if (!incoming.stay) ex.stay = DEFAULT_STAY[t]; changed = true; }
    if (incoming.stay && clampStay(ex.type, incoming.stay) !== ex.stay && opts.overwriteStay) { ex.stay = clampStay(ex.type, incoming.stay); changed = true; }
    if (filled(incoming.note)) {
      var mergedNote = appendNote(ex.note, incoming.note);
      if (mergedNote !== ex.note) { ex.note = mergedNote; changed = true; }
    }
    var nextVisit = laterDate(ex.lastVisit, incoming.lastVisit);
    if (nextVisit !== (ex.lastVisit || "")) { ex.lastVisit = nextVisit; changed = true; }
    var st = incoming.status ? normStatus(incoming.status) : "";
    if (st && st !== ex.status) {
      if (opts.overwriteStatus) { ex.status = st; changed = true; }
      else if (statusRank(st) > statusRank(ex.status)) { ex.status = st; changed = true; }
      else keptProgress++;
    }
    return { changed: changed, keptProgress: keptProgress };
  }
  function findStrongMatch(clients, r) {
    var i, c;
    if (r.anon) {
      var wantAnon = String(r.anon).toUpperCase();
      for (i = 0; i < clients.length; i++) if (clients[i].anon && String(clients[i].anon).toUpperCase() === wantAnon) return clients[i];
    }
    if (filled(r.code)) {
      var wantCode = keyCode(r.code);
      for (i = 0; i < clients.length; i++) if (filled(clients[i].code) && keyCode(clients[i].code) === wantCode) return clients[i];
    }
    var rn = normName(r.name), rp = normPhone(r.phone), ra = normAddr(r.address);
    if (rn && rp) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (normName(c.name) === rn && normPhone(c.phone) === rp && !codeConflict(c.code, r.code)) return c;
      }
    }
    if (rn && ra) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (normName(c.name) === rn && filled(c.address) && normAddr(c.address) === ra && !codeConflict(c.code, r.code) && !phoneConflict(c.phone, r.phone)) return c;
      }
    }
    if (validMatchPhone(r.phone)) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (sameValidPhone(c.phone, r.phone) && !codeConflict(c.code, r.code)) return c;
      }
    }
    if (addrHasFeature(r.address)) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (addrHasFeature(c.address) && normAddr(c.address) === ra && namesCompatibleAddr(c.name, r.name) && !codeConflict(c.code, r.code) && !phoneConflict(c.phone, r.phone)) return c;
      }
    }
    return null;
  }
  function findFillMatch(clients, r) {
    var rn = normName(r.name);
    if (!rn) return null;
    var sameName = clients.filter(function (c) { return normName(c.name) === rn; });
    var compatible = sameName.filter(function (c) { return !identityConflict(c, r); });
    return compatible.length === 1 ? compatible[0] : null;
  }
  function findExistingClient(clients, r) {
    return findStrongMatch(clients, r) || findFillMatch(clients, r);
  }
  function completenessScore(c) {
    return (filled(c.code) ? 4 : 0) + (filled(c.phone) ? 3 : 0) + (filled(c.address) ? 3 : 0) + (filled(c.name) ? 1 : 0) + statusRank(c.status);
  }
  function remapClientRefs(state, idMap, anonMap) {
    function walk(node, skipClients) {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) { node.forEach(function (x) { walk(x, false); }); return; }
      if (node.id && idMap[node.id]) node.id = idMap[node.id];
      if (node.clientId && idMap[node.clientId]) node.clientId = idMap[node.clientId];
      if (node.anon) {
        var mapped = anonMap[String(node.anon).toUpperCase()];
        if (mapped) node.anon = mapped;
      }
      Object.keys(node).forEach(function (k) {
        if (skipClients && k === "clients") return;
        walk(node[k], false);
      });
    }
    walk(state, true);
  }
  function dedupeStopList(stops) {
    if (!Array.isArray(stops)) return stops;
    var seen = {}, out = [];
    stops.forEach(function (s) {
      if (!s) return;
      var key = s.id || (s.anon ? "anon:" + String(s.anon).toUpperCase() : "");
      if (!key) { out.push(s); return; }
      if (seen[key]) {
        if (s.state === "done") seen[key].state = "done";
        return;
      }
      seen[key] = s;
      out.push(s);
    });
    return out;
  }
  function dedupePlanRefs(state) {
    if (state.plan && Array.isArray(state.plan.stops)) state.plan.stops = dedupeStopList(state.plan.stops);
    (state.plans || []).forEach(function (p) {
      if (p && Array.isArray(p.stops)) p.stops = dedupeStopList(p.stops);
    });
  }
  function absorbClient(state, keep, drop, idMap, anonMap) {
    mergeClientFields(keep, drop, {});
    if (drop.id && keep.id && drop.id !== keep.id) idMap[drop.id] = keep.id;
    if (drop.anon && keep.anon && String(drop.anon).toUpperCase() !== String(keep.anon).toUpperCase()) {
      anonMap[String(drop.anon).toUpperCase()] = keep.anon;
    }
    keep.updatedAt = new Date().toISOString();
  }
  function dedupeClients(state) {
    state = state || {};
    if (!Array.isArray(state.clients)) state.clients = [];
    var beforeCount = state.clients.length;
    var mergedCount = 0;
    var idMap = {}, anonMap = {};
    var guard = 0;
    var changed = true;
    while (changed && guard < 10000) {
      changed = false;
      guard++;
      var i, j, a, b, keep, drop;
      for (i = 0; i < state.clients.length && !changed; i++) {
        for (j = i + 1; j < state.clients.length; j++) {
          a = state.clients[i]; b = state.clients[j];
          if (findStrongMatch([a], b) || findStrongMatch([b], a)) {
            keep = completenessScore(a) >= completenessScore(b) ? a : b;
            drop = keep === a ? b : a;
            absorbClient(state, keep, drop, idMap, anonMap);
            state.clients = state.clients.filter(function (c) { return c !== drop; });
            mergedCount++;
            changed = true;
            break;
          }
        }
      }
      if (changed) continue;
      var groups = {};
      state.clients.forEach(function (c) {
        var n = normName(c.name);
        if (!n) return;
        if (!groups[n]) groups[n] = [];
        groups[n].push(c);
      });
      Object.keys(groups).forEach(function (n) {
        if (changed) return;
        var group = groups[n].slice().sort(function (x, y) { return completenessScore(y) - completenessScore(x); });
        if (group.length < 2) return;
        var clusters = [];
        group.forEach(function (c) {
          var matching = clusters.filter(function (cl) { return cl.every(function (m) { return !identityConflict(m, c); }); });
          if (matching.length === 1) matching[0].push(c);
          else if (matching.length === 0) clusters.push([c]);
        });
        clusters.forEach(function (cl) {
          if (changed || cl.length < 2) return;
          keep = cl[0];
          for (var k = 1; k < cl.length; k++) {
            drop = cl[k];
            absorbClient(state, keep, drop, idMap, anonMap);
            state.clients = state.clients.filter(function (c) { return c !== drop; });
            mergedCount++;
            changed = true;
          }
        });
      });
    }
    if (mergedCount) {
      remapClientRefs(state, idMap, anonMap);
      dedupePlanRefs(state);
    }
    ensureAnons(state);
    return { mergedCount: mergedCount, beforeCount: beforeCount, afterCount: state.clients.length };
  }

  function findExistingForImport(clients, r) {
    var i, c;
    if (filled(r.code)) {
      var wantCode = keyCode(r.code);
      for (i = 0; i < clients.length; i++) if (filled(clients[i].code) && keyCode(clients[i].code) === wantCode) return clients[i];
    }
    if (validMatchPhone(r.phone)) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (sameValidPhone(c.phone, r.phone) && !codeConflict(c.code, r.code)) return c;
      }
    }
    var rn = normName(r.name), ra = normAddr(r.address);
    if (rn && ra) {
      for (i = 0; i < clients.length; i++) {
        c = clients[i];
        if (normName(c.name) === rn && filled(c.address) && normAddr(c.address) === ra) return c;
      }
    }
    return findExistingClient(clients, r);
  }
  function fillBlankFields(ex, incoming) {
    ensureClientShape(ex);
    var changed = false;
    ["name", "company", "phone", "address", "code", "note", "type"].forEach(function (f) {
      if (!filled(ex[f]) && filled(incoming[f])) {
        ex[f] = f === "note" ? String(incoming[f]).trim() : (f === "type" ? (normType(incoming[f]) || ex[f]) : norm(incoming[f]));
        changed = true;
      }
    });
    if (!filled(ex.stage) && filled(incoming.stage) && normStage(incoming.stage)) { ex.stage = normStage(incoming.stage); changed = true; }
    if ((!ex.stay || !isFinite(+ex.stay)) && incoming.stay) { ex.stay = clampStay(ex.type, incoming.stay); changed = true; }
    return changed;
  }
  function mergeRecords(state, records, opts) {
    opts = opts || {};
    var appendSafe = opts.appendSafe !== false;
    var rep = { added: 0, updated: 0, unchanged: 0, dupInFile: 0, skipped: 0, keptProgress: 0, keptExisting: 0, warnings: [] };
    var seenInFile = {};
    records.forEach(function (r) {
      var knp = keyNP(r.name, r.phone);
      var fkey = r.anon ? "anon:" + String(r.anon).toUpperCase() : r.code ? "c:" + keyCode(r.code) : knp ? "n:" + knp : "a:" + normName(r.name) + "|" + normAddr(r.address);
      if (seenInFile[fkey]) rep.dupInFile++;
      seenInFile[fkey] = 1;
      var ex = appendSafe ? findExistingForImport(state.clients, r) : findExistingClient(state.clients, r);
      if (ex) {
        ensureClientShape(ex);
        if (appendSafe) {
          var filledAny = fillBlankFields(ex, r);
          rep.keptExisting++;
          if (filledAny) { rep.updated++; } else rep.unchanged++;
        } else {
          var merged = mergeClientFields(ex, r, opts);
          if (merged.keptProgress) rep.keptProgress += merged.keptProgress;
          if (merged.changed) { rep.updated++; ex.updatedAt = nowIso(); } else rep.unchanged++;
        }
      } else {
        if (!r.name && !r.code) { rep.skipped++; rep.warnings.push("第 " + r._row + " 列沒有姓名也沒有代號，已略過"); return; }
        state.clients.push(newClient(state, r));
        rep.added++;
      }
    });
    ensureAnons(state);
    if (!appendSafe) dedupeClients(state);
    return rep;
  }
  function parseCSV(text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else {
        if (ch === '"') q = true;
        else if (ch === "," || ch === "\t") { row.push(cur); cur = ""; }
        else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
        else cur += ch;
      }
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }
  function decodeCSVBytes(u8) {
    var utf = new TextDecoder("utf-8").decode(u8);
    if (utf.indexOf("\uFFFD") >= 0) { try { return new TextDecoder("big5").decode(u8); } catch (e) { return utf; } }
    return utf;
  }
  function xmlUnescape(s) {
    return s.replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(parseInt(d, 10)); })
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  }
  function colIndex(ref) { var n = 0; for (var i = 0; i < ref.length; i++) { var c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); } return n - 1; }
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === "undefined") throw new Error("這個瀏覽器無法解壓縮 Excel，請改用 CSV 檔。");
    var ds = new DecompressionStream("deflate-raw");
    var stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error("這不是有效的 .xlsx 檔（可能是舊版 .xls 或檔案損毀）。");
    var count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
    var files = {}, p = cdOff;
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      var nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = new TextDecoder("utf-8").decode(u8.subarray(p + 46, p + 46 + nlen));
      var lnlen = dv.getUint16(lho + 26, true), lxlen = dv.getUint16(lho + 28, true);
      var start = lho + 30 + lnlen + lxlen;
      var data = u8.subarray(start, start + csize);
      files[name] = method === 0 ? data : method === 8 ? await inflateRaw(data) : null;
      p += 46 + nlen + xlen + clen;
    }
    return files;
  }
  function textOf(xml) { return new TextDecoder("utf-8").decode(xml); }
  function parseSharedStrings(xml) {
    var out = [];
    if (!xml) return out;
    var re = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g, m;
    while ((m = re.exec(xml))) {
      var inner = m[1].replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
      var t = "", tr = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g, tm;
      while ((tm = tr.exec(inner))) t += tm[1];
      out.push(xmlUnescape(t));
    }
    return out;
  }
  function parseSheet(xml, sst) {
    var rows = [];
    var rr = /<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g, rm;
    while ((rm = rr.exec(xml))) {
      var rattr = rm[1], body = rm[2] || "";
      var rnum = (rattr.match(/\br="(\d+)"/) || [])[1];
      var ri = rnum ? +rnum - 1 : rows.length;
      var row = [];
      var cr = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g, cm;
      var auto = 0;
      while ((cm = cr.exec(body))) {
        var attr = cm[1], inner = cm[2] || "";
        var ref = (attr.match(/\br="([A-Z]+)\d+"/) || [])[1];
        var ci = ref ? colIndex(ref) : auto;
        auto = ci + 1;
        var t = (attr.match(/\bt="([^"]+)"/) || [])[1] || "";
        var v = "";
        if (t === "inlineStr") {
          var tr = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g, tm;
          while ((tm = tr.exec(inner))) v += tm[1];
          v = xmlUnescape(v);
        } else {
          var vm = inner.match(/<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/);
          v = vm ? xmlUnescape(vm[1]) : "";
          if (t === "s") v = sst[+v] != null ? sst[+v] : "";
        }
        row[ci] = v;
      }
      for (var k = 0; k < row.length; k++) if (row[k] == null) row[k] = "";
      rows[ri] = row;
    }
    for (var q = 0; q < rows.length; q++) if (!rows[q]) rows[q] = [];
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }
  async function readWorkbook(u8) {
    var files = await unzip(u8);
    var sst = parseSharedStrings(files["xl/sharedStrings.xml"] ? textOf(files["xl/sharedStrings.xml"]) : "");
    var wb = files["xl/workbook.xml"] ? textOf(files["xl/workbook.xml"]) : "";
    var rels = files["xl/_rels/workbook.xml.rels"] ? textOf(files["xl/_rels/workbook.xml.rels"]) : "";
    var sheets = [];
    var sr = /<(?:\w+:)?sheet\b([^>]*)\/?>/g, sm;
    while ((sm = sr.exec(wb))) {
      var name = xmlUnescape((sm[1].match(/\bname="([^"]*)"/) || [])[1] || "");
      var rid = (sm[1].match(/r:id="([^"]*)"/) || [])[1];
      var target = "";
      if (rid) {
        var rel = rels.match(new RegExp('<Relationship\\b[^>]*Id="' + rid + '"[^>]*>'));
        if (rel) target = (rel[0].match(/Target="([^"]*)"/) || [])[1] || "";
      }
      if (target) { target = target.replace(/^\//, ""); if (target.indexOf("xl/") !== 0) target = "xl/" + target; }
      sheets.push({ name: name, path: target });
    }
    if (!sheets.length) Object.keys(files).filter(function (f) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(f); }).sort().forEach(function (f) { sheets.push({ name: f, path: f }); });
    var out = [];
    sheets.forEach(function (s, i) {
      var path = s.path && files[s.path] ? s.path : "xl/worksheets/sheet" + (i + 1) + ".xml";
      if (!files[path]) return;
      out.push({ name: s.name, rows: parseSheet(textOf(files[path]), sst) });
    });
    if (!out.length) throw new Error("這個 Excel 檔裡沒有可讀取的工作表。");
    out.sort(function (a, b) {
      var ao = isOriginsSheetName(a.name) ? 1 : 0, bo = isOriginsSheetName(b.name) ? 1 : 0;
      if (ao !== bo) return ao - bo;
      return b.rows.length - a.rows.length;
    });
    return out;
  }
  function isOriginsSheetName(name) {
    var n = norm(name).toLowerCase().replace(/\s+/g, "");
    return n === "_origins" || n === "_出發點" || n === "出發點";
  }
  async function readTableFile(name, u8) {
    if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error("這是舊版 .xls 格式，請先另存成 .xlsx 或 .csv。");
    if (/\.(csv|txt|tsv)$/i.test(name) || u8[0] !== 0x50 || u8[1] !== 0x4b) return [{ name: name, rows: parseCSV(decodeCSVBytes(u8)) }];
    return readWorkbook(u8);
  }

  var CRC_T = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(entries) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    entries.forEach(function (e) {
      var name = enc.encode(e.name), data = enc.encode(e.data), crc = crc32(data);
      var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true); dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true); lh.set(name, 30);
      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true); cv.setUint16(14, 0x21, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, off, true); ch.set(name, 46);
      parts.push(lh, data); central.push(ch); off += lh.length + data.length;
    });
    var cdSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    var end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true);
    var total = off + cdSize + 22, out = new Uint8Array(total), p = 0;
    parts.concat(central, [end]).forEach(function (x) { out.set(x, p); p += x.length; });
    return out;
  }
  function xesc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ""); }
  function colLetter(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function buildXlsx(sheets) {
    var wbSheets = [], rels = [], ctSheets = [], files = [];
    sheets.forEach(function (sh, si) {
      var rows = [sh.columns].concat(sh.rows);
      var xml = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'];
      rows.forEach(function (r, ri) {
        xml.push('<row r="' + (ri + 1) + '">');
        r.forEach(function (v, ci) {
          var ref = colLetter(ci) + (ri + 1);
          if (typeof v === "number" && isFinite(v)) xml.push('<c r="' + ref + '"><v>' + v + '</v></c>');
          else xml.push('<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(v) + '</t></is></c>');
        });
        xml.push('</row>');
      });
      xml.push('</sheetData></worksheet>');
      files.push({ name: "xl/worksheets/sheet" + (si + 1) + ".xml", data: xml.join("") });
      wbSheets.push('<sheet name="' + xesc(sh.name || ("工作表" + (si + 1))) + '" sheetId="' + (si + 1) + '" r:id="rId' + (si + 1) + '"/>');
      rels.push('<Relationship Id="rId' + (si + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (si + 1) + '.xml"/>');
      ctSheets.push('<Override PartName="/xl/worksheets/sheet' + (si + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
    });
    files.unshift({ name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + ctSheets.join("") + '</Types>' });
    files.push({ name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: "xl/workbook.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + wbSheets.join("") + '</sheets></workbook>' });
    files.push({ name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join("") + '</Relationships>' });
    return zipStore(files);
  }
  var EXPORT_COLS = ["隨機代號", "姓名", "電話", "內部客戶代號", "地址", "行程類型", "停留分鐘", "狀態", "最後拜訪日期", "備註"];
  function exportRows(state) {
    return state.clients.map(function (c) { return [c.anon, c.name, c.phone, c.code, c.address, c.type, c.stay, c.status, c.lastVisit || "", c.note || ""]; });
  }
  function exportXlsx(state) {
    var planRows = [];
    if (state.plan) state.plan.stops.forEach(function (s, i) { var c = findById(state, s.id); if (c) planRows.push([i + 1, c.anon, c.name, c.phone, c.address, c.type, s.arrive || "", s.leave || "", s.state === "done" ? "已完成" : s.state === "skipped" ? "改期" : "未完成"]); });
    return buildXlsx([
      { name: "客戶名單", columns: EXPORT_COLS, rows: exportRows(state) },
      { name: "今日排程", columns: ["順序", "隨機代號", "姓名", "電話", "地址", "行程類型", "預估到達", "預估離開", "進度"], rows: planRows }
    ]);
  }
  function csvCell(v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function exportCSV(state) { return "\uFEFF" + [EXPORT_COLS].concat(exportRows(state)).map(function (r) { return r.map(csvCell).join(","); }).join("\r\n"); }
  function exportBackup(state) {
    state.savedAt = new Date().toISOString();
    return JSON.stringify({ kind: "visit-schedule-backup", version: VERSION, exportedAt: state.savedAt, state: stripCache(state) }, null, 1);
  }
  function stripCache(state) {
    var s = JSON.parse(JSON.stringify(state));
    (s.clients || []).forEach(function (c) { delete c._geo; delete c._geoFor; });
    return s;
  }
  function parseBackup(text) {
    var j = JSON.parse(text);
    if (j && j.kind === "visit-schedule-backup" && j.state) return { type: "backup", state: j.state };
    if (j && j.kind === "visit-schedule-progress") return { type: "progress", progress: j };
    if (j && Array.isArray(j.clients)) return { type: "backup", state: j };
    throw new Error("這不是外訪排程的備份或進度檔。");
  }
  function progressSnapshot(state) {
    return {
      kind: "visit-schedule-progress", version: VERSION, exportedAt: new Date().toISOString(),
      clients: stripCache(state).clients,
      settings: state.settings, origins: state.origins, plan: state.plan, plans: state.plans || [], anonPool: state.anonPool, anonSeq: state.anonSeq
    };
  }
  function visitKey(v) { return String((v && v.at) || "") + "|" + String((v && v.type) || ""); }
  function orderKey(o) { return String((o && o.date) || "") + "|" + String((o && o.item) || "") + "|" + String((o && o.amount) != null ? o.amount : ""); }
  function unionByKey(a, b, keyFn) {
    var out = [], seen = {};
    (a || []).concat(b || []).forEach(function (item) {
      if (!item) return;
      var k = keyFn(item);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(item);
    });
    return out;
  }
  function newerStamp(a, b) {
    var aa = a || "", bb = b || "";
    if (!aa) return false;
    if (!bb) return true;
    return aa > bb;
  }
  function smartMergeClient(ex, incoming) {
    ensureClientShape(ex);
    ensureClientShape(incoming);
    var addedHist = 0;
    var beforeH = ex.visitHistory.length, beforeO = ex.orders.length;
    var localNewer = newerStamp(ex.updatedAt, incoming.updatedAt) || (!incoming.updatedAt && !!ex.updatedAt);
    var incomingNewer = newerStamp(incoming.updatedAt, ex.updatedAt);
    if (incomingNewer) {
      BASIC_FIELDS.concat(["lastVisit"]).forEach(function (f) {
        if (incoming[f] != null && incoming[f] !== "") ex[f] = incoming[f];
      });
      if (incoming.fieldUpdatedAt) ex.fieldUpdatedAt = Object.assign({}, ex.fieldUpdatedAt, incoming.fieldUpdatedAt);
      ex.updatedAt = incoming.updatedAt;
      if (incoming.manuallyEdited) ex.manuallyEdited = true;
    } else if (!localNewer) {
      BASIC_FIELDS.forEach(function (f) {
        var lf = (ex.fieldUpdatedAt && ex.fieldUpdatedAt[f]) || ex.updatedAt;
        var rf = (incoming.fieldUpdatedAt && incoming.fieldUpdatedAt[f]) || incoming.updatedAt;
        if (newerStamp(rf, lf) && incoming[f] != null && incoming[f] !== "") ex[f] = incoming[f];
      });
    }
    ex.visitHistory = unionByKey(ex.visitHistory, incoming.visitHistory, visitKey);
    ex.orders = unionByKey(ex.orders, incoming.orders, orderKey);
    addedHist += (ex.visitHistory.length - beforeH) + (ex.orders.length - beforeO);
    if (incoming.selectedForRoute) ex.selectedForRoute = true;
    return addedHist;
  }
  function findMergeMatch(state, p) {
    var ex = state.clients.filter(function (c) { return c.id === p.id; })[0] || (p.anon ? state.clients.filter(function (c) { return c.anon === p.anon; })[0] : null);
    if (!ex && p.code) ex = state.clients.filter(function (c) { return filled(c.code) && keyCode(c.code) === keyCode(p.code); })[0];
    if (!ex) { var k = keyNP(p.name, p.phone); if (k) ex = state.clients.filter(function (c) { return keyNP(c.name, c.phone) === k; })[0]; }
    if (!ex && p.name && p.address) ex = state.clients.filter(function (c) { return normName(c.name) === normName(p.name) && normAddr(c.address) === normAddr(p.address); })[0];
    if (!ex && validMatchPhone(p.phone)) {
      ex = state.clients.filter(function (c) { return sameValidPhone(c.phone, p.phone) && !codeConflict(c.code, p.code); })[0];
    }
    return ex;
  }
  function smartMergeState(state, incomingState) {
    var src = incomingState && incomingState.clients ? incomingState : { clients: [] };
    var rep = { added: 0, updated: 0, unchanged: 0, mergedRecords: 0 };
    (src.clients || []).forEach(function (p) {
      var copy = JSON.parse(JSON.stringify(p));
      ensureClientShape(copy);
      var ex = findMergeMatch(state, copy);
      if (ex) {
        var before = JSON.stringify({ n: ex.name, a: ex.address, s: ex.stage, u: ex.updatedAt, h: (ex.visitHistory || []).length, o: (ex.orders || []).length });
        var added = smartMergeClient(ex, copy);
        var after = JSON.stringify({ n: ex.name, a: ex.address, s: ex.stage, u: ex.updatedAt, h: (ex.visitHistory || []).length, o: (ex.orders || []).length });
        rep.mergedRecords += added;
        if (before !== after) rep.updated++; else rep.unchanged++;
      } else {
        if (!copy.id) copy.id = uid();
        if (!copy.anon || state.clients.some(function (x) { return x.anon === copy.anon; })) copy.anon = assignAnon(state);
        state.clients.push(copy);
        rep.added++;
      }
    });
    if (src.settings && src.settings.originId) state.settings = Object.assign({}, state.settings, src.settings);
    if (src.origins && src.origins.length) {
      src.origins.forEach(function (o) {
        var cur = (state.origins || []).filter(function (x) { return x.id === o.id; })[0];
        if (!cur) { state.origins.push(o); return; }
        if (!cur.address && o.address) { cur.address = o.address; cur.lat = o.lat; cur.lon = o.lon; cur.name = o.name || cur.name; }
      });
    }
    if (src.plan && (!state.plan || newerStamp(src.plan.updatedAt, state.plan.updatedAt))) state.plan = JSON.parse(JSON.stringify(src.plan));
    ensureAnons(state);
    (state.clients || []).forEach(ensureClientShape);
    if (state.plan) computeTimes(state, state.plan);
    return rep;
  }
  function mergeProgress(state, prog) {
    var incoming = {
      clients: prog.clients || [],
      settings: prog.settings,
      origins: prog.origins,
      plan: prog.plan,
      plans: prog.plans
    };
    var rep = smartMergeState(state, incoming);
    if (prog.plan) {
      var plan = JSON.parse(JSON.stringify(prog.plan));
      plan.stops = (plan.stops || []).map(function (s) {
        var c = findById(state, s.id) || (s.anon ? findByAnon(state, s.anon) : null);
        if (c) s.id = c.id;
        return c ? s : null;
      }).filter(Boolean);
      if (!state.plan || !state.plan.updatedAt || !plan.updatedAt || plan.updatedAt >= state.plan.updatedAt) state.plan = plan;
    }
    if (prog.plans && prog.plans.length) {
      var seen = {}; (state.plans || []).forEach(function (p) { seen[p.date + "|" + (p.savedAt || "")] = 1; });
      state.plans = state.plans || [];
      prog.plans.forEach(function (p) { if (!seen[p.date + "|" + (p.savedAt || "")]) state.plans.push(p); });
    }
    ensureAnons(state);
    if (state.plan) computeTimes(state, state.plan);
    return rep;
  }

  function findById(state, id) { for (var i = 0; i < state.clients.length; i++) if (state.clients[i].id === id) return state.clients[i]; return null; }
  function findByAnon(state, a) { a = String(a).toUpperCase(); for (var i = 0; i < state.clients.length; i++) if (String(state.clients[i].anon).toUpperCase() === a) return state.clients[i]; return null; }
  function clientGeo(c) {
    var key = c.address + "|" + (c.note || "") + "|" + (c.place ? c.place.kind + c.place.lat : "") + "|" + (ROAD_INDEX ? "i" : "");
    if (!c._geo || c._geoFor !== key) {
      var g;
      try { g = geocode(c.address, c.note); }
      catch (e) { g = { region: "", district: "", road: "", level: "unknown", lat: null, lon: null, group: "?/?/?" }; }
      var pl = c.place && c.place.for === c.address ? c.place : null;
      if (!pl && !(MOBILE_MODE && !ROAD_INDEX)) {
        try { var r = locateClient(c); pl = { label: r.label, kind: r.kind, lat: r.lat, lon: r.lon, for: c.address }; }
        catch (e2) { pl = null; }
      }
      if (pl && pl.lat != null && pl.lon != null && (pl.kind === "intersection" || pl.kind === "hundred")) {
        g = Object.assign({}, g, { lat: pl.lat, lon: pl.lon, level: pl.kind });
        if (pl.kind === "intersection") g.group = g.group + "@" + pl.label;
        else g.group = g.group + "#" + Math.floor((mainHouseNo(c.address) || 0) / 100);
      }
      c._geo = g; c._geoFor = key;
    }
    return c._geo;
  }
  function clientRegion(c) { return clientGeo(c).region || "其他"; }
  function allOrigins(state) { return (state.origins && state.origins.length ? state.origins : DEFAULT_ORIGINS).concat(state.settings.customOrigins || []); }
  function getOrigin(state, id) {
    var o = allOrigins(state).filter(function (x) { return x.id === (id || state.settings.originId); })[0] || DEFAULT_ORIGINS[0];
    if (o.lat == null || o.lon == null || !o.region) {
      var g = geocode(o.address);
      o = Object.assign({}, o, { lat: o.lat == null ? g.lat : o.lat, lon: o.lon == null ? g.lon : o.lon, region: o.region || g.region });
    }
    return o;
  }
  function overview(state) {
    var o = { total: state.clients.length, ty: 0, tc: 0, other: 0, measure: 0, visit: 0, done: 0, paused: 0, pending: 0, today: 0 };
    state.clients.forEach(function (c) {
      var r = clientRegion(c); if (r === "桃園") o.ty++; else if (r === "台中") o.tc++; else o.other++;
      if (c.status === "已完成") o.done++;
      else if (c.status === "暫緩／沒案子") o.paused++;
      else { if (c.status === "今日已排") o.today++; else o.pending++; if (c.type === "丈量") o.measure++; else o.visit++; }
    });
    o.active = o.total - o.paused;
    o.pct = o.active ? Math.round(o.done / o.active * 100) : 0;
    return o;
  }

  function hm(min) { min = Math.round(min); var h = Math.floor(min / 60) % 24, m = min % 60; return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; }
  function parseHM(s) { var m = String(s || "09:00").match(/(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : 540; }

  function candidates(state, opts) {
    var origin = getOrigin(state, opts.originId);
    var cross = opts.crossRegion != null ? opts.crossRegion : state.settings.crossRegion;
    return state.clients.filter(function (c) {
      if (c.status !== "待排" && !(opts.includeToday && c.status === "今日已排")) return false;
      if (!cross && origin.region && clientRegion(c) !== origin.region && clientRegion(c) !== "其他") return false;
      return true;
    });
  }
  function ptOf(c) { var g = clientGeo(c); return { lat: g.lat, lon: g.lon, key: c.anon, group: g.group, community: g.community, house: houseNo(c.address), c: c }; }

  function planDay(state, opts) {
    opts = opts || {};
    var s = state.settings;
    var origin = getOrigin(state, opts.originId);
    var targetMax = +(opts.targetMax || s.targetMax || 8);
    var targetMin = Math.min(+(s.targetMin || 7), targetMax);
    var limit = Math.round((+(opts.workHours || s.workHours || 8)) * 60);
    var pool = candidates(state, { originId: origin.id, crossRegion: opts.crossRegion, includeToday: opts.includeToday });
    var pts = pool.map(ptOf);
    var route = optimizeRoute(origin, pts);
    var ordered = route.order.map(function (i) { return pts[i].c; });
    var chosen = [], skipped = [];
    function simTime(list) {
      var t = 0, prev = origin;
      list.forEach(function (c) { t += travelMin(prev, clientGeo(c)) + (+c.stay || DEFAULT_STAY[c.type]); prev = clientGeo(c); });
      return t;
    }
    ordered.forEach(function (c) {
      if (chosen.length >= targetMax) { skipped.push(c); return; }
      if (simTime(chosen.concat([c])) <= limit) chosen.push(c); else skipped.push(c);
    });
    if (chosen.length < targetMin) {
      skipped.slice().sort(function (a, b) { return a.stay - b.stay; }).forEach(function (c) {
        if (chosen.length >= targetMin) return;
        if (simTime(chosen.concat([c])) <= limit) { chosen.push(c); skipped.splice(skipped.indexOf(c), 1); }
      });
      if (chosen.length > 1) {
        var p2 = chosen.map(ptOf);
        chosen = optimizeRoute(origin, p2).order.map(function (i) { return p2[i].c; });
      }
    }
    var plan = {
      date: opts.date || todayStr(), originId: origin.id, startTime: opts.startTime || s.startTime || "09:00",
      stops: chosen.map(function (c) { return { id: c.id, anon: c.anon, stay: +c.stay || DEFAULT_STAY[c.type], state: "pending" }; }),
      routeInfo: { candidates: pool.length, nnKm: +route.nnKm.toFixed(2), optKm: +route.optKm.toFixed(2) },
      updatedAt: new Date().toISOString()
    };
    computeTimes(state, plan);
    return { plan: plan, chosen: chosen, leftover: skipped };
  }

  function computeTimes(state, plan) {
    if (!plan) return null;
    var origin = getOrigin(state, plan.originId);
    var t = parseHM(plan.startTime), prev = origin, km = 0, travel = 0, stay = 0;
    plan.stops.forEach(function (s) {
      var c = findById(state, s.id);
      var g = c ? clientGeo(c) : origin;
      var tm = travelMin(prev, g);
      km += roadKm(prev, g); travel += tm;
      t += tm;
      s.arrive = hm(t);
      var st = +s.stay || (c ? +c.stay : 25);
      t += st; stay += st;
      s.leave = hm(t);
      s.travel = tm;
      prev = g;
    });
    plan.totalKm = +km.toFixed(1);
    plan.totalTravel = travel;
    plan.totalStay = stay;
    plan.totalMin = travel + stay;
    plan.endTime = hm(t);
    return plan;
  }

  function applyPlan(state, plan) {
    state.clients.forEach(function (c) { if (c.status === "今日已排") c.status = "待排"; });
    plan.stops.forEach(function (s) { var c = findById(state, s.id); if (c && s.state !== "done" && c.status !== "已完成") { c.status = "今日已排"; } if (c && s.state === "done") c.status = "已完成"; });
    state.plan = computeTimes(state, plan);
    return state.plan;
  }

  function touch(c) { if (c) c.updatedAt = new Date().toISOString(); }
  function addVisitHistory(c, type, at) {
    ensureClientShape(c);
    var rec = { at: at || nowIso(), type: type === "丈量" ? "丈量" : "拜訪" };
    var key = rec.at + "|" + rec.type;
    if (!c.visitHistory.some(function (v) { return (v.at || "") + "|" + (v.type || "") === key; })) c.visitHistory.push(rec);
    c.visitHistory.sort(function (a, b) { return String(a.at) < String(b.at) ? 1 : -1; });
    c.lastVisit = (rec.at || "").slice(0, 10);
    return rec;
  }
  function setStopState(state, id, st) {
    var plan = state.plan; if (!plan) return;
    var s = plan.stops.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var c = findById(state, id);
    s.state = st;
    if (c) {
      ensureClientShape(c);
      if (st === "done") {
        c.status = "已完成";
        c.lastVisit = plan.date || todayStr();
        addVisitHistory(c, c.type, nowIso());
        c.selectedForRoute = true;
      }
      else if (st === "skipped") { c.status = "待排"; }
      else if (st === "pending") { c.status = "今日已排"; }
      touch(c);
    }
    plan.updatedAt = new Date().toISOString();
  }
  function setStopStay(state, id, min) {
    var plan = state.plan; if (!plan) return;
    var s = plan.stops.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var c = findById(state, id);
    var type = c ? c.type : "拜訪";
    var range = STAY_RANGE[type] || STAY_RANGE["拜訪"];
    var n = parseInt(min, 10);
    if (!isFinite(n)) n = DEFAULT_STAY[type];
    s.stay = Math.max(range[0], Math.min(range[1], n));
    if (c) { c.stay = s.stay; touch(c); }
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }
  function moveStop(state, idx, dir) {
    var plan = state.plan; if (!plan) return;
    var j = idx + dir; if (idx < 0 || j < 0 || j >= plan.stops.length) return;
    var t = plan.stops[idx]; plan.stops[idx] = plan.stops[j]; plan.stops[j] = t;
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }
  function reorderStops(state, from, to) {
    var plan = state.plan; if (!plan) return;
    if (from === to || from < 0 || to < 0 || from >= plan.stops.length || to >= plan.stops.length) return;
    var it = plan.stops.splice(from, 1)[0]; plan.stops.splice(to, 0, it);
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }
  function removeStop(state, id) {
    var plan = state.plan; if (!plan) return;
    plan.stops = plan.stops.filter(function (s) { if (s.id === id) { var c = findById(state, id); if (c && c.status === "今日已排") { c.status = "待排"; touch(c); } return false; } return true; });
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }
  function addStop(state, id) {
    var plan = state.plan;
    if (!plan) { plan = { date: todayStr(), originId: state.settings.originId, startTime: state.settings.startTime, stops: [] }; state.plan = plan; }
    if (plan.stops.some(function (s) { return s.id === id; })) return;
    var c = findById(state, id); if (!c) return;
    plan.stops.push({ id: c.id, anon: c.anon, stay: +c.stay || DEFAULT_STAY[c.type], state: "pending" });
    if (c.status !== "已完成") c.status = "今日已排";
    touch(c);
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }
  function reoptimizeToday(state) {
    var plan = state.plan; if (!plan) return;
    var pending = plan.stops.filter(function (s) { return s.state === "pending"; });
    var fixed = plan.stops.filter(function (s) { return s.state !== "pending"; });
    var pts = pending.map(function (s) { return findById(state, s.id); }).filter(Boolean).map(ptOf);
    var origin = getOrigin(state, plan.originId);
    var order = optimizeRoute(origin, pts).order.map(function (i) { return pts[i].c.id; });
    plan.stops = fixed.concat(order.map(function (id) { return pending.filter(function (s) { return s.id === id; })[0]; }));
    plan.updatedAt = new Date().toISOString();
    computeTimes(state, plan);
  }

  function rollover(state, opts) {
    opts = opts || {};
    var plan = state.plan;
    var unfinished = 0, done = 0;
    if (plan) {
      plan.stops.forEach(function (s) {
        var c = findById(state, s.id); if (!c) return;
        if (s.state === "done" || c.status === "已完成") { done++; c.status = "已完成"; if (!c.lastVisit) c.lastVisit = plan.date; }
        else { unfinished++; if (c.status !== "暫緩／沒案子") c.status = "待排"; }
        touch(c);
      });
      state.plans = state.plans || [];
      state.plans.push({ date: plan.date, originId: plan.originId, done: done, unfinished: unfinished, savedAt: new Date().toISOString(), stops: plan.stops.map(function (s) { return { anon: s.anon, state: s.state }; }) });
    }
    state.clients.forEach(function (c) { if (c.status === "今日已排") c.status = "待排"; });
    var nextDate = opts.date || (plan && plan.date ? addDays(plan.date, 1) : todayStr());
    var r = planDay(state, { originId: opts.originId || (plan && plan.originId) || state.settings.originId, date: nextDate, crossRegion: opts.crossRegion });
    applyPlan(state, r.plan);
    return { done: done, unfinished: unfinished, plan: state.plan, date: nextDate };
  }

  function applyOrder(state, ids, opts) {
    opts = opts || {};
    var plan = state.plan;
    var keep = [];
    if (plan && opts.keepDone !== false) keep = plan.stops.filter(function (s) { return s.state === "done"; });
    var keepIds = keep.map(function (s) { return s.id; });
    var stops = keep.concat(ids.filter(function (id) { return keepIds.indexOf(id) < 0; }).map(function (id) { var c = findById(state, id); return { id: id, anon: c ? c.anon : "", stay: c ? +c.stay : 25, state: "pending" }; }));
    var np = { date: (plan && plan.date) || opts.date || todayStr(), originId: (plan && plan.originId) || state.settings.originId, startTime: (plan && plan.startTime) || state.settings.startTime, stops: stops, updatedAt: new Date().toISOString() };
    return applyPlan(state, np);
  }
  function mapsUrl(originAddr, addrs) {
    var parts = [];
    if (originAddr) parts.push(originAddr);
    addrs.forEach(function (a) { if (a) parts.push(a); });
    return "https://www.google.com/maps/dir/" + parts.map(function (a) { return encodeURIComponent(norm(a)).replace(/'/g, "%27"); }).join("/") + "/";
  }
  function mapsSingle(addr) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(norm(addr)); }
  function mapsSegments(state, plan, maxStops) {
    maxStops = maxStops || 9;
    if (!plan) return [];
    var origin = getOrigin(state, plan.originId);
    var stops = plan.stops.filter(function (s) { return s.state !== "skipped"; }).map(function (s) { return findById(state, s.id); }).filter(function (c) { return c && c.address; });
    var segs = [], startAddr = origin.address, i = 0, n = 1;
    while (i < stops.length) {
      var chunk = stops.slice(i, i + maxStops);
      segs.push({ label: (stops.length > maxStops ? "第 " + n + " 段導航（" : "Google Maps 導航（") + chunk.length + " 站）", url: mapsUrl(startAddr, chunk.map(function (c) { return c.address; })), count: chunk.length });
      startAddr = chunk[chunk.length - 1].address;
      i += maxStops; n++;
    }
    return segs;
  }
  function mapsSegmentsFor(state, originAddr, clients, maxStops) {
    maxStops = maxStops || 9;
    var stops = clients.filter(function (c) { return c && c.address; });
    var segs = [], startAddr = originAddr, i = 0, n = 1;
    while (i < stops.length) {
      var chunk = stops.slice(i, i + maxStops);
      segs.push({ label: (stops.length > maxStops ? "第 " + n + " 段導航（" : "Google Maps 導航（") + chunk.length + " 站）", url: mapsUrl(startAddr, chunk.map(function (c) { return c.address; })), count: chunk.length });
      startAddr = chunk[chunk.length - 1].address;
      i += maxStops; n++;
    }
    return segs;
  }
  function mapsUrlIsClean(url, state) {
    var dec = decodeURIComponent(url);
    var bad = [];
    state.clients.forEach(function (c) {
      [c.name, c.code, c.anon].forEach(function (v) { if (v && String(v).length >= 2 && dec.indexOf(String(v)) >= 0) bad.push(String(v)); });
      var p = digits(c.phone); if (p.length >= 7 && digits(dec).indexOf(p) >= 0) bad.push(p);
      if (c.note && c.note.length >= 3 && dec.indexOf(c.note) >= 0) bad.push(c.note);
    });
    return bad;
  }

  function coarseArea(c) {
    if (c.place && c.place.for === c.address && c.place.label) return c.place.label;
    if (!(MOBILE_MODE && !ROAD_INDEX)) return locateClient(c).label;
    var g = clientGeo(c);
    var district = g.district || "";
    var road = g.road || "";
    var out = district + road;
    if (!district && g.region) out = g.region + "市" + road;
    if (!district && !road) out = (g.region ? g.region + "市" : "") + "地址待確認";
    // 最後防線：拿掉任何殘留的數字、門牌、樓層、巷弄
    out = out.replace(/\d+\s*(號|樓|巷|弄|室).*$/, "").replace(/[\d號樓巷弄]/g, "").replace(/之.*$/, "");
    return out;
  }
  function deidentifiedList(state, opts) {
    opts = opts || {};
    var origin = getOrigin(state, opts.originId);
    var scope = opts.scope || "region";
    var list = state.clients.filter(function (c) {
      if (c.status === "已完成" || c.status === "暫緩／沒案子") return false;
      if (scope === "today") return state.plan && state.plan.stops.some(function (s) { return s.id === c.id; });
      if (scope === "region" && origin.region && clientRegion(c) !== origin.region && clientRegion(c) !== "其他") return false;
      return true;
    });
    list.sort(function (a, b) { return a.anon < b.anon ? -1 : 1; });
    var og = geocode(origin.address);
    var startTxt = ((og.district || "") + (og.road || "")) || og.region || "";
    var s = state.settings;
    var lines = [];
    lines.push("我是外勤人員，今天從「" + startTxt + "」出發。今天大約可以跑 " + (s.targetMin || 7) + " 到 " + (s.targetMax || 8) + " 家，工作時間上限約 " + (s.workHours || 8) + " 小時，包含車程。");
    lines.push("下面每一行是一位客戶，格式是：代號｜所在區域與路名｜工作類型與預估停留時間｜狀態。");
    lines.push("請幫我從清單中挑出今天要跑的客戶，排出順路的拜訪順序，只列出代號，代號格式像 C001，請依照順序排列，不要改寫或省略代號。最後請簡單說明排序理由。");
    lines.push("");
    list.forEach(function (c) { lines.push(c.anon + "｜" + coarseArea(c) + "｜" + c.type + (+c.stay || DEFAULT_STAY[c.type]) + "分｜" + c.status); });
    var text = lines.join("\n");
    return { text: text, count: list.length, leaks: leakCheck(text, state) };
  }
  function leakCheck(text, state) {
    var leaks = [];
    state.clients.forEach(function (c) {
      if (c.name && c.name.length >= 2 && text.indexOf(c.name) >= 0) leaks.push("姓名:" + c.anon);
      var p = digits(c.phone);
      if (p.length >= 7 && digits(text).indexOf(p) >= 0) leaks.push("電話:" + c.anon);
      if (c.code && String(c.code).length >= 2) {
        var re = new RegExp("(^|[^A-Za-z0-9])" + String(c.code).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^A-Za-z0-9]|$)");
        if (re.test(text)) leaks.push("內部代號:" + c.anon);
      }
      if (c.note && c.note.length >= 3 && text.indexOf(c.note) >= 0) leaks.push("備註:" + c.anon);
    });
    text.split("\n").forEach(function (ln) {
      if (!/^C\d+｜/.test(ln)) return;
      var area = ln.split("｜")[1] || "";
      var cleaned = area.replace(/ \d+00號段$/, "").replace(/ 100號內$/, "");
      var codeM = ln.match(/^(C\d+)/);
      var leakCode = codeM ? codeM[1] : "";
      if (/\d/.test(cleaned)) leaks.push("門牌數字:" + leakCode);
      if (/號|\d+樓|巷|弄|室|社區|大樓/.test(cleaned)) leaks.push("門牌細節:" + leakCode);
    });
    return leaks;
  }
  function parseCodes(text, state) {
    var t = toHalf(text || "");
    var re = /[cC]\s*[-_ ]?\s*(\d{1,4})/g, m;
    var order = [], seen = {}, unknown = [];
    while ((m = re.exec(t))) {
      var label = anonLabel(parseInt(m[1], 10));
      var c = findByAnon(state, label);
      if (!c) { if (unknown.indexOf(label) < 0) unknown.push(label); continue; }
      if (seen[c.id]) continue;
      seen[c.id] = 1; order.push(c);
    }
    return { clients: order, unknown: unknown };
  }
  function telHref(phone) { var p = toHalf(phone).replace(/[^\d+#*]/g, ""); return p ? "tel:" + p : ""; }


  // ---------- 離線交叉口／百號段索引（B 方案） ----------
  var ROAD_INDEX = null;
  function setRoadIndex(idx) {
    if (idx && idx.r && idx.x) { ROAD_INDEX = idx; ROAD_INDEX.scale = idx.scale || 10000; }
    else ROAD_INDEX = null;
  }
  function hasRoadIndex() { return !!ROAD_INDEX; }
  function mainHouseNo(addr) {
    var m = norm(addr).match(/(\d+)(?:之\d+)?號/);
    return m ? +m[1] : null;
  }
  function findRoadEntry(region, district, road) {
    if (!ROAD_INDEX || !road) return null;
    var R = ROAD_INDEX.r;
    var city = region || "";
    if (district && R[city + "|" + district + "|" + road]) return { key: city + "|" + district + "|" + road, e: R[city + "|" + district + "|" + road] };
    var base = roadBase(road);
    var cands = [];
    Object.keys(R).forEach(function (k) {
      var p = k.split("|");
      if (city && p[0] !== city) return;
      if (district && p[1] !== district) return;
      if (p[2] === road) cands.push(k);
      else if (roadBase(p[2]) === base && (road === base || p[2] === base)) cands.push(k);
    });
    if (!cands.length) return null;
    // 多個候選（例如沒寫段）：合併判斷交給呼叫端，先取地址點最多的
    cands.sort(function (a, b) { return R[b][1].length - R[a][1].length || (a < b ? -1 : 1); });
    return { key: cands[0], e: R[cands[0]], multi: cands.length > 1, all: cands };
  }
  function anchorIntersection(entry, hn) {
    var a = entry[0];
    if (!a || !a.length) return -1;
    var pick = a[0];
    for (var i = 0; i < a.length; i++) { if (a[i][0] <= hn) pick = a[i]; else break; }
    return pick[1];
  }
  function hundredInfo(entry, hn) {
    if (!entry) return null;
    var b = Math.floor(hn / 100);
    var h = entry[1] || [];
    var best = null, bd = Infinity;
    for (var i = 0; i < h.length; i++) {
      var d = Math.abs(h[i][0] - b);
      if (d < bd) { bd = d; best = h[i]; }
    }
    if (!best || bd > 3) return null;
    var sc = ROAD_INDEX.scale;
    return { lat: best[1] / sc, lon: best[2] / sc };
  }
  function hundredLabel(hn) { return hn < 100 ? "100號內" : (Math.floor(hn / 100) * 100) + "號段"; }

  // 回傳 { label, kind: intersection|hundred|road, lat, lon }
  function locateClient(c) {
    try { return locateClientSafe(c); }
    catch (e) {
      var addr = c && c.address ? String(c.address) : "";
      return { label: addr || "地址待確認", kind: "road", lat: null, lon: null, geo: { region: "", district: "", road: "", level: "unknown", lat: null, lon: null } };
    }
  }
  function locateClientSafe(c) {
    var g = geocode(c.address, c.note);
    var district = g.district || "";
    var road = g.road || "";
    var prefix = district + road;
    if (!district) {
      var om = norm(c.address).match(/([\u4e00-\u9fff]{2,3}[縣市])?([\u4e00-\u9fff]{1,3}[區鄉鎮市])?/);
      var outside = ((om && om[1]) || "") + ((om && om[2]) || "");
      if (outside) {
        var rr = road;
        if (om && om[1] && rr.indexOf(om[1]) === 0) rr = rr.slice(om[1].length);
        if (om && om[2] && rr.indexOf(om[2]) === 0) rr = rr.slice(om[2].length);
        rr = rr.replace(/^[\u4e00-\u9fff]{1,3}[縣市]/, "").replace(/^[\u4e00-\u9fff]{1,3}區/, "");
        prefix = outside + rr;
      }
      else if (g.region) prefix = (/[縣市]$/.test(g.region) ? g.region : g.region + "市") + road;
    }
    if (!district && !road && prefix.indexOf("區") < 0) prefix = (g.region ? (/[縣市]$/.test(g.region) ? g.region : g.region + "市") : "") + "地址待確認";
    prefix = prefix.replace(/\d+\s*(號|樓|巷|弄|室).*$/, "").replace(/\d/g, "").replace(/[號巷弄]/g, "");
    var hn = mainHouseNo(c.address);
    var res = { label: prefix, kind: "road", lat: g.lat, lon: g.lon, geo: g };
    if (hn == null) return res;
    var entry = findRoadEntry(g.region, district, road);
    if (entry && ROAD_INDEX) {
      var xi = anchorIntersection(entry.e, hn);
      if (xi >= 0 && ROAD_INDEX.x[xi]) {
        var x = ROAD_INDEX.x[xi];
        var cross = String(x[0]).replace(/[A-Za-z].*$/, "").replace(/\s+/g, "");
        if (cross && !/\d/.test(cross) && !/巷|弄|[A-Za-z]/.test(cross) && !/橋$/.test(cross)) {
          res.label = prefix + "／" + cross + "口附近";
          res.kind = "intersection";
          res.lat = x[1] / ROAD_INDEX.scale; res.lon = x[2] / ROAD_INDEX.scale;
          return res;
        }
      }
    }
    res.label = prefix + " " + hundredLabel(hn);
    res.kind = "hundred";
    var hi = entry ? hundredInfo(entry.e, hn) : null;
    if (hi) { res.lat = hi.lat; res.lon = hi.lon; }
    return res;
  }
  // 把查表結果寫進客戶資料，手機單頁直接使用，不必帶整份索引
  function refreshPlaces(state) {
    var stat = { intersection: 0, hundred: 0, road: 0 };
    state.clients.forEach(function (c) {
      if (MOBILE_MODE && c.place && c.place.for === c.address && !ROAD_INDEX) { stat[c.place.kind] = (stat[c.place.kind] || 0) + 1; return; }
      var r = locateClient(c);
      var plat = r.lat != null && isFinite(+r.lat) ? +(+r.lat).toFixed(5) : null;
      var plon = r.lon != null && isFinite(+r.lon) ? +(+r.lon).toFixed(5) : null;
      c.place = { label: r.label, kind: r.kind, lat: plat, lon: plon, for: c.address };
      stat[r.kind] = (stat[r.kind] || 0) + 1;
    });
    return stat;
  }
  var MOBILE_MODE = false;
  function setMobileMode(v) { MOBILE_MODE = !!v; }


  // ---------- 當日地圖（方案 A：純本地直線箭頭） ----------
  function originPoint(state, originId) {
    var raw = allOrigins(state).filter(function (x) { return x.id === (originId || state.settings.originId); })[0] || null;
    if (!raw) return null;
    if (raw.lat != null && raw.lon != null) return { lat: +raw.lat, lon: +raw.lon, located: true };
    if (raw.address) { var g = geocode(raw.address); if (g && g.lat != null && g.level !== "unknown") return { lat: g.lat, lon: g.lon, located: true }; }
    return null;
  }
  function dayMapModel(state, plan) {
    plan = plan || state.plan;
    if (!plan || !plan.stops) return { origin: null, stops: [], missing: 0 };
    var originId = plan.originId || state.settings.originId;
    var raw = allOrigins(state).filter(function (x) { return x.id === originId; })[0] || {};
    var op = originPoint(state, originId);
    var origin = op ? { lat: op.lat, lon: op.lon, label: raw.name && !/^出發點 [AB]/.test(raw.name) ? raw.name : "起點" } : null;
    var missing = 0;
    var stops = [];
    plan.stops.forEach(function (s, i) {
      var c = findById(state, s.id); if (!c) return;
      var g = clientGeo(c);
      var ok = g && g.lat != null && g.lon != null && g.level !== "unknown";
      if (!ok) missing++;
      stops.push({ id: c.id, n: i + 1, lat: ok ? +g.lat : null, lon: ok ? +g.lon : null, state: s.state || "pending", type: c.type === "丈量" ? "丈量" : "拜訪",
        name: c.name || c.code || c.anon || "", arrive: s.arrive || "", stay: +s.stay || 0, phone: c.phone || "", address: c.address || "" });
    });
    return { origin: origin, stops: stops, missing: missing, date: plan.date || "" };
  }
  // 整日 Google Maps 路線：10 站以內一個按鈕；超過 10 站每段最多 9 站，下一段從上一段最後一站接續
  function dayRouteLinks(state, plan) {
    plan = plan || state.plan;
    if (!plan || !plan.stops) return [];
    var originId = plan.originId || state.settings.originId;
    var raw = allOrigins(state).filter(function (x) { return x.id === originId; })[0] || {};
    var list = [];
    plan.stops.forEach(function (s, i) { var c = findById(state, s.id); if (c && s.state !== "skipped" && c.address) list.push({ n: i + 1, c: c }); });
    if (!list.length) return [];
    var startAddr = raw.address || "";
    var startPt = originPoint(state, originId);
    function startToken() { return startAddr ? startAddr : (startPt ? startPt.lat.toFixed(5) + "," + startPt.lon.toFixed(5) : ""); }
    if (list.length <= 10) {
      return [{ label: "開啟地圖導航", url: mapsUrl(startToken(), list.map(function (x) { return x.c.address; })), from: list[0].n, to: list[list.length - 1].n, count: list.length }];
    }
    var segs = [], i = 0, prev = null;
    while (i < list.length) {
      var chunk = list.slice(i, i + 9);
      var st = prev ? prev.c.address : startToken();
      segs.push({ chunk: chunk, url: mapsUrl(st, chunk.map(function (x) { return x.c.address; })) });
      prev = chunk[chunk.length - 1];
      i += 9;
    }
    return segs.map(function (sg, idx) {
      var part = segs.length === 2 ? (idx === 0 ? "前段" : "後段") : "第 " + (idx + 1) + " 段";
      return { label: part + " " + sg.chunk[0].n + "–" + sg.chunk[sg.chunk.length - 1].n + " 站", url: sg.url, from: sg.chunk[0].n, to: sg.chunk[sg.chunk.length - 1].n, count: sg.chunk.length };
    });
  }

  function migrateState(state) {
    if (!state) return state;
    state.version = VERSION;
    (state.clients || []).forEach(ensureClientShape);
    return state;
  }
  function selectedClients(state) {
    return (state.clients || []).filter(function (c) { return c.selectedForRoute && c.status !== "暫緩／沒案子"; });
  }
  function planSelected(state, opts) {
    opts = opts || {};
    var origin = getOrigin(state, opts.originId);
    var chosen = selectedClients(state).filter(function (c) { return c.status !== "已完成" || (state.plan && state.plan.stops.some(function (s) { return s.id === c.id && s.state === "done"; })); });
    var pending = chosen.filter(function (c) { return !(state.plan && state.plan.stops.some(function (s) { return s.id === c.id && s.state === "done"; })); });
    var pts = pending.map(ptOf);
    var order = pts.length ? optimizeRoute(origin, pts).order.map(function (i) { return pts[i].c; }) : [];
    var doneStops = [];
    if (state.plan && opts.keepDone !== false) {
      doneStops = state.plan.stops.filter(function (s) { return s.state === "done"; });
    }
    var doneIds = doneStops.map(function (s) { return s.id; });
    var plan = {
      date: opts.date || todayStr(), originId: origin.id, startTime: opts.startTime || state.settings.startTime || "09:00",
      stops: doneStops.concat(order.filter(function (c) { return doneIds.indexOf(c.id) < 0; }).map(function (c) {
        return { id: c.id, anon: c.anon, stay: +c.stay || DEFAULT_STAY[c.type], state: "pending" };
      })),
      updatedAt: nowIso()
    };
    computeTimes(state, plan);
    return { plan: plan, chosen: order };
  }
  function postponeStop(state, id) {
    var plan = state.plan; if (!plan) return false;
    var s = plan.stops.filter(function (x) { return x.id === id; })[0];
    if (!s || s.state === "done") return false;
    plan.stops = plan.stops.filter(function (x) { return x.id !== id; });
    var c = findById(state, id);
    if (c) {
      ensureClientShape(c);
      c.selectedForRoute = false;
      if (c.status === "今日已排") c.status = "待排";
      touch(c);
    }
    plan.updatedAt = nowIso();
    computeTimes(state, plan);
    return true;
  }
  function replanRemaining(state) {
    var plan = state.plan; if (!plan) return null;
    var origin = getOrigin(state, plan.originId);
    var done = plan.stops.filter(function (s) { return s.state === "done"; });
    var pendingIds = {};
    plan.stops.forEach(function (s) { if (s.state !== "done") pendingIds[s.id] = 1; });
    selectedClients(state).forEach(function (c) { if (c.status !== "已完成") pendingIds[c.id] = 1; });
    done.forEach(function (s) { delete pendingIds[s.id]; });
    var pending = Object.keys(pendingIds).map(function (id) { return findById(state, id); }).filter(Boolean);
    var pts = pending.map(ptOf);
    var order = pts.length ? optimizeRoute(origin, pts).order.map(function (i) { return pts[i].c; }) : [];
    plan.stops = done.concat(order.map(function (c) {
      var old = plan.stops.filter(function (s) { return s.id === c.id; })[0];
      return { id: c.id, anon: c.anon, stay: old ? old.stay : (+c.stay || DEFAULT_STAY[c.type]), state: "pending" };
    }));
    plan.updatedAt = nowIso();
    applyPlan(state, plan);
    return plan;
  }
  function parseOriginsRows(rows) {
    if (!rows || !rows.length) return [];
    var header = rows[0] || [];
    var idx = { id: -1, name: -1, address: -1, lat: -1, lon: -1 };
    header.forEach(function (h, i) {
      var k = headerKey(h);
      if (k === "id" || k === "代號") idx.id = i;
      else if (k === "name" || k === "名稱") idx.name = i;
      else if (k === "address" || k === "地址") idx.address = i;
      else if (k === "lat" || k === "緯度") idx.lat = i;
      else if (k === "lon" || k === "lng" || k === "經度") idx.lon = i;
    });
    var start = (idx.id >= 0 || idx.address >= 0) ? 1 : 0;
    var out = [];
    for (var r = start; r < rows.length; r++) {
      var row = rows[r] || [];
      var id = String(row[idx.id >= 0 ? idx.id : 0] || "").trim().toLowerCase();
      if (id !== "ty" && id !== "tc") continue;
      var item = {
        id: id,
        name: String(row[idx.name >= 0 ? idx.name : 1] || "").trim(),
        address: norm(row[idx.address >= 0 ? idx.address : 2] || ""),
        lat: idx.lat >= 0 && row[idx.lat] !== "" && row[idx.lat] != null ? +row[idx.lat] : null,
        lon: idx.lon >= 0 && row[idx.lon] !== "" && row[idx.lon] != null ? +row[idx.lon] : null
      };
      if (item.lat != null && !isFinite(item.lat)) item.lat = null;
      if (item.lon != null && !isFinite(item.lon)) item.lon = null;
      out.push(item);
    }
    return out;
  }
  function applyOriginsFromSheet(state, rows) {
    var list = parseOriginsRows(rows);
    var applied = 0;
    list.forEach(function (item) {
      var o = (state.origins || []).filter(function (x) { return x.id === item.id; })[0];
      if (!o) return;
      if (item.name) o.name = item.name;
      if (item.address) o.address = item.address;
      if (item.lat != null && item.lon != null) { o.lat = +(+item.lat).toFixed(5); o.lon = +(+item.lon).toFixed(5); }
      else if (o.address) {
        var g = geocode(o.address);
        var c = { address: o.address, note: "" };
        var loc = locateClient(c);
        o.lat = loc.lat != null && isFinite(+loc.lat) ? +(+loc.lat).toFixed(5) : (g.lat != null && isFinite(+g.lat) ? +g.lat : null);
        o.lon = loc.lon != null && isFinite(+loc.lon) ? +(+loc.lon).toFixed(5) : (g.lon != null && isFinite(+g.lon) ? +g.lon : null);
        o.region = g.region || o.region;
      }
      applied++;
    });
    return { applied: applied, origins: list };
  }
  function splitWorkbookTables(tables) {
    var clients = [], origins = [];
    (tables || []).forEach(function (t) {
      if (isOriginsSheetName(t.name)) origins.push(t);
      else clients.push(t);
    });
    return { clientTables: clients, originTables: origins };
  }
  function storageOf(store) {
    if (store) return store;
    try { if (root.localStorage) return root.localStorage; } catch (e) {}
    return null;
  }
  function loadSnapshots(store) {
    var s = storageOf(store); if (!s) return [];
    try { var t = s.getItem(SNAP_KEY); var arr = t ? JSON.parse(t) : []; return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
  }
  function persistSnapshots(list, store) {
    var s = storageOf(store); if (!s) return false;
    var snaps = (list || []).slice(-SNAP_MAX);
    while (snaps.length) {
      try { s.setItem(SNAP_KEY, JSON.stringify(snaps)); return true; }
      catch (e) { snaps.shift(); }
    }
    try { s.setItem(SNAP_KEY, "[]"); } catch (e2) {}
    return false;
  }
  function saveSnapshot(state, reason, store) {
    var snaps = loadSnapshots(store);
    var item = {
      id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      at: nowIso(),
      reason: reason || "手動留下的版本",
      clientCount: (state.clients || []).length,
      snapshot: stripCache(state)
    };
    snaps.push(item);
    while (snaps.length > SNAP_MAX) snaps.shift();
    persistSnapshots(snaps, store);
    return item;
  }
  function restoreSnapshot(stateHolder, id, store) {
    var snaps = loadSnapshots(store);
    var hit = snaps.filter(function (x) { return x.id === id; })[0];
    if (!hit || !hit.snapshot) return null;
    saveSnapshot(stateHolder, "復原先前版本前", store);
    return JSON.parse(JSON.stringify(hit.snapshot));
  }
  function clearSnapshots(store) {
    var s = storageOf(store); if (!s) return;
    try { s.removeItem(SNAP_KEY); } catch (e) {}
  }
  function clientAdminList(state) {
    var A = adminApi();
    var clients = state.clients || [];
    if (!A) return clients.map(function () { return { city: "未知縣市", district: "未知行政區" }; });
    return A.resolveClientsAdmin(clients);
  }
  function setClientType(c, type) {
    if (!c) return;
    var t = type === "丈量" ? "丈量" : "拜訪";
    c.type = t;
    c.stay = DEFAULT_STAY[t];
    markEdited(c, ["type", "stay"]);
  }
  function addOrder(c, order) {
    ensureClientShape(c);
    var item = { date: order.date || todayStr(), item: String(order.item || "").trim(), amount: +order.amount || 0 };
    c.orders.push(item);
    markEdited(c, ["orders"]);
    return item;
  }
  function removeOrder(c, idx) {
    ensureClientShape(c);
    if (idx >= 0 && idx < c.orders.length) c.orders.splice(idx, 1);
    markEdited(c, ["orders"]);
  }
  function toggleStage(c, stage) {
    ensureClientShape(c);
    c.stage = c.stage === stage ? "" : (normStage(stage) || "");
    markEdited(c, ["stage"]);
    return c.stage;
  }

  root.VisitEngine = {
    VERSION: VERSION, STATUS: STATUS, TYPES: TYPES, STAGES: STAGES, DEFAULT_STAY: DEFAULT_STAY, STAY_RANGE: STAY_RANGE, STAY_STEP: STAY_STEP,
    SNAP_KEY: SNAP_KEY, SNAP_MAX: SNAP_MAX,
    DISTRICTS: DISTRICTS, ROADS: ROADS, DEFAULT_ORIGINS: DEFAULT_ORIGINS, DEFAULT_TC_ORIGIN_NAME: DEFAULT_TC_ORIGIN_NAME,
    norm: norm, digits: digits, normPhone: normPhone, normAddr: normAddr, normName: normName, migrateDefaultOrigins: migrateDefaultOrigins,
    geocode: geocode, detectRegion: detectRegion, extractRoad: extractRoad, coarseArea: coarseArea,
    haversine: haversine, roadKm: roadKm, travelMin: travelMin, nearestNeighbor: nearestNeighbor, twoOpt: twoOpt, optimizeRoute: optimizeRoute, pathKm: pathKm,
    defaultState: defaultState, todayStr: todayStr, addDays: addDays, uid: uid, assignAnon: assignAnon, ensureAnons: ensureAnons, newClient: newClient,
    normType: normType, normStatus: normStatus, clampStay: clampStay, touch: touch,
    guessMapping: guessMapping, inferMapping: inferMapping, findHeaderRow: findHeaderRow, rowsToRecords: rowsToRecords, mergeRecords: mergeRecords, dedupeClients: dedupeClients, FIELD_ALIASES: FIELD_ALIASES,
    parseCSV: parseCSV, readTableFile: readTableFile, readWorkbook: readWorkbook, buildXlsx: buildXlsx, exportXlsx: exportXlsx, exportCSV: exportCSV,
    exportBackup: exportBackup, parseBackup: parseBackup, progressSnapshot: progressSnapshot, mergeProgress: mergeProgress, stripCache: stripCache,
    findById: findById, findByAnon: findByAnon, clientGeo: clientGeo, clientRegion: clientRegion, allOrigins: allOrigins, getOrigin: getOrigin, overview: overview,
    validMatchPhone: validMatchPhone, sameValidPhone: sameValidPhone,
    candidates: candidates, planDay: planDay, computeTimes: computeTimes, applyPlan: applyPlan, setStopState: setStopState, setStopStay: setStopStay,
    moveStop: moveStop, reorderStops: reorderStops, removeStop: removeStop, addStop: addStop, reoptimizeToday: reoptimizeToday, rollover: rollover, applyOrder: applyOrder,
    setRoadIndex: setRoadIndex, hasRoadIndex: hasRoadIndex, locateClient: locateClient, refreshPlaces: refreshPlaces, setMobileMode: setMobileMode, mainHouseNo: mainHouseNo,
    dayMapModel: dayMapModel, dayRouteLinks: dayRouteLinks, originPoint: originPoint,
    mapsUrl: mapsUrl, mapsSingle: mapsSingle, mapsSegments: mapsSegments, mapsSegmentsFor: mapsSegmentsFor, mapsUrlIsClean: mapsUrlIsClean,
    deidentifiedList: deidentifiedList, leakCheck: leakCheck, parseCodes: parseCodes, telHref: telHref, hm: hm,
    ensureClientShape: ensureClientShape, migrateState: migrateState, markEdited: markEdited, addVisitHistory: addVisitHistory,
    smartMergeState: smartMergeState, smartMergeClient: smartMergeClient, planSelected: planSelected, selectedClients: selectedClients,
    postponeStop: postponeStop, replanRemaining: replanRemaining, parseOriginsRows: parseOriginsRows, applyOriginsFromSheet: applyOriginsFromSheet,
    splitWorkbookTables: splitWorkbookTables, isOriginsSheetName: isOriginsSheetName,
    loadSnapshots: loadSnapshots, saveSnapshot: saveSnapshot, restoreSnapshot: restoreSnapshot, persistSnapshots: persistSnapshots, clearSnapshots: clearSnapshots,
    clientAdminList: clientAdminList, setClientType: setClientType, addOrder: addOrder, removeOrder: removeOrder, toggleStage: toggleStage, nowIso: nowIso
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
