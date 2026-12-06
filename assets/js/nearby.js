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

function searchStopSuggestions(query, limit = 6) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const scored = [];
  for (const [name, node] of stopIndex.entries()) {
    const zhLow = name.toLowerCase();
    const enLow = (node.name_en || "").toLowerCase();
    let score = 0;
    if (zhLow === q || enLow === q) {
      score = 400;
    } else if (zhLow.startsWith(q) || enLow.startsWith(q)) {
      score = 300;
    } else if (zhLow.includes(q) || enLow.includes(q)) {
      score = 200;
    } else if (
      [...node.tags].some((t) => t.toLowerCase().includes(q)) ||
      [...node.tags_en].some((t) => t.toLowerCase().includes(q))
    ) {
      score = 100;
    }
    if (score === 0) continue;
    const isHub = name.includes("總站") || name.includes("轉車站") ? 25 : 0;
    const freqBonus = Math.min(40, (node.items ? node.items.length : 0) * 2);
    scored.push({ node, score: score + isHub + freqBonus });
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.node.name_zh.length !== b.node.name_zh.length) return a.node.name_zh.length - b.node.name_zh.length;
    return a.node.name_zh.localeCompare(b.node.name_zh);
  });
  return scored.slice(0, limit).map((x) => x.node);
}

function renderLocSuggestions() {
  const q = $("mockLocInput").value.trim().toLowerCase();
  $("clearLocBtn").classList.toggle("hidden", !q);
  const box = $("locSuggestions");
  if (!q) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const matches = searchStopSuggestions(q, 6);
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

// isNearbyBlacklisted(a, b) is centrally defined in assets/js/rules.js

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
