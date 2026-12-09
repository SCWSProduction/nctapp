// =========================================================================
// NCT App 中央規則設定檔（黑名單 / 地標 Tag / 行車時間 dt / 載客量性格）
// 改呢個檔即刻全線生效，各條 data/*.js 路線檔唔使再個別寫 dt 或 tags
// =========================================================================

// -------------------------------------------------------------------------
// 1. 鄰近路線推斷黑名單（雙向互斥，唔會自動關聯）
// -------------------------------------------------------------------------
const NEARBY_BLACKLIST = [
  [{ include: ["美乎王"] }, { include: ["上門大學"], exclude: ["香蕉角校園"] }],
  [{ include: ["虹景海岸"] }, { include: ["柏田", "青林苑"] }],
  [{ include: ["八水公路轉車站"] }, { include: ["貿易廣場", "新聯灣"] }],
  [{ include: ["東灣庭"] }, { include: ["南圍站"] }],
  [{ include: ["八水站"] }, { include: ["八水中心"] }],
  [{ include: ["柯文田站", "柯文田頌德小學"] }, { include: ["柯文田邨", "柯文田中心"] }],
  [{ include: ["柯文田邨中田樓"] }, { include: ["南威花園", "南圍站總站", "柯文田邨蒲田樓"] }],
  [{ include: ["上門社會大學"] }, { include: ["禾峯巴士總站"] }],
  [{ include: ["富景邨富康樓", "富麗苑美麗閣"] }, { include: ["富景", "中木商貿大廈"], exclude: ["富明樓", "富康樓"] }],
  [{ include: ["永昌工業中心"] }, { include: ["八水站", "翠田邨翠逸樓"] }],
  [{ include: ["鹿湖中央廣場"] }, { include: ["富景"] }]
];

function matchesStopMatcher(name, matcher) {
  if (!name || !matcher) return false;
  const inc = matcher.include || [];
  const exc = matcher.exclude || [];
  if (!inc.some((kw) => name.includes(kw))) return false;
  if (exc.some((kw) => name.includes(kw))) return false;
  return true;
}

function isNearbyBlacklisted(a, b) {
  if (!a || !b) return false;
  for (const [mA, mB] of NEARBY_BLACKLIST) {
    if ((matchesStopMatcher(a, mA) && matchesStopMatcher(b, mB)) ||
        (matchesStopMatcher(b, mA) && matchesStopMatcher(a, mB))) {
      return true;
    }
  }
  return false;
}

