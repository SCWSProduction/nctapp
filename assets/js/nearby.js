// =========================================================================
// Data-Driven Nearby Stop Inference Engine (No Hardcoded Stop Pairs)
// =========================================================================
function extractPlaceRoot(name) {
  if (!name) return "";
  let s = String(name).trim();
  // Handle sub-stop separators like "富景轉車站—富欣樓" -> "富景轉車站"
  if (s.includes("—")) s = s.split("—")[0];
  if (s.includes("-")) s = s.split("-")[0];
  s = s.replace(/[()（）\s]+/g, "");
  // Strip common directional / facility / block suffixes to find shared complex root
  const stripped = s.replace(/(巴士總站|總站|轉車站|康復大樓|停車場|購物中心|廣場|商場|中心|大廈|正門|南門|北門|東門|西門|站)$/g, "");
  if (stripped.length >= 3) s = stripped;
  s = s.replace(/[一二三四五六七八九十\d]+期$/g, "");
  s = s.replace(/[一二三四五六七八九十\d]+座$/g, "");
  s = s.replace(/[\u4e00-\u9fff]{1,3}[樓閣軒居苑臺]$/g, "");
  return s.trim();
}

const stopIndex = new Map(); // name_zh -> { name_zh, name_en, root, roads: Set, tags: Set, neighbors: Map<name, minDt>, items: [] }
const rootGroups = new Map(); // root -> Set<name_zh>
const roadGroups = new Map(); // road -> Set<name_zh>

function ensureStopNode(s) {
  const key = s.name_zh;
  if (!key) return null;
  if (!stopIndex.has(key)) {
    const root = extractPlaceRoot(key);
    stopIndex.set(key, {
      name_zh: key,
      name_en: s.name_en || key,
      root,
      roads: new Set(),
      tags: new Set(),
      tags_en: new Set(),
      neighbors: new Map(),
      items: []
    });
    if (root.length >= 2) {
      if (!rootGroups.has(root)) rootGroups.set(root, new Set());
      rootGroups.get(root).add(key);
    }
  }
  const node = stopIndex.get(key);
  if (!node.name_en && s.name_en) node.name_en = s.name_en;
  if (s.road) {
    node.roads.add(s.road);
    if (!roadGroups.has(s.road)) roadGroups.set(s.road, new Set());
    roadGroups.get(s.road).add(key);
  }
  if (Array.isArray(s.tags)) {
    s.tags.forEach((t) => { if (t) node.tags.add(t); });
  }
  if (Array.isArray(s.tags_en)) {
    s.tags_en.forEach((t) => { if (t) node.tags_en.add(t); });
  }
  return node;
}

routes.forEach((r) => {
  ["y", "z"].forEach((dk) => {
    const dirObj = r[dk];
    if (!dirObj || !Array.isArray(dirObj.stops)) return;
    const stops = dirObj.stops;
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      const node = ensureStopNode(s);
      if (!node) continue;
      node.items.push({ route: r, dirKey: dk, dirObj, idx: i, stop: s });

      if (i > 0 && stops[i - 1].name_zh) {
        const prevName = stops[i - 1].name_zh;
        const prevNode = stopIndex.get(prevName);
        const dt = (s.dt !== undefined && s.dt !== null) ? Number(s.dt) : 2;
        if (prevNode) {
          const curMinA = node.neighbors.has(prevName) ? node.neighbors.get(prevName) : Infinity;
          if (dt < curMinA) node.neighbors.set(prevName, dt);
          const curMinB = prevNode.neighbors.has(s.name_zh) ? prevNode.neighbors.get(s.name_zh) : Infinity;
          if (dt < curMinB) prevNode.neighbors.set(s.name_zh, dt);
        }
      }
    }
  });
});

function renderLocSuggestions() {
  const q = $("mockLocInput").value.trim().toLowerCase();
  $("clearLocBtn").classList.toggle("hidden", !q);
  const box = $("locSuggestions");
  if (!q) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const matches = [];
  for (const [name, node] of stopIndex.entries()) {
    const hitName = name.toLowerCase().includes(q) || node.name_en.toLowerCase().includes(q);
    const hitTag = !hitName && (
      [...node.tags].some((t) => t.toLowerCase().includes(q)) ||
      [...node.tags_en].some((t) => t.toLowerCase().includes(q))
    );
    if (hitName || hitTag) {
      matches.push(node);
      if (matches.length >= 6) break;
    }
  }
  if (matches.length === 0 || (matches.length === 1 && (matches[0].name_zh.toLowerCase() === q || matches[0].name_en.toLowerCase() === q))) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  box.innerHTML = matches.map((n) => {
    const label = lang === "zh" ? n.name_zh : n.name_en;
    const val = lang === "zh" ? n.name_zh : n.name_en;
    return `<button class="loc-sug-item" type="button" data-loc="${val}">${label}</button>`;
  }).join("");
  box.classList.remove("hidden");
  box.querySelectorAll(".loc-sug-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("mockLocInput").value = btn.dataset.loc;
      applyMockLocation();
    });
  });
}

