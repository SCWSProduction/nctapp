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
  [{ include: ["南威花園"] }, { include: ["柯文田邨中田樓"] }]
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
  // 樂湖山莊 ↔ 景湖山莊
  { match: (s) => s.name_zh === "樂湖山莊", add: [{ zh: "景湖山莊", en: "King Wu Villa" }] },
  { match: (s) => s.name_zh === "景湖山莊", add: [{ zh: "樂湖山莊", en: "Lok Wu Villa" }] },

  // 澔岸居五期 ↔ 紫湖花園
  { match: (s) => s.name_zh === "澔岸居五期", add: [{ zh: "紫湖花園", en: "Tsz Wu Garden" }] },
  { match: (s) => s.name_zh === "紫湖花園", add: [{ zh: "澔岸居五期", en: "Heladeria Gardens Phase 5" }] },

  // 鹿湖站 ↔ 鹿湖廣場一期 ↔ 鹿湖商貿區（三方互通）
  {
    match: (s) => s.name_zh === "鹿湖站" || s.name_zh === "鹿湖站總站",
    add: [
      { zh: "鹿湖廣場一期", en: "Deer Lake Plaza Phase 1" },
      { zh: "鹿湖商貿區", en: "Deer Lake CBD" }
    ]
  },
  {
    match: (s) => s.name_zh === "鹿湖廣場一期",
    add: [
      { zh: "鹿湖站", en: "Deer Lake Station" },
      { zh: "鹿湖商貿區", en: "Deer Lake CBD" }
    ]
  },
  {
    match: (s) => s.name_zh === "鹿湖商貿區",
    add: [
      { zh: "鹿湖站", en: "Deer Lake Station" },
      { zh: "鹿湖廣場一期", en: "Deer Lake Plaza Phase 1" }
    ]
  },

  // 激安殿堂 → 翠田邨（單向）
  { match: (s) => s.name_zh === "激安殿堂", add: [{ zh: "翠田邨", en: "Tsui Tin Estate" }] },

  // 八水新城迎海 ↔ 明福花園
  { match: (s) => s.name_zh === "八水新城迎海", add: [{ zh: "明福花園", en: "Ming Fook Garden" }] },
  { match: (s) => s.name_zh === "明福花園", add: [{ zh: "八水新城迎海", en: "Acqua Park I" }] },

  // 八水灣畔（僅限博覽館西路）→ 八水博覽館（單向）
  {
    match: (s) => s.name_zh === "八水灣畔" && s.road === "博覽館西路",
    add: [{ zh: "八水博覽館", en: "AcquaVista-Expo" }]
  },

  // 金都會大廈 ↔ 中木公園（含中木公園東門）
  { match: (s) => s.name_zh === "金都會大廈", add: [{ zh: "中木公園", en: "Chung Muk Park" }] },
  {
    match: (s) => s.name_zh === "中木公園" || s.name_zh === "中木公園東門",
    add: [{ zh: "金都會大廈", en: "Metropolis Mansion" }]
  },

  // 中木市中心 ↔ 中木碼頭、豐堤海灣（豐堤海灣不加中木碼頭）
  {
    match: (s) => s.name_zh === "中木市中心" || s.name_zh === "中木市中心總站",
    add: [
      { zh: "中木碼頭", en: "Chung Muk Ferry" },
      { zh: "豐堤海灣", en: "Midwood Heights" }
    ]
  },
  {
    match: (s) => s.name_zh === "中木碼頭",
    add: [
      { zh: "中木市中心", en: "Chung Muk Central" },
      { zh: "豐堤海灣", en: "Midwood Heights" }
    ]
  },
  {
    match: (s) => s.name_zh === "豐堤海灣",
    add: [{ zh: "中木市中心", en: "Chung Muk Central" }]
  }
];