// -------------------------------------------------------------------------
// 2. 地標 Tag 規則（僅限 NCT 路線；若該路線方向本身已停靠該精確站名則唔重複加）
// -------------------------------------------------------------------------
const LANDMARK_TAG_RULES = [
  { match: (s) => s.name_zh === "樂湖山莊", add: [{ zh: "景湖山莊", en: "King Wu Villa" }] },
  { match: (s) => s.name_zh === "景湖山莊", add: [{ zh: "樂湖山莊", en: "Lok Wu Villa" }] },

  { match: (s) => s.name_zh === "澔岸居五期", add: [{ zh: "紫湖花園", en: "Tsz Wu Garden" }] },
  { match: (s) => s.name_zh === "紫湖花園", add: [{ zh: "澔岸居五期", en: "Heladeria Gardens Phase 5" }] },

  { match: (s) => s.name_zh === "鹿湖站" || s.name_zh === "鹿湖站總站", add: [{ zh: "鹿湖廣場一期", en: "Deer Lake Plaza Phase 1" }, { zh: "鹿湖商貿區", en: "Deer Lake CBD" }] },
  { match: (s) => s.name_zh === "鹿湖廣場一期", add: [{ zh: "鹿湖站", en: "Deer Lake Station" }, { zh: "鹿湖商貿區", en: "Deer Lake CBD" }] },
  { match: (s) => s.name_zh === "鹿湖商貿區", add: [{ zh: "鹿湖站", en: "Deer Lake Station" }, { zh: "鹿湖廣場一期", en: "Deer Lake Plaza Phase 1" }] },

  { match: (s) => s.name_zh === "金都會大廈", add: [{ zh: "中木公園", en: "Chung Muk Park" }] },
  { match: (s) => s.name_zh === "中木公園" || s.name_zh === "中木公園東門", add: [{ zh: "金都會大廈", en: "Metropolis Mansion" }] },

  { match: (s) => s.name_zh === "中木市中心" || s.name_zh === "中木市中心總站", add: [{ zh: "中木碼頭", en: "Chung Muk Ferry" }, { zh: "豐堤海灣", en: "Midwood Heights" }] },
  { match: (s) => s.name_zh === "中木碼頭", add: [{ zh: "中木市中心", en: "Chung Muk Central" }, { zh: "豐堤海灣", en: "Midwood Heights" }] },
  { match: (s) => s.name_zh === "豐堤海灣", add: [{ zh: "中木市中心", en: "Chung Muk Central" }] },

  { match: (s) => s.name_zh === "中木商貿大廈", add: [{ zh: "國貿中心大廈", en: "NFC Tower" }] },
  { match: (s) => s.name_zh === "松木中心", add: [{ zh: "國貿中心大廈", en: "NFC Tower" }] },

  { match: (s) => s.name_zh === "中木工業邨", add: [{ zh: "中木車廠", en: "Chung Muk Depot" }] },

  { match: (s) => s.name_zh === "中木灣花園", add: [{ zh: "八水中心", en: "Pak Shui Centre" }] },
  { match: (s) => s.name_zh === "八水中心", add: [{ zh: "中木灣花園", en: "Woody Garden" }] },

  { match: (s) => s.name_zh === "激安殿堂", add: [{ zh: "翠田邨", en: "Tsui Tin Estate" }] },

  { match: (s) => s.name_zh === "八水站", add: [{ zh: "樂和邨", en: "Lok Wo Estate" }] },

  { match: (s) => s.name_zh === "八水新城迎海", add: [{ zh: "明福花園", en: "Ming Fook Garden" }] },

  { match: (s) => s.name_zh === "明福花園", add: [{ zh: "八水匯", en: "Pak Shui Mall" }] },
  { match: (s) => s.name_zh === "八水匯", add: [{ zh: "明福花園", en: "Ming Fook Garden" }] },

  { match: (s) => s.name_zh === "八水碼頭" || s.name_zh === "八水碼頭總站", add: [{ zh: "東田苑", en: "Tung Tin Court" }] },

  { match: (s) => s.name_zh === "宏景中心" && s.road === "八水灣大道", add: [{ zh: "八水灣花園", en: "Pak Shui Bay Garden" }] },

  { match: (s) => s.name_zh === "八水灣花園二期" && s.road === "八水灣大道", add: [{ zh: "東灣庭", en: "Eastern Bay Gardens" }] },

  { match: (s) => s.name_zh === "八水灣畔" && s.road === "博覽館西路", add: [{ zh: "八水博覽館", en: "AcquaVista-Expo" }] },

  { match: (s) => s.name_zh === "南圍站總站", add: [{ zh: "新都市廣場", en: "New Central Plaza" }] },

  { match: (s) => s.name_zh === "柯文田中心" && s.road === "柯文田道", add: [{ zh: "柯文田政府合署", en: "Or Man Tin Government Offices" }] }
];

// -------------------------------------------------------------------------
// 3. 行車時間 "dt" 規則（多條規則同時命中同一站時數值直接疊加）
// -------------------------------------------------------------------------
const DT_STOP_ADJUST = [
  { names: ["八水站總站", "中木市中心總站", "八水廣場總站", "鹿湖站總站", "八水碼頭總站"], inDt: 2, outDt: 2 },
  { names: ["富景轉車站"], inDt: 1, outDt: 1 },
  { names: ["鹿湖交匯處", "南圍站總站"], inDt: 1, outDt: 2 },
];