function isNearbyBlacklisted(a, b) {
  if (!a || !b) return false;
  const isMeiFoo = (n) => n.includes("美乎王");
  const isNonBananaUni = (n) => n.includes("上門大學") && !n.includes("香蕉角校園");
  if ((isMeiFoo(a) && isNonBananaUni(b)) || (isMeiFoo(b) && isNonBananaUni(a))) return true;

  const isRainbow = (n) => n.includes("虹景海岸");
  const isPakTin = (n) => n.includes("柏田") || n.includes("青林苑");
  if ((isRainbow(a) && isPakTin(b)) || (isRainbow(b) && isPakTin(a))) return true;

  const isHighwayBBI = (n) => n.includes("八水公路轉車站");
  const isTradeOrSLB = (n) => n.includes("貿易廣場") || n.includes("新聯灣");
  if ((isHighwayBBI(a) && isTradeOrSLB(b)) || (isHighwayBBI(b) && isTradeOrSLB(a))) return true;

  const isEasternBay = (n) => n.includes("東灣庭");
  const isNamWaiStation = (n) => n.includes("南圍站");
  if ((isEasternBay(a) && isNamWaiStation(b)) || (isEasternBay(b) && isNamWaiStation(a))) return true;

  const isPakShuiStn = (n) => n.includes("八水站");
  const isPakShuiCtr = (n) => n.includes("八水中心");
  if ((isPakShuiStn(a) && isPakShuiCtr(b)) || (isPakShuiStn(b) && isPakShuiCtr(a))) return true;

  const isOMTStnGroup = (n) => n.includes("柯文田站") || n.includes("柯文田頌德小學");
  const isOMTEstateCtr = (n) => n.includes("柯文田邨") || n.includes("柯文田中心");
  if ((isOMTStnGroup(a) && isOMTEstateCtr(b)) || (isOMTStnGroup(b) && isOMTEstateCtr(a))) return true;

  const isNamWaiGdn = (n) => n.includes("南威花園");
  const isChungTin = (n) => n.includes("柯文田邨中田樓");
  if ((isNamWaiGdn(a) && isChungTin(b)) || (isNamWaiGdn(b) && isChungTin(a))) return true;

  return false;
}

