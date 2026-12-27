/* 全台灣縣市／行政區解析：離線、不連網。只依公開行政區名判斷，不寫死單一縣市。 */
(function (root) {
  "use strict";

  var CITIES = {
    "台北市": ["中正區", "大同區", "中山區", "松山區", "大安區", "萬華區", "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區"],
    "新北市": ["萬里區", "金山區", "板橋區", "汐止區", "深坑區", "石碇區", "瑞芳區", "平溪區", "雙溪區", "貢寮區", "新店區", "坪林區", "烏來區", "永和區", "中和區", "土城區", "三峽區", "樹林區", "鶯歌區", "三重區", "新莊區", "泰山區", "林口區", "蘆洲區", "五股區", "八里區", "淡水區", "三芝區", "石門區"],
    "桃園市": ["中壢區", "平鎮區", "龍潭區", "楊梅區", "新屋區", "觀音區", "桃園區", "龜山區", "八德區", "大溪區", "復興區", "大園區", "蘆竹區"],
    "台中市": ["中區", "東區", "南區", "西區", "北區", "北屯區", "西屯區", "南屯區", "太平區", "大里區", "霧峰區", "烏日區", "豐原區", "后里區", "石岡區", "東勢區", "和平區", "新社區", "潭子區", "大雅區", "神岡區", "大肚區", "沙鹿區", "龍井區", "梧棲區", "清水區", "大甲區", "外埔區", "大安區"],
    "台南市": ["中西區", "東區", "南區", "北區", "安平區", "安南區", "永康區", "歸仁區", "新化區", "左鎮區", "玉井區", "楠西區", "南化區", "仁德區", "關廟區", "龍崎區", "官田區", "麻豆區", "佳里區", "西港區", "七股區", "將軍區", "學甲區", "北門區", "新營區", "後壁區", "白河區", "東山區", "六甲區", "下營區", "柳營區", "鹽水區", "善化區", "大內區", "山上區", "新市區", "安定區"],
    "高雄市": ["新興區", "前金區", "苓雅區", "鹽埕區", "鼓山區", "旗津區", "前鎮區", "三民區", "楠梓區", "小港區", "左營區", "仁武區", "大社區", "岡山區", "路竹區", "阿蓮區", "田寮區", "燕巢區", "橋頭區", "梓官區", "彌陀區", "永安區", "湖內區", "鳳山區", "大寮區", "林園區", "鳥松區", "大樹區", "旗山區", "美濃區", "六龜區", "內門區", "杉林區", "甲仙區", "桃源區", "那瑪夏區", "茂林區", "茄萣區"],
    "基隆市": ["仁愛區", "信義區", "中正區", "中山區", "安樂區", "暖暖區", "七堵區"],
    "新竹市": ["東區", "北區", "香山區"],
    "嘉義市": ["東區", "西區"],
    "宜蘭縣": ["宜蘭市", "頭城鎮", "礁溪鄉", "壯圍鄉", "員山鄉", "羅東鎮", "三星鄉", "大同鄉", "五結鄉", "冬山鄉", "蘇澳鎮", "南澳鄉"],
    "新竹縣": ["竹北市", "湖口鄉", "新豐鄉", "新埔鎮", "關西鎮", "芎林鄉", "寶山鄉", "竹東鎮", "五峰鄉", "橫山鄉", "尖石鄉", "北埔鄉", "峨眉鄉"],
    "苗栗縣": ["竹南鎮", "頭份市", "三灣鄉", "南庄鄉", "獅潭鄉", "後龍鎮", "通霄鎮", "苑裡鎮", "苗栗市", "造橋鄉", "頭屋鄉", "公館鄉", "大湖鄉", "泰安鄉", "銅鑼鄉", "三義鄉", "西湖鄉", "卓蘭鎮"],
    "彰化縣": ["彰化市", "芬園鄉", "花壇鄉", "秀水鄉", "鹿港鎮", "福興鄉", "線西鄉", "和美鎮", "伸港鄉", "員林市", "社頭鄉", "永靖鄉", "埔心鄉", "溪湖鎮", "大村鄉", "埔鹽鄉", "田中鎮", "北斗鎮", "田尾鄉", "埤頭鄉", "溪州鄉", "竹塘鄉", "二林鎮", "大城鄉", "芳苑鄉", "二水鄉"],
    "南投縣": ["南投市", "中寮鄉", "草屯鎮", "國姓鄉", "埔里鎮", "仁愛鄉", "名間鄉", "集集鎮", "水里鄉", "魚池鄉", "信義鄉", "竹山鎮", "鹿谷鄉"],
    "雲林縣": ["斗南鎮", "大埤鄉", "虎尾鎮", "土庫鎮", "褒忠鄉", "東勢鄉", "台西鄉", "崙背鄉", "麥寮鄉", "斗六市", "林內鄉", "古坑鄉", "莿桐鄉", "西螺鎮", "二崙鄉", "北港鎮", "水林鄉", "口湖鄉", "四湖鄉", "元長鄉"],
    "嘉義縣": ["番路鄉", "梅山鄉", "竹崎鄉", "阿里山鄉", "中埔鄉", "大埔鄉", "水上鄉", "鹿草鄉", "太保市", "朴子市", "東石鄉", "六腳鄉", "新港鄉", "民雄鄉", "大林鎮", "溪口鄉", "義竹鄉", "布袋鎮"],
    "屏東縣": ["屏東市", "三地門鄉", "霧台鄉", "瑪家鄉", "九如鄉", "里港鄉", "高樹鄉", "鹽埔鄉", "長治鄉", "麟洛鄉", "竹田鄉", "內埔鄉", "萬丹鄉", "潮州鎮", "泰武鄉", "來義鄉", "萬巒鄉", "崁頂鄉", "新埤鄉", "南州鄉", "林邊鄉", "東港鎮", "琉球鄉", "佳冬鄉", "新園鄉", "枋寮鄉", "枋山鄉", "春日鄉", "獅子鄉", "車城鄉", "牡丹鄉", "恆春鎮", "滿州鄉"],
    "台東縣": ["台東市", "綠島鄉", "蘭嶼鄉", "延平鄉", "卑南鄉", "鹿野鄉", "關山鎮", "海端鄉", "池上鄉", "東河鄉", "成功鎮", "長濱鄉", "太麻里鄉", "金峰鄉", "大武鄉", "達仁鄉"],
    "花蓮縣": ["花蓮市", "新城鄉", "秀林鄉", "吉安鄉", "壽豐鄉", "鳳林鎮", "光復鄉", "豐濱鄉", "瑞穗鄉", "萬榮鄉", "玉里鎮", "卓溪鄉", "富里鄉"],
    "澎湖縣": ["馬公市", "西嶼鄉", "望安鄉", "七美鄉", "白沙鄉", "湖西鄉"],
    "金門縣": ["金沙鎮", "金湖鎮", "金寧鄉", "金城鎮", "烈嶼鄉", "烏坵鄉"],
    "連江縣": ["南竿鄉", "北竿鄉", "莒光鄉", "東引鄉"]
  };

  var CITY_ALIAS = {
    "台北": "台北市", "臺北": "台北市", "台北市": "台北市", "臺北市": "台北市",
    "新北": "新北市", "新北市": "新北市",
    "桃園": "桃園市", "桃園市": "桃園市", "桃園縣": "桃園市",
    "台中": "台中市", "臺中": "台中市", "台中市": "台中市", "臺中市": "台中市", "台中縣": "台中市", "臺中縣": "台中市",
    "台南": "台南市", "臺南": "台南市", "台南市": "台南市", "臺南市": "台南市", "台南縣": "台南市", "臺南縣": "台南市",
    "高雄": "高雄市", "高雄市": "高雄市", "高雄縣": "高雄市",
    "基隆": "基隆市", "基隆市": "基隆市",
    "新竹市": "新竹市", "新竹縣": "新竹縣",
    "嘉義市": "嘉義市", "嘉義縣": "嘉義縣",
    "宜蘭": "宜蘭縣", "宜蘭縣": "宜蘭縣",
    "苗栗": "苗栗縣", "苗栗縣": "苗栗縣",
    "彰化": "彰化縣", "彰化縣": "彰化縣",
    "南投": "南投縣", "南投縣": "南投縣",
    "雲林": "雲林縣", "雲林縣": "雲林縣",
    "屏東": "屏東縣", "屏東縣": "屏東縣",
    "台東": "台東縣", "臺東": "台東縣", "台東縣": "台東縣", "臺東縣": "台東縣",
    "花蓮": "花蓮縣", "花蓮縣": "花蓮縣",
    "澎湖": "澎湖縣", "澎湖縣": "澎湖縣",
    "金門": "金門縣", "金門縣": "金門縣",
    "連江": "連江縣", "連江縣": "連江縣", "馬祖": "連江縣"
  };

  var OLD_DISTRICT = {
    "桃園市": "桃園區", "中壢市": "中壢區", "平鎮市": "平鎮區", "八德市": "八德區",
    "楊梅鎮": "楊梅區", "大溪鎮": "大溪區", "蘆竹鄉": "蘆竹區", "龜山鄉": "龜山區",
    "龍潭鄉": "龍潭區", "大園鄉": "大園區", "觀音鄉": "觀音區", "新屋鄉": "新屋區", "復興鄉": "復興區",
    "豐原市": "豐原區", "太平市": "太平區", "大里市": "大里區",
    "東勢鎮": "東勢區", "大甲鎮": "大甲區", "清水鎮": "清水區", "沙鹿鎮": "沙鹿區", "梧棲鎮": "梧棲區",
    "后里鄉": "后里區", "神岡鄉": "神岡區", "潭子鄉": "潭子區", "大雅鄉": "大雅區", "新社鄉": "新社區",
    "石岡鄉": "石岡區", "外埔鄉": "外埔區", "大安鄉": "大安區", "烏日鄉": "烏日區", "大肚鄉": "大肚區",
    "龍井鄉": "龍井區", "霧峰鄉": "霧峰區", "和平鄉": "和平區",
    "頭份鎮": "頭份市", "員林鎮": "員林市"
  };

  var CITY_CENTER = {
    "台北市": [25.0375, 121.5637], "新北市": [25.0120, 121.4657], "桃園市": [24.9936, 121.3010],
    "台中市": [24.1477, 120.6736], "台南市": [22.9997, 120.2270], "高雄市": [22.6273, 120.3014],
    "基隆市": [25.1276, 121.7392], "新竹市": [24.8138, 120.9675], "嘉義市": [23.4801, 120.4491],
    "宜蘭縣": [24.7021, 121.7378], "新竹縣": [24.8387, 121.0177], "苗栗縣": [24.5602, 120.8214],
    "彰化縣": [24.0518, 120.5161], "南投縣": [23.9609, 120.9718], "雲林縣": [23.7092, 120.4313],
    "嘉義縣": [23.4518, 120.2555], "屏東縣": [22.5519, 120.5487], "台東縣": [22.7972, 121.0714],
    "花蓮縣": [23.9871, 121.6015], "澎湖縣": [23.5711, 119.5793], "金門縣": [24.4321, 118.3171],
    "連江縣": [26.1505, 119.9289]
  };

  var UNKNOWN_CITY = "未知縣市";
  var UNKNOWN_DISTRICT = "未知行政區";

  function toHalf(s) {
    return String(s == null ? "" : s).replace(/[\uFF01-\uFF5E]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, " ");
  }
  function normalizeAddr(addr) {
    var a = toHalf(addr).replace(/臺/g, "台").replace(/\s+/g, "");
    a = a.replace(/^\d{3,6}/, "");
    a = a.replace(/^(台灣|臺灣)/, "");
    return a;
  }

  var CITY_NAMES = Object.keys(CITY_ALIAS).sort(function (a, b) { return b.length - a.length; });
  var ALL_DISTRICTS = [];
  var DISTRICT_CITIES = {};
  Object.keys(CITIES).forEach(function (city) {
    CITIES[city].forEach(function (d) {
      if (!DISTRICT_CITIES[d]) { DISTRICT_CITIES[d] = []; ALL_DISTRICTS.push(d); }
      if (DISTRICT_CITIES[d].indexOf(city) < 0) DISTRICT_CITIES[d].push(city);
    });
  });
  Object.keys(OLD_DISTRICT).forEach(function (oldName) {
    if (ALL_DISTRICTS.indexOf(oldName) < 0) ALL_DISTRICTS.push(oldName);
  });
  ALL_DISTRICTS.sort(function (a, b) { return b.length - a.length; });

  function canonDistrict(name, city) {
    if (!name) return "";
    if (OLD_DISTRICT[name]) {
      var mapped = OLD_DISTRICT[name];
      if (!city || (CITIES[city] && CITIES[city].indexOf(mapped) >= 0) || mapped === "頭份市" || mapped === "員林市") return mapped;
    }
    return name;
  }

  function matchCityAtStart(a) {
    for (var i = 0; i < CITY_NAMES.length; i++) {
      var raw = CITY_NAMES[i];
      if (a.indexOf(raw) === 0) return { city: CITY_ALIAS[raw], rest: a.slice(raw.length), raw: raw };
    }
    return null;
  }

  function matchDistrictAtStart(a, city) {
    var list = city && CITIES[city] ? CITIES[city].concat(Object.keys(OLD_DISTRICT)) : ALL_DISTRICTS;
    var best = "";
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (a.indexOf(d) === 0 && d.length > best.length) best = d;
    }
    if (!best) {
      var olds = Object.keys(OLD_DISTRICT).sort(function (x, y) { return y.length - x.length; });
      for (var j = 0; j < olds.length; j++) {
        if (a.indexOf(olds[j]) === 0) { best = olds[j]; break; }
      }
    }
    if (!best) return null;
    var canon = canonDistrict(best, city);
    var cities = DISTRICT_CITIES[canon] || [];
    if (!city && OLD_DISTRICT[best]) {
      if (/[區]$/.test(canon) && ["桃園區", "中壢區", "平鎮區", "八德區", "楊梅區", "大溪區", "蘆竹區", "龜山區", "龍潭區", "大園區", "觀音區", "新屋區", "復興區"].indexOf(canon) >= 0) cities = ["桃園市"];
      else if (["豐原區", "太平區", "大里區", "東勢區", "大甲區", "清水區", "沙鹿區", "梧棲區", "后里區", "神岡區", "潭子區", "大雅區", "新社區", "石岡區", "外埔區", "大安區", "烏日區", "大肚區", "龍井區", "霧峰區", "和平區"].indexOf(canon) >= 0) cities = ["台中市"];
      else if (canon === "頭份市") cities = ["苗栗縣"];
      else if (canon === "員林市") cities = ["彰化縣"];
    }
    return { district: canon, raw: best, cities: cities, rest: a.slice(best.length) };
  }

  function parseAdmin(addr) {
    var a = normalizeAddr(addr);
    var city = "", district = "", cityExplicit = false, districtExplicit = false;
    var hitCity = matchCityAtStart(a);
    var rest = a;
    if (hitCity) {
      city = hitCity.city;
      cityExplicit = true;
      rest = hitCity.rest;
      var hitD = matchDistrictAtStart(rest, city);
      if (hitD) { district = hitD.district; districtExplicit = true; }
    } else {
      var hitOnly = matchDistrictAtStart(a, "");
      if (hitOnly) {
        district = hitOnly.district;
        districtExplicit = true;
        if (hitOnly.cities.length === 1) { city = hitOnly.cities[0]; cityExplicit = false; }
      }
    }
    if (!city) city = UNKNOWN_CITY;
    if (!district) district = UNKNOWN_DISTRICT;
    return {
      city: city,
      district: district,
      cityExplicit: cityExplicit,
      districtExplicit: districtExplicit,
      unknownCity: city === UNKNOWN_CITY,
      unknownDistrict: district === UNKNOWN_DISTRICT,
      normalized: a
    };
  }

  function isAmbiguousDistrict(district) {
    return !!(district && DISTRICT_CITIES[district] && DISTRICT_CITIES[district].length > 1);
  }

  function districtLabel(city, district, allCitiesMode) {
    if (!district || district === UNKNOWN_DISTRICT) return UNKNOWN_DISTRICT;
    if (allCitiesMode && isAmbiguousDistrict(district) && city && city !== UNKNOWN_CITY) return district + "・" + city;
    return district;
  }

  function resolveClientsAdmin(clients) {
    var parsed = (clients || []).map(function (c) { return parseAdmin(c && c.address); });
    var byDistrict = {};
    parsed.forEach(function (p) {
      if (!p.districtExplicit || p.cityExplicit || p.city === UNKNOWN_CITY) return;
      if (!byDistrict[p.district]) byDistrict[p.district] = {};
    });
    parsed.forEach(function (p) {
      if (p.cityExplicit && p.districtExplicit && p.city !== UNKNOWN_CITY) {
        if (!byDistrict[p.district]) byDistrict[p.district] = {};
        byDistrict[p.district][p.city] = 1;
      }
    });
    return parsed.map(function (p) {
      if (p.districtExplicit && !p.cityExplicit) {
        var cities = Object.keys(byDistrict[p.district] || {});
        if (cities.length === 1) return Object.assign({}, p, { city: cities[0], borrowedCity: true, unknownCity: false });
        if (p.city !== UNKNOWN_CITY && DISTRICT_CITIES[p.district] && DISTRICT_CITIES[p.district].length === 1) {
          return Object.assign({}, p, { unknownCity: false });
        }
        return Object.assign({}, p, { city: UNKNOWN_CITY, unknownCity: true, borrowedCity: false });
      }
      return p;
    });
  }

  function cityCenter(city) {
    return CITY_CENTER[city] || null;
  }

  root.VisitAdmin = {
    CITIES: CITIES, CITY_ALIAS: CITY_ALIAS, OLD_DISTRICT: OLD_DISTRICT, CITY_CENTER: CITY_CENTER,
    UNKNOWN_CITY: UNKNOWN_CITY, UNKNOWN_DISTRICT: UNKNOWN_DISTRICT,
    normalizeAddr: normalizeAddr, parseAdmin: parseAdmin, resolveClientsAdmin: resolveClientsAdmin,
    isAmbiguousDistrict: isAmbiguousDistrict, districtLabel: districtLabel, cityCenter: cityCenter,
    districtCities: function (d) { return (DISTRICT_CITIES[d] || []).slice(); }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