const DT_ADJACENT_GROUPS = [
  { test: (s) => (s.name_zh || "").includes("東湖邨"), dt: -0.5 },
  { test: (s) => (s.road || "").includes("東進路") || (s.name_zh || "").includes("東進路") || (s.road || "").includes("東運路") || (s.name_zh || "").includes("東運路"), dt: -0.5 },
  { test: (s) => (s.road || "").includes("北青山路") || (s.name_zh || "").includes("北青山路"), dt: -1 },
  { test: (s) => (s.name_zh || "").includes("新聯灣"), dt: -0.5 },
  { test: (s) => (s.name_zh || "").includes("富華邨") || (s.name_zh || "").includes("錦華居"), dt: -0.5 },
  { test: (s) => (s.road || "").includes("忠勇街") || (s.name_zh || "").includes("忠勇街"), dt: -0.5 },
  { test: (s) => (s.road || "").includes("柏田路") || (s.name_zh || "").includes("柏田路") || (s.road || "").includes("柏林路") || (s.name_zh || "").includes("柏林路"), dt: -1 },
  { test: (s) => ((s.road || "").includes("南風街") || (s.name_zh || "").includes("南風街")) && !(s.name_zh || "").includes("柯文田邨中田樓"), dt: -1 }
];

const DT_GROUPS = {
  deerLakeInterchange: (n) => n === "鹿湖交匯處" || n === "雅逸軒" || n === "綠暉園" || n === "鹿湖邨興湖樓" || n === "鹿湖中央廣場",
  meiLaiHouse: (n) => n === "富麗苑美麗閣",
  chungMuk: (n) => n.includes("中木") || n.includes("豐堤海灣") || n.includes("港灣匯") || n.includes("國貿中心") || n === "松木中心" || n === "眺日居" || n === "創富商業廣場" || n === "綠寶巴士車廠", 
  pakShuiWest: (n) => { if (n.includes("香蕉角校園")) return false; return n === "八水灣簡約公屋" || n === "八水海灣酒店" || n === "八水新城臨海" || n === "八水體育館" || n === "八水運動場" || n === "八水警署" || n === "八水消防局" || n.includes("上門大學") || n.includes("上大（"); },
  pakShuiBay: (n) => n === "八水貿易廣場" || n === "八水灣畔" || n === "八水博覽館" || n === "八水 (博覽館) 總站" || n.includes("東灣庭") || n.includes("八水灣花園"),
  sanLuenBay: (n) => n.includes("新聯灣") || n === "聯城路遊樂場",
  namWaiCentral: (n) => n === "南圍站" || n === "南圍站總站" || n === "南威花園" || n === "南圍灣消防局" || n === "南圍游泳池" || n === "柯文田邨中田樓" || n === "南圍公園" || n === "南圍休憩公園",
  omtInterchange: (n) => n === "上門社會大學" || n === "新都市廣場三期" || n === "廖偉民基金中學",
  namLuenRoad: (n) => n === "柯文田站" || n === "柯文田邨蒲田樓",
  psHighwayBBI: (n) => n.includes("八水公路轉車站"),
  tigerTunnel: (n) => n.includes("老虎山隧道轉車站"),
  meiFooWong: (n) => n.includes("美乎王") || n.includes("香蕉角公園"),
  cheungShing: (n) => n === "長盛巴士總站" || n.includes("長盛邨")
};