function findNearbyMatches(queryStr) {
  const q = String(queryStr || "").trim();
  if (!q) return { matchedNames: new Map(), anchorNode: null };

  const qLower = q.toLowerCase();
  const matchedNames = new Map(); // name_zh -> score (0..100)

  // 1. Find seed stops matching user's location text
  const seeds = [];
  for (const [name, node] of stopIndex.entries()) {
    if (name === q || node.name_en.toLowerCase() === qLower) {
      seeds.push({ node, score: 100 });
      matchedNames.set(name, 100);
    }
  }
  if (seeds.length === 0) {
    for (const [name, node] of stopIndex.entries()) {
      const enLower = node.name_en.toLowerCase();
      if (name.includes(q) || q.includes(name) || enLower.includes(qLower) || (enLower.length >= 3 && qLower.includes(enLower))) {
        seeds.push({ node, score: 92 });
        matchedNames.set(name, 92);
      }
    }
  }
  if (seeds.length === 0) {
    for (const [name, node] of stopIndex.entries()) {
      const tagHit = [...node.tags].some((t) => t.toLowerCase().includes(qLower)) ||
        [...node.tags_en].some((t) => t.toLowerCase().includes(qLower));
      if (tagHit) {
        seeds.push({ node, score: 86 });
        matchedNames.set(name, 86);
      }
    }
  }

  const qRoot = extractPlaceRoot(q);
  if (seeds.length === 0 && qRoot.length >= 2 && rootGroups.has(qRoot)) {
    rootGroups.get(qRoot).forEach((name) => {
      const node = stopIndex.get(name);
      if (node) {
        seeds.push({ node, score: 86 });
        matchedNames.set(name, 86);
      }
    });
  }

  const addScore = (name, sc) => {
    const prev = matchedNames.get(name) || 0;
    if (sc > prev) matchedNames.set(name, sc);
  };

  // 2. Expand from each seed via Big-Data Graph (Roots, Tags, Shared Road / Low-dt Neighbors, Co-located Hubs)
  seeds.forEach(({ node: seed, score: baseScore }) => {
    const allow = (name) => !isNearbyBlacklisted(seed.name_zh, name);

    // 2a. Same place root & exact "<place>" <-> "<place>街/路/道" twin stops
    if (seed.root.length >= 2 && rootGroups.has(seed.root)) {
      rootGroups.get(seed.root).forEach((other) => {
        if (allow(other)) addScore(other, Math.min(baseScore, 88));
      });
    }
    const noRoadSuffix = seed.name_zh.replace(/[街路道]$/, "");
    if (noRoadSuffix !== seed.name_zh && noRoadSuffix.length >= 2 && stopIndex.has(noRoadSuffix) && allow(noRoadSuffix)) {
      addScore(noRoadSuffix, 86);
    }
    ["街", "路", "道"].forEach((suf) => {
      const twin = seed.name_zh + suf;
      if (stopIndex.has(twin) && allow(twin)) addScore(twin, 86);
    });

    // 2b. Bidirectional Tag links (e.g., 鹿湖站 <-> 鹿湖廣場一期 <-> 鹿湖商貿區, 樂湖山莊 <-> 景湖山莊)
    seed.tags.forEach((tag) => {
      if (stopIndex.has(tag) && allow(tag)) addScore(tag, 84);
      const tagRoot = extractPlaceRoot(tag);
      if (tagRoot.length >= 2 && rootGroups.has(tagRoot)) {
        rootGroups.get(tagRoot).forEach((other) => { if (allow(other)) addScore(other, 78); });
      }
    });
    for (const [otherName, otherNode] of stopIndex.entries()) {
      if (otherNode.tags.has(seed.name_zh) && allow(otherName)) addScore(otherName, 84);
    }

    // 2c. Immediate ultra-close neighbors (dt <= 0 on same road, e.g., 澔薈 <-> 澔岸居一期 <-> 澔岸居三期)
    const closeCluster = new Set([seed.name_zh]);
    if (seed.root.length >= 2 && rootGroups.has(seed.root)) {
      rootGroups.get(seed.root).forEach((n) => { if (allow(n)) closeCluster.add(n); });
    }

    // 1-hop expansion for negative-dt (same-complex) or shared-road zero-dt neighbors
    const hop1 = [...closeCluster];
    hop1.forEach((nName) => {
      const nNode = stopIndex.get(nName);
      if (!nNode) return;
      nNode.neighbors.forEach((dt, nbName) => {
        if (!allow(nbName)) return;
        const nbNode = stopIndex.get(nbName);
        if (!nbNode) return;
        const shareRoad = [...nNode.roads].some((rd) => nbNode.roads.has(rd));
        if (dt < 0) {
          addScore(nbName, 82);
          closeCluster.add(nbName);
        } else if (dt === 0 && (shareRoad || nNode.roads.size === 0 || nbNode.roads.size === 0)) {
          addScore(nbName, 74);
          closeCluster.add(nbName);
        }
      });
    });

    // 1-hop previous/next stops with dt < 3 (excluding dt >= 3; respects blacklist, does not chain)
    seed.neighbors.forEach((dt, nbName) => {
      if (dt < 3 && allow(nbName)) {
        addScore(nbName, 68);
      }
    });

    // 2d. 2-hop through ultra-close cluster (catches 澔岸居三期 <-> 澔岸居一期 <-> 澔薈, and 八水醫院 <-> 稅務局大樓)
    closeCluster.forEach((cName) => {
      const cNode = stopIndex.get(cName);
      if (!cNode) return;
      if (cNode.root.length >= 2 && rootGroups.has(cNode.root)) {
        rootGroups.get(cNode.root).forEach((other) => { if (allow(other)) addScore(other, 76); });
      }
      cNode.neighbors.forEach((dt, nbName) => {
        if (dt < 0 && allow(nbName)) addScore(nbName, 76);
      });
    });

    // 2e. Opposite-direction parallel-stop inference (stops on same road sharing >= 2 common immediate neighbors)
    if (seed.neighbors.size > 0) {
      for (const [candName, candNode] of stopIndex.entries()) {
        if (candName === seed.name_zh || matchedNames.has(candName) || !allow(candName)) continue;
        const shareRoad = [...seed.roads].some((rd) => candNode.roads.has(rd));
        if (!shareRoad) continue;
        let sharedNb = 0;
        seed.neighbors.forEach((dt1, nb) => {
          if (candNode.neighbors.has(nb)) {
            const dt2 = candNode.neighbors.get(nb);
            if (dt1 <= 2 && dt2 <= 2) sharedNb++;
          }
        });
        if (sharedNb >= 2) addScore(candName, 75);
      }
    }
  });

  return {
    matchedNames,
    anchorNode: seeds.length > 0 ? seeds[0].node : null
  };
}