// -------------------------------------------------------------------------
// 3. 行車時間 "dt" 規則（多條規則同時命中同一站時數值直接疊加）
// -------------------------------------------------------------------------
const DT_STOP_ADJUST = [
  { names: ["八水站總站", "中木市中心總站", "八水廣場總站", "鹿湖站總站", "八水碼頭總站"], inDt: 2, outDt: 2 },
  { names: ["富景轉車站"], inDt: 1, outDt: 1 },
  { names: ["鹿湖交匯處", "南圍站總站"], inDt: 1, outDt: 2 },
  { test: (s) => /^虹景海岸.*居/.test(s.name_zh || ""), inDt: -1, outDt: 0 }
];

const DT_ADJACENT_GROUPS = [
  { test: (s) => (s.name_zh || "").includes("東湖邨"), dt: -0.5 },
  {
    test: (s) => {
      const n = s.name_zh || "";
      if (n.includes("澔岸居五期")) return false;
      return n.includes("澔岸居") || n.includes("澔薈") || n.includes("鹿湖官立小學");
    },
    dt: -0.5
  },
  { test: (s) => (s.name_zh || "").includes("新聯灣"), dt: -0.5 },
  { test: (s) => (s.name_zh || "").includes("富華邨") || (s.name_zh || "").includes("錦華居"), dt: -0.5 },
  { test: (s) => (s.road || "").includes("忠勇街") || (s.name_zh || "").includes("忠勇街"), dt: -0.5 }
];

const DT_GROUPS = {
  deerLakeInterchange: (n) => n === "鹿湖交匯處" || n === "雅逸軒" || n === "綠暉園" || n === "鹿湖邨興湖樓",
  dlCentralSquare: (n) => n === "鹿湖中央廣場",
  meiLaiHouse: (n) => n === "富麗苑美麗閣",
  chungMuk: (n) => n === "中木市中心總站" || n === "中木碼頭" || n === "中木碼頭 (北)" || n === "中木碼頭（北）" || n === "豐堤海灣" || n === "豐堤海灣二期商場" || n === "松木中心" || n === "港灣匯一期" || n === "眺日居" || n === "創富商業廣場",
  pakShuiWest: (n) => { if (n.includes("香蕉角校園")) return false; return n === "八水灣簡約公屋" || n === "八水海灣酒店" || n === "八水新城臨海" || n === "八水體育館" || n === "八水運動場" || n.includes("上門大學") || n.includes("上大（"); },
  tradeSquare: (n) => n === "八水貿易廣場",
  sanLuenBay: (n) => n.includes("新聯灣") || n === "聯城路遊樂場",
  shingMunRiver: (n) => n === "八水灣畔" || n === "東灣庭" || n === "東灣庭總站" || n === "八水博覽館" || n === "八水 (博覽館) 總站" || n === "八水灣花園" || n === "八水灣花園二期",
  namWaiCentral: (n) => n === "南圍站" || n === "南圍站總站" || n === "南威花園" || n === "南圍灣消防局" || n === "南圍游泳池" || n === "柯文田邨中田樓" || n === "南圍公園" || n === "南圍休憩公園",
  omtInterchange: (n) => n === "上門社會大學" || n === "新都市廣場三期" || n === "廖偉民基金中學",
  namLuenRoad: (n) => n === "柯文田站" || n === "柯文田邨蒲田樓",
  psHighwayBBI: (n) => n.includes("八水公路轉車站"),
  tigerTunnel: (n) => n.includes("老虎山隧道轉車站"),
  meiFooWong: (n) => n.includes("美乎王") || n.includes("香蕉角公園"),
  cheungShing: (n) => n === "長盛巴士總站" || n.includes("長盛邨")
};