const DT_SEGMENT_PAIRS = [
  { a: DT_GROUPS.tigerTunnel, b: DT_GROUPS.deerLakeInterchange, dt: 9 },
  { a: DT_GROUPS.tigerTunnel, b: DT_GROUPS.meiFooWong, dt: 4 },
  { a: DT_GROUPS.tigerTunnel, b: DT_GROUPS.chungMuk, dt: 5 },
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.meiLaiHouse, dt: 4 },
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.pakShuiWest, dt: 10 },
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.sanLuenBay, dt: 15 },
  { a: DT_GROUPS.deerLakeInterchange, b: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), dt: 17 },
  { a: DT_GROUPS.chungMuk, b:  DT_GROUPS.pakShuiWest, dt: 5 },
  { a: DT_GROUPS.chungMuk, b: DT_GROUPS.sanLuenBay, dt: 10 },
  { a: DT_GROUPS.chungMuk, b: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), dt: 12 },
  { a: DT_GROUPS.pakShuiBay, b: DT_GROUPS.deerLakeInterchange, dt: 12 },
  { a: DT_GROUPS.pakShuiBay, b: DT_GROUPS.chungMuk, dt: 7 },
  { a: DT_GROUPS.pakShuiBay, b: DT_GROUPS.sanLuenBay, dt: 3 },
  { a: DT_GROUPS.pakShuiBay, b: DT_GROUPS.namWaiCentral, dt: 3 },
  { a: DT_GROUPS.pakShuiBay, b: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), dt: 5 },
  { a: DT_GROUPS.psHighwayBBI, b: DT_GROUPS.sanLuenBay, dt: 4 },
  { a: DT_GROUPS.namLuenRoad, b: DT_GROUPS.sanLuenBay, dt: 3.5 },
  { a: DT_GROUPS.cheungShing, b: DT_GROUPS.psHighwayBBI, dt: 10 },
  {
    a: (n) => n === "頌湖坊" || n === "頌湖苑頌美閣",
    b: (n) => n === "東湖邨湖濱樓" || n === "東湖邨湖水樓" || n === "東湖廣場",
    dt: 3
  },
  // 12X / 13X 特定路段
  {
    routes: ["12X", "13X"],
    a: (n) => n === "南圍游泳池" || n === "南圍灣消防局" || n === "柯文田邨中田樓" || n === "禾峯邨禾泰樓",
    b: (n) => n === "南圍公園" || n === "南威花園",
    dt: 2
  },
  {
    routes: ["12X", "13X"],
    a: (n) => n === "美乎王站",
    b: (n) => n === "南圍公園" || n === "南威花園",
    dt: 2
  }
];

function computeStopDt(routeNum, stops, idx) {
  if (idx <= 0 || !stops[idx] || !stops[idx - 1]) return 0;
  const prev = stops[idx - 1];
  const cur = stops[idx];
  const pName = prev.name_zh || "";
  const cName = cur.name_zh || "";
  let dt = 0;

  // 1. 本站入站 & 上一站離站調整
  for (const rule of DT_STOP_ADJUST) {
    const matchPrev = rule.names ? rule.names.includes(pName) : rule.test(prev);
    const matchCur = rule.names ? rule.names.includes(cName) : rule.test(cur);
    if (matchPrev && rule.outDt) dt += rule.outDt;
    if (matchCur && rule.inDt) dt += rule.inDt;
  }

  // 2. XX（落客站）→ 同名下一站 (-1)
  if (pName.includes("（落客站）") || pName.includes("(落客站)")) {
    const basePrev = pName.replace(/[（(]落客站[）)]/g, "").trim();
    if (basePrev && cName.startsWith(basePrev)) dt -= 1;
  }

  // 3. 同組相鄰車站減時 (-0.5)
  for (const grp of DT_ADJACENT_GROUPS) {
    if (grp.test(prev) && grp.test(cur)) {
      dt += grp.dt;
      break;
    }
  }

  // 4. 跨區／隧道／公路大段加時（雙向）
  for (const seg of DT_SEGMENT_PAIRS) {
    if (seg.route && seg.route !== routeNum) continue;
    if (seg.routes && !seg.routes.includes(routeNum)) continue;
    if ((seg.a(pName) && seg.b(cName)) || (seg.b(pName) && seg.a(cName))) {
      dt += seg.dt;
    }
  }

  return Math.round(dt * 10) / 10;
}

function normalizeTagStopName(name) {
  let s = String(name || "").replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, "");
  let prev;
  do {
    prev = s;
    s = s.replace(/(巴士總站|總站|正門|南門|北門|東門|西門)$/, "");
  } while (s !== prev && s.length > 0);
  return s;
}

function applyAllRouteRules(routeList) {
  if (!Array.isArray(routeList)) return;
  routeList.forEach((r) => {
    ["y", "z"].forEach((dk) => {
      const dirObj = r[dk];
      if (!dirObj || !Array.isArray(dirObj.stops)) return;
      const stops = dirObj.stops;
      const dirStopExactNames = new Set(stops.map((s) => s.name_zh).filter(Boolean));
      const dirStopNormNames = new Set(stops.map((s) => normalizeTagStopName(s.name_zh)).filter(Boolean));

      stops.forEach((s, idx) => {
        // 動態計算 dt（若個別站檔無手動覆寫則套用中央規則）
        if (s.dt === undefined) {
          const computedDt = computeStopDt(r.route, stops, idx);
          if (computedDt !== 0) s.dt = computedDt;
        }

        // 動態計算地標 tags（排除該方向本身已停靠嘅精確站名或同根站名；非 NCT 路線於 detail.js 僅喺 devMode 顯示）
        const zhOut = [];
        const enOut = [];
        const seen = new Set();
        for (const rule of LANDMARK_TAG_RULES) {
          if (!rule.match(s)) continue;
          for (const item of rule.add) {
            if (dirStopExactNames.has(item.zh)) continue;
            const normItem = normalizeTagStopName(item.zh);
            if (normItem && dirStopNormNames.has(normItem)) continue;
            if (seen.has(item.zh)) continue;
            seen.add(item.zh);
            zhOut.push(item.zh);
            enOut.push(item.en);
            if (zhOut.length >= 3) break;
          }
          if (zhOut.length >= 3) break;
        }
        s.tags = zhOut;
        s.tags_en = enOut;
      });
    });
  });
}

// -------------------------------------------------------------------------
// 4. 路線性格、營辦商特性及飛車狂設定（English Keys）
//    載客性格 (type)：
//    - "normal"    ：正常路線（常，預設）
//    - "starved"   ：陰乾線（陰，爆人但疏車）
//    - "dead"      ：頹線（頹，無人又疏車）
//    - "vanity"    ：面子工程（少人；建議配 "reliable" 保班次）
//    - "holiday"   ：假日線（假，星期六、日及紅日先多人，平日偏少）
//    - "dispersal" ：散場線（散，頭站即爆 Lv3，沿途只落唔上）
//    - "hub"       ：樞紐線（聚，{ type: "hub", hubs: [...], fillDir: "y"|"z" }；fillDir 灌水、反方向倒水）
//    - "commuter"  ：睡城線（睡，{ type: "commuter", outDir: "y"|"z" }；朝繁 outDir 爆、晚繁反轉）
//    運行性格 (traits，可疊加陣列或 { trait, ops: [...] } 指定營辦商)：
//    - "speedster" ：飛車王（快車機率 UP）
//    - "turtle"    ：龜速王（碌車機率 UP）
//    - "flaky"     ：甩底王（鬼車機率 UP）
//    - "cut"       ：消失法術（直接斬班，連預定班次都唔出）
//    - "reliable"  ：保班次（鬼車/壞車機率大減）
//    - "spam"      ：Spam 王（繁時/日間隨機插隊加開實時車）
//    - "vintage"   ：老爺車（壞車機率大增 + 微增碌車）
// -------------------------------------------------------------------------
const OP_TRAITS = {
  KST: [{ trait: "vintage", excludePrefixes: ["13", "42"] }]
};

const RG_CONFIG = {
  op: "PIB",
  routes: ["22M", "23B", "N23"]
};