const DT_SEGMENT_PAIRS = [
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.tigerTunnel, dt: 8 },
  { a: DT_GROUPS.tigerTunnel, b: DT_GROUPS.meiFooWong, dt: 4 },
  { a: DT_GROUPS.tigerTunnel, b: DT_GROUPS.chungMuk, dt: 5 },
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.meiLaiHouse, dt: 4 },
  { a: DT_GROUPS.deerLakeInterchange, b: DT_GROUPS.pakShuiWest, dt: 11 },
  { a: DT_GROUPS.chungMuk, b: DT_GROUPS.pakShuiWest, dt: 6 },
  { a: DT_GROUPS.namWaiCentral, b: DT_GROUPS.shingMunRiver, dt: 5 },
  { a: DT_GROUPS.cheungShing, b: DT_GROUPS.psHighwayBBI, dt: 10 },
  { a: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), b: DT_GROUPS.tradeSquare, dt: 5 },
  { a: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), b: DT_GROUPS.chungMuk, dt: 9 },
  { a: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), b: DT_GROUPS.dlCentralSquare, dt: 12 },
  { a: (n) => DT_GROUPS.omtInterchange(n) || DT_GROUPS.psHighwayBBI(n), b: DT_GROUPS.deerLakeInterchange, dt: 15 },
  { a: DT_GROUPS.chungMuk, b: DT_GROUPS.sanLuenBay, dt: 8.5 },
  { a: DT_GROUPS.sanLuenBay, b: DT_GROUPS.namLuenRoad, dt: 3.5 },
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

function applyAllRouteRules(routeList) {
  if (!Array.isArray(routeList)) return;
  routeList.forEach((r) => {
    const isNct = Array.isArray(r.operators) ? r.operators.includes("NCT") : r.operators === "NCT";
    ["y", "z"].forEach((dk) => {
      const dirObj = r[dk];
      if (!dirObj || !Array.isArray(dirObj.stops)) return;
      const stops = dirObj.stops;
      const dirStopExactNames = new Set(stops.map((s) => s.name_zh).filter(Boolean));

      stops.forEach((s, idx) => {
        // 動態計算 dt（若個別站檔無手動覆寫則套用中央規則）
        if (s.dt === undefined) {
          const computedDt = computeStopDt(r.route, stops, idx);
          if (computedDt !== 0) s.dt = computedDt;
        }

        // 動態計算地標 tags（僅 NCT 路線，且排除該方向本身已停靠嘅精確站名）
        if (!isNct) {
          s.tags = [];
          s.tags_en = [];
        } else {
          const zhOut = [];
          const enOut = [];
          const seen = new Set();
          for (const rule of LANDMARK_TAG_RULES) {
            if (!rule.match(s)) continue;
            for (const item of rule.add) {
              if (dirStopExactNames.has(item.zh)) continue;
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
        }
      });
    });
  });
}

// -------------------------------------------------------------------------
// 4. 路線載客量性格表（English Keys）
//    未列明嘅路線預設為 "normal"（X* 散場線自動預設為 "dispersal"）
//    - "normal"    ：正常路線（常，預設）
//    - "starved"   ：陰乾線（陰，爆人但疏車）
//    - "vanity"    ：面子工程（面，少人但密車）
//    - "dead"      ：頹線（頹，無人又疏車）
//    - "holiday"   ：假日線（假，星期六、日及紅日先多人，平日偏少）
//    - "dispersal" ：散場線（散，頭站即爆 Lv3，沿途只落唔上）
//    - "hub"       ：樞紐線（聚，可寫成 { type: "hub", hubs: ["轉車站關鍵字", ...] }）
// -------------------------------------------------------------------------
const ROUTE_DEMAND = {
  "11D": "holiday",
  "11K": "holiday",
  "11K*": "holiday",
  "15K": "holiday",
  "15K*": "holiday",
  "26U": "dead",
  "13A": "starved"
};

function getRouteDemandProfile(route) {
  if (!route) return { type: "normal", hubs: [] };
  const raw = ROUTE_DEMAND[route.route] || ROUTE_DEMAND[route.id];
  if (!raw) {
    if (String(route.route || "").startsWith("X")) return { type: "dispersal", hubs: [] };
    return { type: "normal", hubs: [] };
  }
  if (typeof raw === "string") return { type: raw, hubs: [] };
  return { type: raw.type || "normal", hubs: Array.isArray(raw.hubs) ? raw.hubs : [] };
}