const ROUTE_DEMAND = {
  "11C":  { type: "commuter", outDir: "z" },
  "11M":  { type: "commuter", outDir: "y" },
  "11P":  { type: "commuter", outDir: "z" },
  "11S":  { type: "commuter", outDir: "z" },
  "11D":  "holiday",
  "11K":  "holiday",
  "11K*": "holiday",
  "15K":  "holiday",
  "15K*": "holiday",
  "12":   { traits: [{ trait: "spam", ops: ["MB"] }] },
  "15X":  { traits: [{ trait: "spam", ops: ["MB"] }] },
  "13":   { type: "hub", hubs: ["八水站"], fillDir: "z" },
  "13A":  "starved",
  "13B":  "dead",
  "13C":  { traits: [{ trait: "turtle", ops: ["NCT"] }] },
  "21":   { traits: ["flaky"] },
  "21X":  { traits: ["flaky"] },
  "24":   { traits: [{ trait: "cut", ops: ["EMB"] }] },
  "25":   { type: "hub", hubs: ["中木市中心"], fillDir: "y" },
  "25P":  { type: "hub", hubs: ["中木市中心"], fillDir: "y" },
  "25S":  { type: "hub", hubs: ["中木市中心"], fillDir: "y" },
  "26U":  ["dead", "cut"],
  "27P":  { type: "hub", hubs: ["中木市中心"], fillDir: "y" },
  "27X":  ["dead", "speedster"],
  "N11":  { traits: ["speedster"] }
};

const DEMAND_TYPES = new Set(["normal", "starved", "dead", "vanity", "holiday", "dispersal", "hub", "commuter"]);

function getRouteDemandProfile(route) {
  const empty = { type: "normal", hubs: [], fillDir: "", outDir: "", traits: [] };
  if (!route) return empty;
  const raw = ROUTE_DEMAND[route.route] || ROUTE_DEMAND[route.id];
  if (!raw) {
    if (String(route.route || "").startsWith("X")) return { ...empty, type: "dispersal" };
    return empty;
  }
  if (typeof raw === "string") {
    return DEMAND_TYPES.has(raw) ? { ...empty, type: raw } : { ...empty, traits: [raw] };
  }
  if (Array.isArray(raw)) {
    const out = { ...empty, traits: [] };
    raw.forEach((item) => {
      if (typeof item === "string" && DEMAND_TYPES.has(item)) out.type = item;
      else if (item) out.traits.push(item);
    });
    return out;
  }
  return {
    type: raw.type || (String(route.route || "").startsWith("X") ? "dispersal" : "normal"),
    hubs: Array.isArray(raw.hubs) ? raw.hubs : [],
    fillDir: raw.fillDir || "",
    outDir: raw.outDir || "",
    traits: Array.isArray(raw.traits) ? raw.traits : []
  };
}

function getTripTraits(route, op) {
  const set = new Set();
  if (!route) return set;
  const routeCode = String(route.route || "");
  const routeOps = Array.isArray(route.operators)
    ? route.operators
    : (route.operators ? [route.operators] : []);
  const checkOps = op === "ALL" ? routeOps : [op];

  const profile = getRouteDemandProfile(route);
  profile.traits.forEach((entry) => {
    if (typeof entry === "string") {
      set.add(entry);
    } else if (entry && entry.trait) {
      if (!Array.isArray(entry.ops) || entry.ops.length === 0 || checkOps.some((o) => entry.ops.includes(o))) {
        set.add(entry.trait);
      }
    }
  });

  if (typeof OP_TRAITS !== "undefined") {
    checkOps.forEach((o) => {
      const rules = OP_TRAITS[o];
      if (!Array.isArray(rules)) return;
      rules.forEach((rule) => {
        if (!rule || !rule.trait) return;
        const excluded = Array.isArray(rule.excludePrefixes) && rule.excludePrefixes.some((p) => routeCode.startsWith(p));
        if (!excluded) set.add(rule.trait);
      });
    });
  }
  return set;
}
