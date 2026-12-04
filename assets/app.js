(function () {
  function normalizeOps(ops) {
    if (Array.isArray(ops)) return ops;
    return ops ? [ops] : [];
  }

  function hasOperator(r, op) {
    return normalizeOps(r && r.operators).includes(op);
  }

  function routeId(r) {
    return (r && r.id) ? r.id : (r ? r.route : "");
  }

  function parseRouteKey(routeStr) {
    const m = String(routeStr).match(/^([A-Za-z]*)(\d+)(.*)$/);
    if (!m) return { hasPrefix: 2, prefix: routeStr, num: 999999, suffix: "" };
    return {
      hasPrefix: m[1] ? 1 : 0,
      prefix: m[1].toUpperCase(),
      num: parseInt(m[2], 10),
      suffix: m[3].toUpperCase()
    };
  }

  const routes = (window.NCT_ROUTES || []).slice().sort((a, b) => {
    const aNct = hasOperator(a, "NCT") ? 0 : 1;
    const bNct = hasOperator(b, "NCT") ? 0 : 1;
    if (aNct !== bNct) return aNct - bNct;

    const ka = parseRouteKey(a.route);
    const kb = parseRouteKey(b.route);
    if (ka.hasPrefix !== kb.hasPrefix) return ka.hasPrefix - kb.hasPrefix;
    if (ka.prefix !== kb.prefix) return ka.prefix.localeCompare(kb.prefix);
    if (ka.num !== kb.num) return ka.num - kb.num;
    return ka.suffix.localeCompare(kb.suffix);
  });

  function detectSystemLang() {
    const prefs = (navigator.languages && navigator.languages.length > 0)
      ? navigator.languages
      : [navigator.language || ""];
    for (const code of prefs) {
      const c = String(code).toLowerCase();
      if (c.startsWith("zh") || c.includes("-hk") || c.includes("-tw") || c.includes("-cn") || c.includes("hans") || c.includes("hant")) {
        return "zh";
      }
    }
    return "en";
  }

  const themeMql = window.matchMedia("(prefers-color-scheme: dark)");
  const savedLang = localStorage.getItem("nct_lang");
  let lang = (savedLang === "zh" || savedLang === "en") ? savedLang : detectSystemLang();

  let themeMode = localStorage.getItem("nct_theme") || "system";
  if (themeMode !== "system" && themeMode !== "light" && themeMode !== "dark") themeMode = "system";

  let mockLocation = localStorage.getItem("nct_mock_loc") || "中木市中心總站";
  let activeTab = "home"; // "home" | "fav" | "nav" | "notices" | "search"
  let onlyInService = false; // Binary filter: false (off) | true (in-service only)
  let currentRoute = null;
  let currentDir = "y";
  let expandedSeq = 1;
  let selectedDayKey = null;
  let tabScrollY = { home: 0, fav: 0, search: 0 };
  let favRoutes = new Set();
  try {
    favRoutes = new Set(JSON.parse(localStorage.getItem("nct_favs") || "[]"));
  } catch (e) {
    favRoutes = new Set();
  }

  const $ = (id) => document.getElementById(id);

  const DAY_ZH = {
    "Mon-Fri": "星期一至五",
    "Mon-Fri (School)": "星期一至五（上課日）",
    "Sat": "星期六",
    "Sat & School Hols": "星期六及學校假期",
    "Sun & PH": "星期日及公眾假期",
    "Sat, Sun & PH": "星期六、日及公眾假期",
    "Daily": "每日"
  };

  function formatDayLabel(key) {
    if (!key) return "-";
    return lang === "zh" ? (DAY_ZH[key] || key) : key;
  }

  function getRouteBadgeClass(r) {
    if (!hasOperator(r, "NCT")) return "type-non-nct";
    if (r.type) return `type-${r.type}`;
    if (r.route === "11B") return "type-express";
    if (r.route === "N11") return "type-night";
    return "type-urban";
  }

  // =========================================================================
  // Data-Driven Nearby Stop Inference Engine (No Hardcoded Stop Pairs)
  // =========================================================================
  function extractPlaceRoot(name) {
    if (!name) return "";
    let s = String(name).trim();
    // Handle sub-stop separators like "富景轉車站—富欣樓" -> "富景轉車站"
    if (s.includes("—")) s = s.split("—")[0];
    if (s.includes("-")) s = s.split("-")[0];
    s = s.replace(/\s*\(.*?\)\s*/g, "");
    // Strip common directional / facility / block suffixes to find shared complex root
    s = s.replace(/(巴士總站|總站|轉車站|康復大樓|停車場|購物中心|廣場|商場|中心|大廈|正門|南門|北門|東門|西門|站)$/g, "");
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
          const dt = Number(s.dt) || 0;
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

      // 2e. Opposite-direction parallel-stop inference (stops sharing >= 2 common immediate neighbors)
      if (seed.neighbors.size > 0) {
        for (const [candName, candNode] of stopIndex.entries()) {
          if (candName === seed.name_zh || matchedNames.has(candName) || !allow(candName)) continue;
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

  // =========================================================================
  // Theme, Language & Options Controls
  // =========================================================================
  function applyTheme() {
    const resolvedTheme = themeMode === "system" ? (themeMql.matches ? "dark" : "light") : themeMode;
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    localStorage.setItem("nct_theme", themeMode);
    const themeIdx = themeMode === "system" ? 0 : (themeMode === "light" ? 1 : 2);
    const tInd = $("optThemeIndicator");
    if (tInd) tInd.style.setProperty("--seg-idx", String(themeIdx));
    $("optThemeSystem").classList.toggle("active", themeMode === "system");
    $("optThemeLight").classList.toggle("active", themeMode === "light");
    $("optThemeDark").classList.toggle("active", themeMode === "dark");
  }

  function applyLang() {
    document.documentElement.lang = lang === "zh" ? "zh-HK" : "en";
    const lInd = $("optLangIndicator");
    if (lInd) lInd.style.setProperty("--seg-idx", lang === "zh" ? "0" : "1");
    $("optLangZh").classList.toggle("active", lang === "zh");
    $("optLangEn").classList.toggle("active", lang === "en");
    $("optThemeSystem").textContent = lang === "zh" ? "自動" : "Auto";

    // Bottom navigation labels
    const labels = lang === "zh"
      ? { home: "首頁", fav: "收藏", nav: "導航", notices: "通告" }
      : { home: "Home", fav: "Saved", nav: "Route", notices: "Notices" };
    document.querySelectorAll(".nav-label").forEach((el) => {
      const k = el.dataset.label;
      if (labels[k]) el.textContent = labels[k];
    });

    $("nearbyTitle").textContent = lang === "zh" ? "鄰近路線" : "Nearby Routes";
    $("favTitle").textContent = lang === "zh" ? "收藏路線" : "Favorite Routes";
    updateNavOriginPlaceholder();
    $("navDestInput").placeholder = lang === "zh" ? "輸入目的地站或地點" : "Destination stop or place";
    const sortLabels = lang === "zh"
      ? { smart: "智能建議", fastest: "最短車程", cheapest: "最少車費" }
      : { smart: "Smart", fastest: "Fastest", cheapest: "Cheapest" };
    document.querySelectorAll(".nav-sort-btn").forEach((btn) => {
      if (sortLabels[btn.dataset.sort]) btn.textContent = sortLabels[btn.dataset.sort];
    });
    $("noticesPlaceholderTitle").textContent = lang === "zh" ? "乘客通告" : "Service Notices";
    $("noticesPlaceholderDesc").textContent = lang === "zh" ? "功能開發中，即將推出。" : "Coming soon.";

    $("searchInput").placeholder = lang === "zh" ? "搜尋路線編號" : "Search route number";
    $("optLangLabel").textContent = lang === "zh" ? "語言" : "Language";
    $("optThemeLabel").textContent = lang === "zh" ? "外觀" : "Appearance";
    $("optLocLabel").textContent = lang === "zh" ? "模擬位置" : "Mock Location";
    $("mockLocInput").placeholder = lang === "zh" ? "輸入車站或地點" : "Enter stop or place";

    applyFilterBtns();
    renderActiveTab();
    if (currentRoute) {
      renderDetail();
      if (!$("ttModal").classList.contains("hidden")) openTimetableModal();
      if (!$("notesModal").classList.contains("hidden")) openNotesModal();
    }
  }

  // =========================================================================
  // GMT+8 Time & Simulated ETA Engine
  // =========================================================================
  function getNowGMT8() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 8 * 3600000);
  }

  function getDateStampGMT8(d) {
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  const HK_PUBLIC_HOLIDAYS = new Set([
    "2026-01-01","2026-02-17","2026-02-18","2026-02-19","2026-04-03","2026-04-04","2026-04-06","2026-04-07",
    "2026-05-01","2026-05-25","2026-06-19","2026-07-01","2026-09-26","2026-10-01","2026-10-19","2026-12-25","2026-12-26",
    "2027-01-01","2027-02-06","2027-02-08","2027-02-09","2027-03-26","2027-03-27","2027-03-29","2027-04-05",
    "2027-05-01","2027-05-13","2027-06-09","2027-07-01","2027-09-16","2027-10-01","2027-10-08","2027-12-25","2027-12-27",
    "2028-01-01","2028-01-26","2028-01-27","2028-01-28","2028-04-04","2028-04-14","2028-04-15","2028-04-17",
    "2028-05-01","2028-05-02","2028-05-29","2028-07-01","2028-10-02","2028-10-04","2028-10-26","2028-12-25","2028-12-26",
    "2029-01-01","2029-02-13","2029-02-14","2029-02-15","2029-03-30","2029-03-31","2029-04-02","2029-04-04",
    "2029-05-01","2029-05-21","2029-06-16","2029-07-02","2029-09-24","2029-10-01","2029-10-16","2029-12-25","2029-12-26",
    "2030-01-01","2030-02-02","2030-02-04","2030-02-05","2030-04-05","2030-04-19","2030-04-20","2030-04-22",
    "2030-05-01","2030-05-09","2030-06-05","2030-07-01","2030-09-13","2030-10-01","2030-10-05","2030-12-25","2030-12-26"
  ]);

  function isPublicHolidayGMT8(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return HK_PUBLIC_HOLIDAYS.has(`${y}-${m}-${day}`);
  }

  function pickDayKey(scheduleObj, gmt8Date) {
    if (!scheduleObj) return null;
    const keys = Object.keys(scheduleObj);
    if (keys.length === 0) return null;
    if (keys.includes("Daily")) return "Daily";
    const day = gmt8Date.getDay();
    if (day === 0 || isPublicHolidayGMT8(gmt8Date)) {
      return keys.find((k) => k === "Sun & PH" || k === "Sat, Sun & PH") || keys[0];
    }
    if (day === 6) return keys.find((k) => k === "Sat" || k === "Sat, Sun & PH" || k === "Sat & School Hols") || keys[0];
    return keys.find((k) => k === "Mon-Fri" || k === "Mon-Fri (School)") || keys[0];
  }

  function parseHHMMToMins(str, isNight = false) {
    const m = String(str).match(/^(\d{2}):(\d{2})/);
    if (!m) return null;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (!isNight && h < 4) h += 24;
    return h * 60 + min;
  }

  function minsToHHMM(totalMins) {
    const m = ((totalMins % 1440) + 1440) % 1440;
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function tripRand(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }

  function getTripCondition(routeNum, dirKey, dateStamp, depTimeStr, depMins, op, totalStops) {
    const r = tripRand(`${dateStamp}|${routeNum}|${dirKey}|${op}|${depTimeStr}`);
    const hour = Math.floor(depMins / 60) % 24;
    const isPeak = (hour >= 7 && hour < 10) || (hour >= 17 && hour < 20);

    const pBreakdown = isPeak ? 0.02 : 0.015;
    const pGhost = isPeak ? 0.06 : 0.05;
    const pJam = isPeak ? 0.13 : 0.04;
    const pTurtle = isPeak ? 0.05 : 0.04;
    const pFast = isPeak ? 0.06 : 0.12;

    if (r < pBreakdown) {
      const r2 = tripRand(`bd|${dateStamp}|${routeNum}|${depTimeStr}`);
      const breakIdx = Math.max(2, Math.min(totalStops - 2, Math.floor(r2 * totalStops)));
      return { kind: "breakdown", speedMult: 1.0, speedMult2: 1.0, switchAt: 999, breakIdx };
    }
    if (r < pBreakdown + pGhost) return { kind: "ghost", speedMult: 1.0, speedMult2: 1.0, switchAt: 999 };
    if (r < pBreakdown + pGhost + pJam) {
      const rClear = tripRand(`jc|${dateStamp}|${routeNum}|${depTimeStr}`);
      const clearMins = 10 + Math.floor(rClear * 9);
      const recovers = rClear < 0.5;
      return { kind: "jam", speedMult: 1.45, speedMult2: recovers ? 0.88 : 1.45, switchAt: clearMins };
    }
    if (r < pBreakdown + pGhost + pJam + pTurtle) return { kind: "turtle", speedMult: 1.32, speedMult2: 1.32, switchAt: 999 };
    if (r < pBreakdown + pGhost + pJam + pTurtle + pFast) return { kind: "fast", speedMult: 0.78, speedMult2: 0.78, switchAt: 999 };
    return { kind: "normal", speedMult: 1.0, speedMult2: 1.0, switchAt: 999 };
  }

  function getProgressBase(elapsed, cond) {
    if (elapsed <= 0) return 0;
    if (elapsed <= cond.switchAt) return elapsed / cond.speedMult;
    return cond.switchAt / cond.speedMult + (elapsed - cond.switchAt) / cond.speedMult2;
  }

  function computeRouteState(route, dirKey, dirObj) {
    const now = getNowGMT8();
    const dateStamp = getDateStampGMT8(now);
    const isNight = route.route.startsWith("N");
    let nowMins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    if (!isNight && now.getHours() < 4) nowMins += 1440;

    const dayKey = pickDayKey(dirObj.departures, now);
    const totalStops = dirObj.stops.length;
    const basePerStop = isNight ? 1.0 : 1.5;

    function buildCumBase(stopsArr) {
      const cb = new Array(stopsArr.length).fill(0);
      for (let i = 1; i < stopsArr.length; i++) {
        const dt = Number(stopsArr[i].dt) || 0;
        cb[i] = Math.max(cb[i - 1] + 0.3, cb[i - 1] + basePerStop + dt);
      }
      return cb;
    }

    function matchPartnerStops(mainStops, partnerStops) {
      // Sequential matching so circular routes map the correct leg
      const pairs = [];
      let lastP = -1;
      for (let m = 0; m < mainStops.length; m++) {
        const name = mainStops[m].name_zh;
        if (!name) continue;
        for (let p = lastP + 1; p < partnerStops.length; p++) {
          if (partnerStops[p].name_zh === name) {
            pairs.push([m, p]);
            lastP = p;
            break;
          }
        }
      }
      if (pairs.length >= 2) return pairs;
      // Fallback: try starting from partner's first stop matching later in mainStops (e.g. 22M circular -> 22M* tail)
      const pairs2 = [];
      let lastM = -1;
      for (let p = 0; p < partnerStops.length; p++) {
        const name = partnerStops[p].name_zh;
        if (!name) continue;
        for (let m = lastM + 1; m < mainStops.length; m++) {
          if (mainStops[m].name_zh === name) {
            pairs2.push([m, p]);
            lastM = m;
            break;
          }
        }
      }
      return pairs2.length >= 2 ? pairs2 : [];
    }

    const cumBase = buildCumBase(dirObj.stops);

    const busAtStop = {};
    const allTrips = [];

    function pushTrips(depGroup, routeSeed, variantMode, tripStopsCount = totalStops, stopCumMap = null, partnerCumBase = null, partnerToMainIdx = null) {
      if (!depGroup) return;
      Object.keys(depGroup).forEach((op) => {
        (depGroup[op] || []).forEach((tStr) => {
          const hasDagger = tStr.includes("†");
          if (variantMode === "regularOnly" && hasDagger) return;
          const cleanStr = tStr.replace(/†/g, "");
          const depMins = parseHHMMToMins(cleanStr, isNight);
          if (depMins === null) return;
          const cond = getTripCondition(routeSeed, dirKey, dateStamp, cleanStr, depMins, op, tripStopsCount);
          const hasDeparted = nowMins >= depMins;

          let variant = "";
          if (variantMode === "11K" && hasDagger) variant = "cph";
          else if (variantMode === "regularOnly") variant = "reg";

          allTrips.push({ depMins, hasDeparted, op, cond, variant, stopCumMap, partnerCumBase, partnerToMainIdx });
        });
      });
    }

    if (dayKey && dirObj.departures[dayKey]) {
      pushTrips(dirObj.departures[dayKey], routeId(route), route.route === "11K" ? "11K" : "self");
    }
    if (route.route === "11K*" && dayKey) {
      const main11K = routes.find((r) => r.route === "11K");
      if (main11K && main11K[dirKey]?.departures?.[dayKey]) {
        pushTrips(main11K[dirKey].departures[dayKey], "11K", "regularOnly");
      }
    }
    // Non-NCT * special routes mix silently with their main route (and sibling * variants) at shared stops (no parentheses label)
    if (!hasOperator(route, "NCT")) {
      const baseName = route.route.endsWith("*") ? route.route.slice(0, -1) : route.route;
      const partners = routes.filter((r) =>
        !hasOperator(r, "NCT") &&
        routeId(r) !== routeId(route) &&
        (r.route === baseName || r.route === `${baseName}*`)
      );
      partners.forEach((partner) => {
        const candidateDirs = [dirKey, dirKey === "y" ? "z" : "y"].filter((dk, idx, arr) => arr.indexOf(dk) === idx && partner[dk]);
        for (const pDirKey of candidateDirs) {
          const partnerDir = partner[pDirKey];
          if (!partnerDir || !Array.isArray(partnerDir.stops)) continue;
          const matchedPairs = matchPartnerStops(dirObj.stops, partnerDir.stops);
          if (matchedPairs.length < 2) continue;
          const partnerDayKey = pickDayKey(partnerDir.departures, now);
          if (!partnerDayKey || !partnerDir.departures?.[partnerDayKey]) break;
          const pCumBase = buildCumBase(partnerDir.stops);
          const stopCumMap = new Map();
          const partnerToMainIdx = new Map();
          matchedPairs.forEach(([mIdx, pIdx]) => {
            stopCumMap.set(mIdx, pCumBase[pIdx]);
            partnerToMainIdx.set(pIdx, mIdx);
          });
          pushTrips(partnerDir.departures[partnerDayKey], routeId(partner), "silent", partnerDir.stops.length, stopCumMap, pCumBase, partnerToMainIdx);
          break;
        }
      });
    }

    allTrips.sort((a, b) => a.depMins - b.depMins);
    for (let i = 0; i < allTrips.length; i++) {
      const cur = allTrips[i];
      if (cur.cond.kind === "turtle" || cur.cond.kind === "jam") {
        const prev = i > 0 ? allTrips[i - 1] : null;
        const gapAhead = prev ? cur.depMins - prev.depMins : 15;
        const rExtra = tripRand(`ss|${dateStamp}|${route.route}|${cur.depMins}`);
        if (gapAhead >= 12 || rExtra < 0.35) {
          cur.cond = {
            kind: cur.cond.kind === "jam" ? "jamHeavy" : "superSlow",
            speedMult: 1.68,
            speedMult2: cur.cond.kind === "jam" ? cur.cond.speedMult2 : 1.68,
            switchAt: cur.cond.switchAt
          };
        }
      }
    }
    for (let i = 1; i < allTrips.length; i++) {
      const prev = allTrips[i - 1];
      const cur = allTrips[i];
      const gap = cur.depMins - prev.depMins;
      if (
        (prev.cond.kind === "turtle" || prev.cond.kind === "superSlow" || prev.cond.kind === "jam" || prev.cond.kind === "jamHeavy") &&
        gap <= 20 &&
        (cur.cond.kind === "normal" || cur.cond.kind === "fast")
      ) {
        cur.cond = { kind: "superFast", speedMult: 0.65, speedMult2: 0.65, switchAt: 999 };
      }
    }

    for (const trip of allTrips) {
      if (trip.hasDeparted && trip.cond.kind !== "ghost") {
        const elapsed = nowMins - trip.depMins;
        const progressBase = getProgressBase(elapsed, trip.cond);
        const tripCum = trip.partnerCumBase || cumBase;
        const tripLen = tripCum.length;
        if (trip.cond.kind === "breakdown") {
          const breakElapsed = tripCum[trip.cond.breakIdx] || 0;
          if (elapsed <= breakElapsed + 20) {
            let curIdx = -1;
            for (let i = 0; i <= trip.cond.breakIdx && i < tripLen; i++) {
              if (progressBase >= tripCum[i]) curIdx = i;
              else break;
            }
            const mappedIdx = trip.partnerToMainIdx ? trip.partnerToMainIdx.get(curIdx) : curIdx;
            if (mappedIdx !== undefined && mappedIdx >= 0) {
              busAtStop[mappedIdx] = (busAtStop[mappedIdx] || 0) + 1;
            }
          }
          continue;
        }
        let curIdx = -1;
        for (let i = 0; i < tripLen; i++) {
          if (progressBase >= tripCum[i]) curIdx = i;
          else break;
        }
        const totalBase = tripCum[tripLen - 1] || 0;
        if (curIdx >= 0 && curIdx < tripLen && progressBase <= totalBase + 1.5) {
          const mappedIdx = trip.partnerToMainIdx ? trip.partnerToMainIdx.get(curIdx) : curIdx;
          if (mappedIdx !== undefined && mappedIdx >= 0) {
            busAtStop[mappedIdx] = (busAtStop[mappedIdx] || 0) + 1;
          }
        }
      }
    }

    const maxDepMins = allTrips.reduce((mx, t) => Math.max(mx, t.depMins), -Infinity);

    function getStopETAs(stopIdx) {
      const stopObj = dirObj.stops[stopIdx];
      const isCphStop = stopObj && stopObj.name_zh === "青山醫院";
      const results = [];
      let maxArrMins = -Infinity;
      for (const trip of allTrips) {
        if (isCphStop && trip.variant === "reg") continue;
        let stopCum = cumBase[stopIdx];
        if (trip.stopCumMap) {
          if (!trip.stopCumMap.has(stopIdx)) continue;
          stopCum = trip.stopCumMap.get(stopIdx);
        }
        const scheduledArrMins = trip.depMins + stopCum;
        let arrMins;
        if (!trip.hasDeparted) {
          arrMins = scheduledArrMins;
        } else {
          const elapsed = nowMins - trip.depMins;
          const progressBase = getProgressBase(elapsed, trip.cond);
          const remainingBase = stopCum - progressBase;
          arrMins = nowMins + remainingBase;
        }
        if (arrMins > maxArrMins) maxArrMins = arrMins;

        const delayMins = arrMins - scheduledArrMins;
        let diff = Math.round(arrMins - nowMins);
        let status = "live";

        const tripCum = trip.partnerCumBase || cumBase;
        if (trip.cond.kind === "breakdown" && stopCum >= (tripCum[trip.cond.breakIdx] || 0)) {
          const breakTime = trip.depMins + (tripCum[trip.cond.breakIdx] || 0);
          if (nowMins > breakTime + 20) continue;
          if (!trip.hasDeparted) {
            if (diff < 0 || diff > 60) continue;
            status = "scheduled";
          } else if (trip.op === "PIB") {
            if (stopCum === (tripCum[trip.cond.breakIdx] || 0)) {
              diff = Math.max(0, diff);
              status = "live";
            } else {
              if (diff < 0 || diff > 60) continue;
              status = "live";
            }
          } else {
            if (arrMins - nowMins > 60) continue;
            diff = Math.max(0, diff);
            status = "interrupted";
          }
        } else {
          if (diff < 0 || diff > 180) continue;
          if (diff > 60 && (!trip.hasDeparted || trip.cond.kind === "ghost")) continue;

          if (!trip.hasDeparted) {
            status = "scheduled";
          } else if (trip.cond.kind === "ghost") {
            status = "scheduled";
          } else if (trip.op === "NCT" && delayMins >= 5) {
            status = "slow";
          }
        }

        results.push({
          diff,
          arrMins,
          arrTime: minsToHHMM(Math.round(arrMins)),
          op: trip.op,
          variant: trip.variant,
          isLastBus: trip.depMins === maxDepMins,
          status
        });
      }
      results.sort((a, b) => a.diff - b.diff);
      const sinceLast = nowMins - maxArrMins;
      const lastBusPassed = maxArrMins > -Infinity && sinceLast > 0 && sinceLast <= 60;
      return { etas: results.slice(0, 3), lastBusPassed };
    }

    return {
      dayKey,
      busAtStop,
      cumBase,
      nowMins,
      getStopETAs,
      hasServiceNow: Object.keys(busAtStop).length > 0 || allTrips.some((t) => {
        const totalDur = cumBase[totalStops - 1] || 0;
        return nowMins >= t.depMins - 15 && nowMins <= t.depMins + totalDur + 5;
      })
    };
  }

  function isRouteInService(r) {
    return ["y", "z"].some((dk) => r[dk] && computeRouteState(r, dk, r[dk]).hasServiceNow);
  }

  function renderOpTags(ops) {
    return normalizeOps(ops)
      .map((op) => `<span class="op-tag ${op === "NCT" ? "nct" : "pib"}">${op}</span>`)
      .join("");
  }

  // =========================================================================
  // Binary Filter UI (Off / In-Service Only)
  // =========================================================================
  function applyFilterBtns() {
    const btns = [$("homeFilterBtn"), $("favFilterBtn"), $("searchFilterBtn")];
    btns.forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle("active", onlyInService);
      btn.setAttribute("aria-pressed", String(onlyInService));
    });
  }

  function animateListFLIP(listEl, renderFn) {
    if (!listEl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      renderFn();
      return;
    }

    const getKey = (el) => {
      if (el.dataset.route) return `r:${el.dataset.route}|${el.dataset.dir || ""}`;
      if (el.classList.contains("fav-group-label")) return `g:${el.textContent}`;
      return null;
    };

    const oldTops = new Map();
    listEl.querySelectorAll(".route-card, .fav-group-label").forEach((el) => {
      const k = getKey(el);
      if (k) oldTops.set(k, el.getBoundingClientRect().top);
    });

    renderFn();

    if (oldTops.size === 0) return;

    const toMove = [];
    const toFade = [];
    listEl.querySelectorAll(".route-card, .fav-group-label").forEach((el) => {
      const k = getKey(el);
      if (!k) return;
      if (oldTops.has(k)) {
        const dy = oldTops.get(k) - el.getBoundingClientRect().top;
        if (Math.abs(dy) >= 1) {
          el.style.transition = "none";
          el.style.transform = `translate3d(0, ${dy}px, 0)`;
          toMove.push(el);
        }
      } else {
        el.style.transition = "none";
        el.style.opacity = "0";
        el.style.transform = "scale(0.97)";
        toFade.push(el);
      }
    });

    if (toMove.length === 0 && toFade.length === 0) return;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        toMove.forEach((el) => {
          el.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
          el.style.transform = "translate3d(0, 0, 0)";
        });
        toFade.forEach((el) => {
          el.style.transition = "opacity 0.22s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)";
          el.style.opacity = "1";
          el.style.transform = "scale(1)";
        });
      });
    });

    setTimeout(() => {
      [...toMove, ...toFade].forEach((el) => {
        el.style.transition = "";
        el.style.transform = "";
        el.style.opacity = "";
      });
    }, 300);
  }

  function toggleFilter() {
    onlyInService = !onlyInService;
    applyFilterBtns();
    const listMap = { home: $("nearbyList"), fav: $("favList"), search: $("searchList") };
    const listEl = listMap[activeTab];
    if (listEl) {
      listEl.classList.remove("animate-cards");
      animateListFLIP(listEl, () => renderActiveTab(false));
    } else {
      renderActiveTab(false);
    }
  }

  // =========================================================================
  // Tab Rendering: Home (Nearby), Favorites, Search, Nav, Notices
  // =========================================================================
  function specialSuffixHtml(r) {
    if (!r || hasOperator(r, "NCT") || !String(r.route).endsWith("*")) return "";
    return lang === "zh"
      ? (r.special_zh ? `（${r.special_zh}）` : "（特別班次）")
      : (r.special_en ? ` (${r.special_en})` : " (Special)");
  }

  function buildStandardRouteCard(r) {
    const badgeCls = getRouteBadgeClass(r);
    const arrow = r.circular ? "↺" : (!r.z ? "→" : "↔");
    const title = (lang === "zh"
      ? `${r.termini.y.short_zh} ${arrow} ${r.termini.z.short_zh}`
      : `${r.termini.y.short_en} ${arrow} ${r.termini.z.short_en}`) + specialSuffixHtml(r);
    const isNctRoute = hasOperator(r, "NCT");
    const viaText = !isNctRoute
      ? (lang === "zh" ? "資料由 sheung-mun-city.fandom.com 提供" : "Data provided by sheung-mun-city.fandom.com")
      : (lang === "zh"
        ? (r.subtitle_zh || (r.via_zh ? `經：${r.via_zh}` : ""))
        : (r.subtitle_en || (r.via_en ? `Via: ${r.via_en}` : "")));
    const fareTag = r.full_fare || r.y?.stops?.[0]?.fare || "";
    const fullFareLabel = fareTag ? (lang === "zh" ? `全程：${fareTag}` : `Full Fare: ${fareTag}`) : "";
    return `
      <div class="route-card" data-route="${routeId(r)}">
        <div class="route-badge ${badgeCls}">${r.route}</div>
        <div class="route-card-body">
          <div class="route-termini scroll-x"><span class="scroll-inner"><span class="scroll-copy">${title}</span></span></div>
          ${viaText ? `<div class="route-via scroll-x"><span class="scroll-inner"><span class="scroll-copy">${viaText}</span></span></div>` : ""}
          <div class="route-card-meta">
            ${renderOpTags(r.operators)}
            ${fullFareLabel ? `<span class="fare-tag">${fullFareLabel}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function findBestStopInRoute(r, matchedNames, requireService = false) {
    if (!matchedNames || matchedNames.size === 0) return null;
    let best = null;
    ["y", "z"].forEach((dk) => {
      const dirObj = r[dk];
      if (!dirObj || !Array.isArray(dirObj.stops)) return;
      let bestStop = null;
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < dirObj.stops.length; i++) {
        const s = dirObj.stops[i];
        const sc = matchedNames.get(s.name_zh) || 0;
        if (sc > bestScore) {
          bestScore = sc;
          bestStop = s;
          bestIdx = i;
        }
      }
      if (bestScore <= 0 || !bestStop) return;
      const state = computeRouteState(r, dk, dirObj);
      if (requireService && !state.hasServiceNow) return;
      const etaRes = state.getStopETAs(bestIdx);
      const firstEta = etaRes.etas[0] || null;
      const candidate = {
        route: r,
        dirKey: dk,
        dirObj,
        stop: bestStop,
        score: bestScore,
        firstEta,
        lastBusPassed: etaRes.lastBusPassed
      };
      if (!best) {
        best = candidate;
      } else {
        const tierC = candidate.score >= 90 ? 2 : (candidate.score >= 80 ? 1 : 0);
        const tierB = best.score >= 90 ? 2 : (best.score >= 80 ? 1 : 0);
        const etaC = candidate.firstEta ? candidate.firstEta.diff : 9999;
        const etaB = best.firstEta ? best.firstEta.diff : 9999;
        if (tierC > tierB || (tierC === tierB && etaC < etaB)) {
          best = candidate;
        }
      }
    });
    return best;
  }

  function buildNearbyEntryCard(e) {
    const r = e.route;
    const badgeCls = getRouteBadgeClass(r);
    const destObj = e.dirObj.dest || (e.dirKey === "y" ? r.termini?.z : r.termini?.y) || {};
    const destShort = (lang === "zh" ? destObj.short_zh : destObj.short_en) || "";
    const destTitle = ((lang === "zh" ? "往 " : "To ") + destShort) + specialSuffixHtml(r);
    const stopName = lang === "zh" ? e.stop.name_zh : (e.stop.name_en || e.stop.name_zh);
    const fareText = e.stop.fare || r.full_fare || "";
    const stopFareLabel = fareText ? (lang === "zh" ? `此站收費：${fareText}` : `Fare: ${fareText}`) : "";

    let etaMainHtml = "";
    let etaSubHtml = "";
    if (e.firstEta) {
      if (e.firstEta.status === "interrupted") {
        etaMainHtml = `<div class="nearby-eta-main interrupted">${lang === "zh" ? "服務中斷" : "Interrupted"}</div>`;
      } else if (e.firstEta.diff <= 1) {
        etaMainHtml = `<div class="nearby-eta-main arriving">${lang === "zh" ? "即將到達" : "Arriving"}</div>`;
        etaSubHtml = `<div class="nearby-eta-sub">${e.firstEta.arrTime}</div>`;
      } else {
        etaMainHtml = `<div class="nearby-eta-main">${e.firstEta.diff} ${lang === "zh" ? "分鐘" : "min"}</div>`;
        etaSubHtml = `<div class="nearby-eta-sub">${e.firstEta.status === "scheduled" ? (lang === "zh" ? "預定班次" : "Scheduled") : e.firstEta.arrTime}</div>`;
      }
    } else {
      const noEtaTitle = e.lastBusPassed
        ? (lang === "zh" ? "尾班車已過本站" : "Last bus has departed")
        : (lang === "zh" ? "暫時沒有預定班次" : "No scheduled departures");
      etaMainHtml = `<span class="nearby-no-eta" title="${noEtaTitle}" aria-label="${noEtaTitle}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><line x1="12" y1="7.5" x2="12" y2="13"/><circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none"/></svg></span>`;
    }

    return `
      <div class="route-card" data-route="${routeId(r)}" data-dir="${e.dirKey}" data-seq="${e.stop.seq}">
        <div class="route-badge ${badgeCls}">${r.route}</div>
        <div class="route-card-body">
          <div class="route-termini scroll-x"><span class="scroll-inner"><span class="scroll-copy">${destTitle}</span></span></div>
          <div class="nearby-stop-row">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            <div class="scroll-x" style="flex:1;min-width:0;"><span class="scroll-inner"><span class="scroll-copy">${stopName}</span></span></div>
          </div>
          <div class="route-card-meta">
            ${renderOpTags(r.operators)}
          </div>
        </div>
        <div class="nearby-eta-col">
          <div class="nearby-eta-top">
            ${etaMainHtml}
            ${etaSubHtml}
          </div>
          ${stopFareLabel ? `<div class="nearby-eta-fare">${stopFareLabel}</div>` : ""}
        </div>
      </div>
    `;
  }

  function collectNearbyEntries(queryStr, applyServiceFilter = false) {
    const { matchedNames, anchorNode } = findNearbyMatches(queryStr);
    const entries = [];
    if (matchedNames.size === 0) return { matchedNames, anchorNode, entries };

    routes.forEach((r, routeOrder) => {
      ["y", "z"].forEach((dk) => {
        const dirObj = r[dk];
        if (!dirObj || !Array.isArray(dirObj.stops)) return;
        let bestStop = null;
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < dirObj.stops.length; i++) {
          const s = dirObj.stops[i];
          const sc = matchedNames.get(s.name_zh) || 0;
          if (sc > bestScore) {
            bestScore = sc;
            bestStop = s;
            bestIdx = i;
          }
        }
        if (bestScore <= 0 || !bestStop) return;

        const state = computeRouteState(r, dk, dirObj);
        if (applyServiceFilter && !state.hasServiceNow) return;

        const etaRes = state.getStopETAs(bestIdx);
        const firstEta = etaRes.etas[0] || null;
        entries.push({
          route: r,
          routeOrder,
          dirKey: dk,
          dirObj,
          stop: bestStop,
          score: bestScore,
          firstEta,
          lastBusPassed: etaRes.lastBusPassed
        });
      });
    });

    // Sort by: NCT always first -> proximity score tier -> soonest ETA -> standard route order
    entries.sort((a, b) => {
      const nctA = hasOperator(a.route, "NCT") ? 0 : 1;
      const nctB = hasOperator(b.route, "NCT") ? 0 : 1;
      if (nctA !== nctB) return nctA - nctB;
      const tierA = a.score >= 90 ? 2 : (a.score >= 80 ? 1 : 0);
      const tierB = b.score >= 90 ? 2 : (b.score >= 80 ? 1 : 0);
      if (tierA !== tierB) return tierB - tierA;
      const etaA = a.firstEta ? a.firstEta.diff : 9999;
      const etaB = b.firstEta ? b.firstEta.diff : 9999;
      if (etaA !== etaB) return etaA - etaB;
      return a.routeOrder - b.routeOrder;
    });

    return { matchedNames, anchorNode, entries };
  }

  function renderNearbyList() {
    const list = $("nearbyList");
    const { matchedNames, anchorNode, entries } = collectNearbyEntries(mockLocation, onlyInService);
    const locDisplay = anchorNode
      ? (lang === "zh" ? anchorNode.name_zh : anchorNode.name_en)
      : mockLocation;
    $("nearbyLocLabel").textContent = locDisplay || "";
    $("favLocLabel").textContent = locDisplay || "";

    if (matchedNames.size === 0) {
      list.innerHTML = `<div class="empty-state">${
        lang === "zh"
          ? `找不到「${mockLocation}」附近的路線，請於右上角選項調整模擬位置。`
          : `No nearby routes found for "${mockLocation}". Adjust mock location in top-right options.`
      }</div>`;
      return;
    }

    if (entries.length === 0) {
      list.innerHTML = `<div class="empty-state">${
        lang === "zh" ? "目前鄰近沒有符合條件的服務路線。" : "No matching nearby routes in service right now."
      }</div>`;
      return;
    }

    list.innerHTML = entries.map(buildNearbyEntryCard).join("");

    list.querySelectorAll(".route-card").forEach((el) => {
      el.addEventListener("click", () => {
        const dir = el.dataset.dir || "y";
        const seq = parseInt(el.dataset.seq, 10) || 1;
        openRoute(el.dataset.route, el, dir, seq);
      });
    });
    setupOverflowScroll();
  }

  function renderFavList() {
    const list = $("favList");
    const filtered = routes.filter((r) => {
      if (!favRoutes.has(routeId(r))) return false;
      if (onlyInService && !isRouteInService(r)) return false;
      return true;
    });

    if (filtered.length === 0) {
      const msg = favRoutes.size === 0
        ? (lang === "zh" ? "尚未收藏任何路線，請進入路線後點選心形圖示加入。" : "No favorite routes yet. Open a route and tap the heart icon to add.")
        : (lang === "zh" ? "收藏的路線目前暫無服務。" : "None of your favorite routes are currently in service.");
      list.innerHTML = `<div class="empty-state">${msg}</div>`;
      return;
    }

    const { matchedNames, anchorNode } = findNearbyMatches(mockLocation);
    const locDisplay = anchorNode
      ? (lang === "zh" ? anchorNode.name_zh : anchorNode.name_en)
      : mockLocation;
    $("favLocLabel").textContent = locDisplay || "";

    const gNctNear = [];
    const gOtherNear = [];
    const gNctFar = [];
    const gOtherFar = [];

    filtered.forEach((r) => {
      const isNct = hasOperator(r, "NCT");
      const near = findBestStopInRoute(r, matchedNames, onlyInService);
      if (near) {
        if (isNct) gNctNear.push(near);
        else gOtherNear.push(near);
      } else {
        if (isNct) gNctFar.push(r);
        else gOtherFar.push(r);
      }
    });

    const sortNear = (arr) => arr.sort((a, b) => {
      const etaA = a.firstEta ? a.firstEta.diff : 9999;
      const etaB = b.firstEta ? b.firstEta.diff : 9999;
      return etaA - etaB;
    });
    sortNear(gNctNear);
    sortNear(gOtherNear);

    const nearHtml = [...gNctNear, ...gOtherNear].map(buildNearbyEntryCard).join("");
    const farHtml = [...gNctFar, ...gOtherFar].map(buildStandardRouteCard).join("");

    const sections = [
      { label: lang === "zh" ? "附近路線" : "Nearby Routes", html: nearHtml },
      { label: lang === "zh" ? "其他路線" : "Other Routes", html: farHtml }
    ].filter((sec) => sec.html);

    list.innerHTML = sections
      .map((sec) => `<div class="fav-group-label">${sec.label}</div>${sec.html}`)
      .join("");

    list.querySelectorAll(".route-card").forEach((el) => {
      el.addEventListener("click", () => {
        const dir = el.dataset.dir || "y";
        const seq = parseInt(el.dataset.seq, 10) || 1;
        openRoute(el.dataset.route, el, dir, seq);
      });
    });
    setupOverflowScroll();
  }

  function renderSearchList() {
    const q = $("searchInput").value.trim().toLowerCase();
    $("clearSearchBtn").classList.toggle("hidden", !q);
    const list = $("searchList");

    // Search strictly by route number only
    const filtered = routes.filter((r) => {
      if (onlyInService && !isRouteInService(r)) return false;
      if (!q) return true;
      return String(r.route).toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      list.innerHTML = `<div class="empty-state">${lang === "zh" ? "沒有符合條件的路線編號" : "No matching route numbers"}</div>`;
      return;
    }

    const { matchedNames } = findNearbyMatches(mockLocation);

    list.innerHTML = filtered.map(buildStandardRouteCard).join("");
    list.querySelectorAll(".route-card").forEach((el) => {
      el.addEventListener("click", () => {
        const r = routes.find((x) => routeId(x) === el.dataset.route);
        const near = r ? findBestStopInRoute(r, matchedNames, false) : null;
        if (near) openRoute(routeId(r), el, near.dirKey, near.stop.seq);
        else openRoute(el.dataset.route, el, "y", 1);
      });
    });
    setupOverflowScroll();
  }

  // =========================================================================
  // Tab 3: Point-to-Point Route Navigation Engine & UI
  // =========================================================================
  let navSort = "smart"; // "smart" | "fastest" | "cheapest"
  let navActiveField = null; // "origin" | "dest"
  let navLastPlans = [];

  function parseFareNum(fareStr) {
    if (!fareStr) return 0;
    const m = String(fareStr).match(/[\d.]+/);
    return m ? parseFloat(m[0]) : 0;
  }

  function scoreToWalkMins(score) {
    if (score >= 95) return 0;
    if (score >= 86) return 3;
    if (score >= 78) return 4;
    return 6;
  }

  function updateNavOriginPlaceholder() {
    const node = stopIndex.get(mockLocation);
    const locLabel = node ? (lang === "zh" ? node.name_zh : (node.name_en || node.name_zh)) : mockLocation;
    $("navOriginInput").placeholder = lang === "zh"
      ? `目前位置：${locLabel}`
      : `Current: ${locLabel}`;
  }

  function renderNavSuggestions(field) {
    navActiveField = field;
    const inputEl = field === "origin" ? $("navOriginInput") : $("navDestInput");
    const clearEl = field === "origin" ? $("navOriginClear") : $("navDestClear");
    const q = inputEl.value.trim().toLowerCase();
    clearEl.classList.toggle("hidden", !q);

    const box = $("navSuggestions");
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
        matches.push({ node });
        if (matches.length >= 7) break;
      }
    }

    if (matches.length === 0 || (matches.length === 1 && (matches[0].node.name_zh.toLowerCase() === q || matches[0].node.name_en.toLowerCase() === q))) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    box.innerHTML = matches.map(({ node }) => {
      const label = lang === "zh" ? node.name_zh : (node.name_en || node.name_zh);
      return `<button class="nav-sug-item" type="button" data-loc="${label}"><span>${label}</span></button>`;
    }).join("");
    box.classList.remove("hidden");

    box.querySelectorAll(".nav-sug-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        inputEl.value = btn.dataset.loc;
        clearEl.classList.remove("hidden");
        box.classList.add("hidden");
        box.innerHTML = "";
        renderNavView();
      });
    });
  }

  // Precompute route-direction stop index for RAPTOR
  const raptorRouteDirs = [];
  const raptorStopToRDs = new Map(); // stopName -> Array<{ rdIdx, stopIdx }>
  routes.forEach((r) => {
    ["y", "z"].forEach((dk) => {
      const dirObj = r[dk];
      if (!dirObj || !Array.isArray(dirObj.stops) || dirObj.stops.length < 2) return;
      const rdIdx = raptorRouteDirs.length;
      const base = r.route.replace(/\*$/, "");
      const isNct = hasOperator(r, "NCT");
      raptorRouteDirs.push({ route: r, dirKey: dk, dirObj, base, isNct });
      dirObj.stops.forEach((s, stopIdx) => {
        if (!s.name_zh) return;
        if (!raptorStopToRDs.has(s.name_zh)) raptorStopToRDs.set(s.name_zh, []);
        raptorStopToRDs.get(s.name_zh).push({ rdIdx, stopIdx });
      });
    });
  });

  function computeNavPlans(originQuery, destQuery) {
    if (originQuery.toLowerCase() === destQuery.toLowerCase()) {
      return { status: "too_close", plans: [] };
    }
    const oRes = findNearbyMatches(originQuery);
    const dRes = findNearbyMatches(destQuery);
    const oMatch = oRes.matchedNames;
    const dMatch = dRes.matchedNames;
    if (oMatch.size === 0 || dMatch.size === 0) return { status: "not_found", plans: [] };

    const oAnchor = oRes.anchorNode?.name_zh;
    const dAnchor = dRes.anchorNode?.name_zh;
    if (
      (oAnchor && dAnchor && oAnchor === dAnchor) ||
      (dAnchor && (oMatch.get(dAnchor) || 0) >= 80) ||
      (oAnchor && (dMatch.get(oAnchor) || 0) >= 80)
    ) {
      return { status: "too_close", plans: [] };
    }

    const stateCache = new Map();
    function getState(rd) {
      const key = `${routeId(rd.route)}|${rd.dirKey}`;
      if (!stateCache.has(key)) stateCache.set(key, computeRouteState(rd.route, rd.dirKey, rd.dirObj));
      return stateCache.get(key);
    }

    function runRaptor(liveOnly) {
      const bestPlansBySeq = new Map(); // seqKey -> plan
      const TRANSFER_WALK = 2;
      const MAX_ROUNDS = 3; // Round 1 = 0 transfer, Round 2 = 1 transfer, Round 3 = 2 transfers

      // Per-stop labels for current & next round: stopName -> { bestAny: label|null, bestNct: label|null }
      let prevLabels = new Map();

      function recordPlan(legs, walkO, walkD, totalMins, transferWalkTotal) {
        const hasService = legs.every((l) => l.hasService);
        if (liveOnly && !hasService) return;
        const seqKey = legs.map((l) => `${routeId(l.route)}:${l.dirKey}`).join(">");
        const fare = Math.round(legs.reduce((s, l) => s + l.fare, 0) * 10) / 10;
        const nctCount = legs.filter((l) => hasOperator(l.route, "NCT")).length;
        const nctTier = nctCount === legs.length ? 0 : (nctCount > 0 ? 1 : 2);
        const estArrMins = hasService ? Math.round(legs[0].state.nowMins + totalMins) : null;
        const plan = {
          transfers: legs.length - 1,
          hasService,
          totalMins,
          walkMins: walkO + transferWalkTotal + walkD,
          transferWalk: TRANSFER_WALK,
          fare,
          nctTier,
          estArrTime: estArrMins !== null ? minsToHHMM(estArrMins) : "",
          legs
        };
        const prev = bestPlansBySeq.get(seqKey);
        if (!prev || totalMins < prev.totalMins) {
          bestPlansBySeq.set(seqKey, plan);
        }
      }

      function tryUpdateLabel(map, stopName, cand) {
        let bucket = map.get(stopName);
        if (!bucket) {
          bucket = { bestAny: null, bestNct: null };
          map.set(stopName, bucket);
        }
        let updated = false;
        if (!bucket.bestAny || cand.arrDiff < bucket.bestAny.arrDiff) {
          bucket.bestAny = cand;
          updated = true;
        }
        if (cand.allNct && (!bucket.bestNct || cand.arrDiff < bucket.bestNct.arrDiff)) {
          bucket.bestNct = cand;
          updated = true;
        }
        return updated;
      }

      // ---- Round 1: Direct from Origin Stops ----
      const r1Labels = new Map();
      const originRDs = new Map(); // rdIdx -> earliest oIdx
      for (const [stopName] of oMatch.entries()) {
        const list = raptorStopToRDs.get(stopName);
        if (!list) continue;
        for (const { rdIdx, stopIdx } of list) {
          const prev = originRDs.get(rdIdx);
          if (prev === undefined || stopIdx < prev) originRDs.set(rdIdx, stopIdx);
        }
      }

      for (const [rdIdx, startIdx] of originRDs.entries()) {
        const rd = raptorRouteDirs[rdIdx];
        const stops = rd.dirObj.stops;
        const state = getState(rd);

        let activeBoard = null; // { boardIdx, walkO, waitMins, firstEta, hasService, fare, arrBase }
        for (let i = startIdx; i < stops.length; i++) {
          const sName = stops[i].name_zh;
          if (!sName) continue;

          if (oMatch.has(sName) && i < stops.length - 1) {
            const walkO = scoreToWalkMins(oMatch.get(sName));
            const etaRes = state.getStopETAs(i);
            const firstEta = etaRes.etas[0] || null;
            const hasService = !!(firstEta && firstEta.status !== "interrupted");
            if (!liveOnly || hasService) {
              const waitMins = hasService ? firstEta.diff : 0;
              const boardCost = walkO + waitMins;
              if (!activeBoard || boardCost < activeBoard.boardCost + Math.round(state.cumBase[i] - state.cumBase[activeBoard.boardIdx])) {
                activeBoard = {
                  boardIdx: i,
                  walkO,
                  waitMins,
                  firstEta,
                  hasService,
                  fare: parseFareNum(stops[i].fare || rd.route.full_fare),
                  boardCost
                };
              }
            }
          }

          if (activeBoard && i > activeBoard.boardIdx) {
            const ride = Math.max(1, Math.round(state.cumBase[i] - state.cumBase[activeBoard.boardIdx]));
            const arrAtStop = activeBoard.boardCost + ride;
            const legObj = {
              route: rd.route,
              dirKey: rd.dirKey,
              dirObj: rd.dirObj,
              state,
              boardIdx: activeBoard.boardIdx,
              alightIdx: i,
              boardStop: stops[activeBoard.boardIdx],
              alightStop: stops[i],
              rideMins: ride,
              waitMins: activeBoard.waitMins,
              firstEta: activeBoard.firstEta,
              hasService: activeBoard.hasService,
              fare: activeBoard.fare
            };

            if (dMatch.has(sName)) {
              const walkD = scoreToWalkMins(dMatch.get(sName));
              recordPlan([legObj], activeBoard.walkO, walkD, arrAtStop + walkD, 0);
            } else if (ride <= 45) {
              tryUpdateLabel(r1Labels, sName, {
                arrDiff: arrAtStop,
                walkO: activeBoard.walkO,
                allNct: rd.isNct,
                usedBases: [rd.base],
                legs: [legObj]
              });
            }
          }
        }
      }
      prevLabels = r1Labels;

      // ---- Rounds 2 & 3: 1-Transfer & 2-Transfer ----
      for (let round = 2; round <= MAX_ROUNDS; round++) {
        const nextLabels = new Map();
        const markedRDs = new Map(); // rdIdx -> earliest stopIdx

        for (const [stopName] of prevLabels.entries()) {
          const list = raptorStopToRDs.get(stopName);
          if (!list) continue;
          for (const { rdIdx, stopIdx } of list) {
            const prev = markedRDs.get(rdIdx);
            if (prev === undefined || stopIdx < prev) markedRDs.set(rdIdx, stopIdx);
          }
        }

        for (const [rdIdx, startIdx] of markedRDs.entries()) {
          const rd = raptorRouteDirs[rdIdx];
          const stops = rd.dirObj.stops;
          const state = getState(rd);

          let activeAny = null;
          let activeNct = null;
          for (let i = startIdx; i < stops.length; i++) {
            const sName = stops[i].name_zh;
            if (!sName) continue;

            // Can we board from prevLabels at sName?
            const bucket = prevLabels.get(sName);
            if (bucket && i < stops.length - 1) {
              const etaRes = state.getStopETAs(i);
              const firstEta = etaRes.etas[0] || null;
              const hasService = !!(firstEta && firstEta.status !== "interrupted");
              if (!liveOnly || hasService) {
                const cands = [bucket.bestAny, bucket.bestNct].filter(Boolean);
                for (const pLabel of cands) {
                  if (pLabel.usedBases.includes(rd.base)) continue;
                  const arrTransfer = pLabel.arrDiff + TRANSFER_WALK;
                  let waitMins = 0;
                  if (hasService) {
                    const catchable = etaRes.etas.find((e) => e.status !== "interrupted" && e.diff >= arrTransfer);
                    waitMins = catchable ? (catchable.diff - arrTransfer) : Math.max(3, Math.min(12, firstEta.diff));
                  }
                  const boardCost = arrTransfer + waitMins;
                  const candBoard = {
                    boardIdx: i,
                    parentLabel: pLabel,
                    waitMins,
                    firstEta,
                    hasService,
                    fare: parseFareNum(stops[i].fare || rd.route.full_fare),
                    boardCost
                  };
                  if (!activeAny || boardCost < activeAny.boardCost + Math.round(state.cumBase[i] - state.cumBase[activeAny.boardIdx])) {
                    activeAny = candBoard;
                  }
                  if (pLabel.allNct && rd.isNct) {
                    if (!activeNct || boardCost < activeNct.boardCost + Math.round(state.cumBase[i] - state.cumBase[activeNct.boardIdx])) {
                      activeNct = candBoard;
                    }
                  }
                }
              }
            }

            const activeList = activeNct && activeNct !== activeAny ? [activeAny, activeNct] : (activeAny ? [activeAny] : []);
            for (const ab of activeList) {
              if (!ab || i <= ab.boardIdx) continue;
              const ride = Math.max(1, Math.round(state.cumBase[i] - state.cumBase[ab.boardIdx]));
              const arrAtStop = ab.boardCost + ride;
              const legObj = {
                route: rd.route,
                dirKey: rd.dirKey,
                dirObj: rd.dirObj,
                state,
                boardIdx: ab.boardIdx,
                alightIdx: i,
                boardStop: stops[ab.boardIdx],
                alightStop: stops[i],
                rideMins: ride,
                waitMins: ab.waitMins,
                firstEta: ab.firstEta,
                hasService: ab.hasService,
                fare: ab.fare
              };
              const newLegs = [...ab.parentLabel.legs, legObj];

              if (dMatch.has(sName)) {
                const walkD = scoreToWalkMins(dMatch.get(sName));
                recordPlan(newLegs, ab.parentLabel.walkO, walkD, arrAtStop + walkD, (newLegs.length - 1) * TRANSFER_WALK);
              } else if (round < MAX_ROUNDS && ride <= 45) {
                tryUpdateLabel(nextLabels, sName, {
                  arrDiff: arrAtStop,
                  walkO: ab.parentLabel.walkO,
                  allNct: ab.parentLabel.allNct && rd.isNct,
                  usedBases: [...ab.parentLabel.usedBases, rd.base],
                  legs: newLegs
                });
              }
            }
          }
        }
        prevLabels = nextLabels;
        if (prevLabels.size === 0) break;
      }

      return [...bestPlansBySeq.values()];
    }

    const livePlans = runRaptor(true);
    const liveKeys = new Set(livePlans.map((p) => p.legs.map((l) => `${routeId(l.route)}:${l.dirKey}`).join(">")));
    const allRaw = runRaptor(false).filter((p) => !p.hasService && !liveKeys.has(p.legs.map((l) => `${routeId(l.route)}:${l.dirKey}`).join(">")));

    // Filter out slow 2-transfer detours when faster 0/1-transfer live plans exist
    const minLive01 = livePlans.filter((p) => p.transfers <= 1).reduce((mn, p) => Math.min(mn, p.totalMins), Infinity);
    const filteredLive = livePlans.filter((p) => {
      if (p.transfers < 2 || minLive01 === Infinity || p.nctTier === 0) return true;
      return p.totalMins <= minLive01 + 22;
    });

    const combined = [...filteredLive, ...allRaw];
    combined.sort((a, b) => {
      if (a.hasService !== b.hasService) return a.hasService ? -1 : 1;
      if (navSort === "fastest") {
        if (a.totalMins !== b.totalMins) return a.totalMins - b.totalMins;
        if (a.transfers !== b.transfers) return a.transfers - b.transfers;
        return a.fare - b.fare;
      }
      if (navSort === "cheapest") {
        if (a.fare !== b.fare) return a.fare - b.fare;
        if (a.totalMins !== b.totalMins) return a.totalMins - b.totalMins;
        return a.transfers - b.transfers;
      }
      // Greedy Smart: All-NCT -> Contains-NCT -> No-NCT (applies to both active & collapsed)
      if (a.nctTier !== b.nctTier) return a.nctTier - b.nctTier;
      const sa = a.totalMins + a.transfers * 7 + a.fare * 0.4;
      const sb = b.totalMins + b.transfers * 7 + b.fare * 0.4;
      return sa - sb;
    });

    // Keep up to 15 live plans + up to 12 off-service plans
    const outLive = combined.filter((p) => p.hasService).slice(0, 15);
    const outOff = combined.filter((p) => !p.hasService).slice(0, 12);
    return { status: "ok", plans: [...outLive, ...outOff] };
  }

  function renderNavView() {
    updateNavOriginPlaceholder();
    const rawOrigin = $("navOriginInput").value.trim();
    const originVal = rawOrigin || mockLocation;
    const destVal = $("navDestInput").value.trim();
    $("navOriginClear").classList.toggle("hidden", !rawOrigin);
    $("navDestClear").classList.toggle("hidden", !destVal);

    const sortBar = $("navSortBar");
    const resEl = $("navResults");

    if (!destVal) {
      sortBar.classList.add("hidden");
      navLastPlans = [];
      resEl.innerHTML = `<div class="empty-state">${
        lang === "zh"
          ? "請輸入目的地車站（起點留空會自動使用目前位置）。"
          : "Enter destination stop (blank origin uses current location)."
      }</div>`;
      return;
    }

    const { status, plans } = computeNavPlans(originVal, destVal);
    navLastPlans = plans;

    if (status === "too_close") {
      sortBar.classList.add("hidden");
      resEl.innerHTML = `<div class="empty-state">${
        lang === "zh"
          ? "起點同目的地相同或非常鄰近，步行即可到達。"
          : "Origin and destination are the same or very close — within walking distance."
      }</div>`;
      return;
    }

    if (status === "not_found" || plans.length === 0) {
      sortBar.classList.add("hidden");
      resEl.innerHTML = `<div class="empty-state">${
        lang === "zh"
          ? "搵唔到相關路線，請嘗試輸入其他車站名稱或附近地標。"
          : "No matching routes found. Try another stop name or nearby landmark."
      }</div>`;
      return;
    }

    sortBar.classList.remove("hidden");
    function renderPlanCard(p, idx) {
      const isRec = idx === 0 && p.hasService;
      const badgesHtml = p.legs.map((leg) =>
        `<span class="route-badge ${getRouteBadgeClass(leg.route)}">${leg.route.route}</span>`
      ).join(`<span class="nav-route-arrow">→</span>`);

      const firstName = lang === "zh" ? p.legs[0].boardStop.name_zh : (p.legs[0].boardStop.name_en || p.legs[0].boardStop.name_zh);
      const lastLeg = p.legs[p.legs.length - 1];
      const lastName = lang === "zh" ? lastLeg.alightStop.name_zh : (lastLeg.alightStop.name_en || lastLeg.alightStop.name_zh);

      const labelNodes = [`<span class="nav-track-node start">${firstName}</span>`];
      for (let li = 0; li < p.legs.length - 1; li++) {
        const midStop = p.legs[li].alightStop;
        const midName = lang === "zh" ? midStop.name_zh : (midStop.name_en || midStop.name_zh);
        labelNodes.push(`<span class="nav-track-node mid">${midName}</span>`);
      }
      labelNodes.push(`<span class="nav-track-node end">${lastName}</span>`);

      const lineNodes = [`<span class="nav-track-dot"></span>`];
      p.legs.forEach((leg) => {
        lineNodes.push(`<span class="nav-track-seg ${getRouteBadgeClass(leg.route)}"></span>`);
        lineNodes.push(`<span class="nav-track-dot"></span>`);
      });

      const trackHtml = `
        <div class="nav-mini-track">
          <div class="nav-track-labels">${labelNodes.join("")}</div>
          <div class="nav-track-line-row">${lineNodes.join("")}</div>
        </div>`;

      const transferPill = p.transfers === 0
        ? `<span class="nav-pill direct">${lang === "zh" ? "直達" : "Direct"}</span>`
        : `<span class="nav-pill">${lang === "zh" ? `轉乘 ${p.transfers} 次` : `${p.transfers} Transfer${p.transfers > 1 ? "s" : ""}`}</span>`;
      const walkPill = p.walkMins > 0
        ? `<span class="nav-pill">${lang === "zh" ? `步行約 ${p.walkMins} 分鐘` : `Walk ~${p.walkMins}m`}</span>`
        : "";
      const offPill = !p.hasService
        ? `<span class="nav-pill off">${lang === "zh" ? "現時無車" : "No service"}</span>`
        : "";

      const minsText = p.hasService
        ? (lang === "zh" ? `~${p.totalMins} 分鐘` : `~${p.totalMins} min`)
        : (lang === "zh" ? `行車 ~${p.totalMins} 分鐘` : `Ride ~${p.totalMins} min`);

      return `
        <div class="nav-plan-card ${isRec ? "recommended" : ""} ${!p.hasService ? "no-service" : ""}" data-plan-idx="${idx}">
          ${isRec ? `<div class="nav-rec-badge">${lang === "zh" ? "建議路線" : "Recommended"}</div>` : ""}
          <div class="nav-plan-top">
            <div class="nav-plan-pills">${transferPill}${walkPill}${offPill}</div>
            <div class="nav-plan-eta">
              <div class="nav-plan-mins">${minsText}</div>
              <div class="nav-plan-fare">$${p.fare.toFixed(1)}</div>
            </div>
          </div>
          <div class="nav-plan-routes">${badgesHtml}</div>
          ${trackHtml}
        </div>`;
    }

    const activeHtml = [];
    const offHtml = [];
    plans.forEach((p, idx) => {
      if (p.hasService) activeHtml.push(renderPlanCard(p, idx));
      else offHtml.push(renderPlanCard(p, idx));
    });

    let outHtml = activeHtml.join("");
    if (activeHtml.length === 0 && offHtml.length > 0) {
      outHtml += `<div class="empty-state">${lang === "zh" ? "現時沒有服務中的路線。" : "No routes currently in service."}</div>`;
    }
    if (offHtml.length > 0) {
      outHtml += `
        <button id="navOffToggle" class="nav-off-toggle" type="button" aria-expanded="false">
          ${lang === "zh" ? `顯示現時無車路線 (${offHtml.length}) ▾` : `Show out-of-service routes (${offHtml.length}) ▾`}
        </button>
        <div id="navOffList" class="nav-off-list hidden">${offHtml.join("")}</div>`;
    }

    resEl.innerHTML = outHtml;

    const toggleBtn = $("navOffToggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const listEl = $("navOffList");
        const isHidden = listEl.classList.toggle("hidden");
        toggleBtn.setAttribute("aria-expanded", String(!isHidden));
        toggleBtn.textContent = isHidden
          ? (lang === "zh" ? `顯示現時無車路線 (${offHtml.length}) ▾` : `Show out-of-service routes (${offHtml.length}) ▾`)
          : (lang === "zh" ? `隱藏現時無車路線 (${offHtml.length}) ▴` : `Hide out-of-service routes (${offHtml.length}) ▴`);
      });
    }

    resEl.querySelectorAll(".nav-plan-card").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = parseInt(card.dataset.planIdx, 10);
        if (!Number.isNaN(idx) && navLastPlans[idx]) openNavDetailModal(navLastPlans[idx]);
      });
    });
  }

  function openNavDetailModal(plan) {
    if (!plan) return;
    const firstLeg = plan.legs[0];
    const lastLeg = plan.legs[plan.legs.length - 1];
    const oName = lang === "zh" ? firstLeg.boardStop.name_zh : (firstLeg.boardStop.name_en || firstLeg.boardStop.name_zh);
    const dName = lang === "zh" ? lastLeg.alightStop.name_zh : (lastLeg.alightStop.name_en || lastLeg.alightStop.name_zh);
    $("navDetailTitle").textContent = `${oName} → ${dName}`;

    const summaryHtml = `
      <div class="nav-detail-summary">
        <span>${plan.hasService
          ? (lang === "zh" ? `總預計 ~${plan.totalMins} 分鐘（${plan.estArrTime} 到達）` : `Total ~${plan.totalMins} min (Arr ${plan.estArrTime})`)
          : (lang === "zh" ? `純行車 ~${plan.totalMins} 分鐘` : `Ride ~${plan.totalMins} min`)}</span>
        <span>$${plan.fare.toFixed(1)}</span>
      </div>`;

    const bannerHtml = !plan.hasService
      ? `<div class="inline-note journey-banner">${lang === "zh" ? "現時部分或全部路段暫無班次，以下只顯示純行車時間。" : "Some or all legs have no scheduled service right now; showing ride time only."}</div>`
      : "";

    let cumMinsFromStart = 0;
    const legsHtml = plan.legs.map((leg, li) => {
      const r = leg.route;
      const destObj = leg.dirObj.dest || (leg.dirKey === "y" ? r.termini?.z : r.termini?.y) || {};
      const destShort = (lang === "zh" ? destObj.short_zh : destObj.short_en) || "";
      const stops = leg.dirObj.stops;
      const numStops = leg.alightIdx - leg.boardIdx;

      const bName = lang === "zh" ? leg.boardStop.name_zh : (leg.boardStop.name_en || leg.boardStop.name_zh);
      const aName = lang === "zh" ? leg.alightStop.name_zh : (leg.alightStop.name_en || leg.alightStop.name_zh);

      let boardSub = lang === "zh" ? "暫無班次" : "No service";
      if (leg.hasService && leg.firstEta) {
        if (li === 0) {
          boardSub = leg.firstEta.diff <= 1
            ? (lang === "zh" ? `即將到達 (${leg.firstEta.arrTime})` : `Arriving (${leg.firstEta.arrTime})`)
            : (lang === "zh" ? `預計 ${leg.firstEta.diff} 分鐘 (${leg.firstEta.arrTime})` : `Est. ${leg.firstEta.diff} min (${leg.firstEta.arrTime})`);
        } else {
          boardSub = lang === "zh" ? `轉乘候車約 ${leg.waitMins} 分鐘` : `Transfer wait ~${leg.waitMins} min`;
        }
      }

      if (li === 0) cumMinsFromStart += (leg.hasService ? leg.waitMins : 0);
      else cumMinsFromStart += (plan.transferWalk || 2) + (leg.hasService ? leg.waitMins : 0);
      const legStartCum = cumMinsFromStart;
      cumMinsFromStart += leg.rideMins;

      // Intermediate stops (rendered directly inside .stops-list so rail lines stay continuous)
      const interRows = [];
      for (let k = leg.boardIdx + 1; k < leg.alightIdx; k++) {
        const st = stops[k];
        const stName = lang === "zh" ? st.name_zh : (st.name_en || st.name_zh);
        const stepRide = Math.max(1, Math.round(leg.state.cumBase[k] - leg.state.cumBase[leg.boardIdx]));
        interRows.push(`
          <div class="stop-row nav-inter-stop hidden" data-leg-stop="${li}">
            <div class="stop-rail"><div class="rail-line-top"></div><div class="rail-dot"></div><div class="rail-line-bottom"></div></div>
            <div class="stop-card">
              <div class="stop-top">
                <div class="stop-name scroll-x"><span class="scroll-inner"><span class="scroll-copy">${st.seq}. ${stName}</span></span></div>
                <div class="journey-time-col"><div class="journey-sub">+${stepRide} ${lang === "zh" ? "分鐘" : "min"}</div></div>
              </div>
            </div>
          </div>`);
      }

      const toggleLabelClosed = lang === "zh"
        ? `乘搭 ${numStops} 個站（約 ${leg.rideMins} 分鐘）`
        : `Ride ${numStops} stops (~${leg.rideMins} min)`;
      const interHtml = interRows.length > 0
        ? `<div class="stop-row nav-toggle-row">
             <div class="stop-rail"><div class="rail-line-top"></div><div class="rail-line-bottom"></div></div>
             <div class="nav-toggle-cell">
               <button class="nav-stops-toggle" type="button" data-leg="${li}" data-label="${toggleLabelClosed}">▾ ${toggleLabelClosed}</button>
             </div>
           </div>
           ${interRows.join("")}`
        : "";

      const transferHtml = (li < plan.legs.length - 1)
        ? `<div class="nav-transfer-bar">⇄ ${lang === "zh" ? `於 ${aName} 轉乘（步行約 ${plan.transferWalk} 分鐘）` : `Transfer at ${aName} (Walk ~${plan.transferWalk} min)`}</div>`
        : "";

      const alightSub = plan.hasService
        ? minsToHHMM(Math.round(leg.state.nowMins + cumMinsFromStart))
        : "";

      return `
        <div class="nav-leg-card">
          <div class="nav-leg-head">
            <div class="nav-leg-head-left">
              <span class="route-badge ${getRouteBadgeClass(r)}">${r.route}</span>
              <span class="nav-leg-dest">${(lang === "zh" ? "往 " : "To ") + destShort}</span>
            </div>
            <button class="nav-leg-open-btn" type="button" data-open-route="${routeId(r)}" data-open-dir="${leg.dirKey}" data-open-seq="${leg.boardStop.seq}">${lang === "zh" ? "查看路線" : "View"}</button>
          </div>
          <div class="stops-list journey-timeline">
            <div class="stop-row journey-board">
              <div class="stop-rail"><div class="rail-line-top"></div><div class="rail-dot"></div><div class="rail-line-bottom"></div></div>
              <div class="stop-card">
                <div class="stop-top">
                  <div class="stop-name scroll-x"><span class="scroll-inner"><span class="scroll-copy">${leg.boardStop.seq}. ${bName}</span></span></div>
                  <div class="journey-time-col">
                    <div class="journey-board-tag">${lang === "zh" ? "上車站" : "Boarding"}</div>
                    <div class="journey-sub">${boardSub}</div>
                  </div>
                </div>
              </div>
            </div>
            ${interHtml}
            <div class="stop-row">
              <div class="stop-rail"><div class="rail-line-top"></div><div class="rail-dot"></div><div class="rail-line-bottom"></div></div>
              <div class="stop-card">
                <div class="stop-top">
                  <div class="stop-name scroll-x"><span class="scroll-inner"><span class="scroll-copy">${leg.alightStop.seq}. ${aName}</span></span></div>
                  <div class="journey-time-col">
                    <div class="journey-total">${legStartCum + leg.rideMins} ${lang === "zh" ? "分鐘" : "min"}</div>
                    ${alightSub ? `<div class="journey-sub">${alightSub}</div>` : ""}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${transferHtml}`;
    }).join("");

    const body = $("navDetailBody");
    body.innerHTML = summaryHtml + bannerHtml + legsHtml;

    body.querySelectorAll(".nav-stops-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rows = body.querySelectorAll(`[data-leg-stop="${btn.dataset.leg}"]`);
        if (rows.length === 0) return;
        const willShow = rows[0].classList.contains("hidden");
        rows.forEach((r) => r.classList.toggle("hidden", !willShow));
        btn.textContent = `${willShow ? "▴" : "▾"} ${btn.dataset.label}`;
        setupOverflowScroll();
      });
    });

    body.querySelectorAll(".nav-leg-open-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal($("navDetailModal"));
        openRoute(btn.dataset.openRoute, null, btn.dataset.openDir, parseInt(btn.dataset.openSeq, 10) || 1);
      });
    });

    $("navDetailModal").classList.remove("hidden");
    setupOverflowScroll();
  }

  function renderActiveTab(animate = false) {
    const listMap = { home: $("nearbyList"), fav: $("favList"), search: $("searchList") };
    Object.values(listMap).forEach((el) => {
      if (!el) return;
      el.classList.remove("animate-cards");
      if (animate) {
        void el.offsetWidth;
        el.classList.add("animate-cards");
      }
    });
    if (activeTab === "home") renderNearbyList();
    else if (activeTab === "fav") renderFavList();
    else if (activeTab === "nav") renderNavView();
    else if (activeTab === "search") renderSearchList();
  }

  function showSearchDock() {
    const dock = $("bottomSearchDock");
    dock.classList.remove("closing", "hidden");
  }

  function hideSearchDock() {
    const dock = $("bottomSearchDock");
    if (dock.classList.contains("hidden") || dock.classList.contains("closing")) return;
    dock.classList.add("closing");
    setTimeout(() => {
      dock.classList.add("hidden");
      dock.classList.remove("closing");
    }, 180);
  }

  function switchTab(tab, focusSearch = false) {
    const hdr = document.querySelector(".top-header");
    if (hdr) hdr.classList.remove("is-hidden");
    if (currentRoute) {
      currentRoute = null;
      $("detailView").classList.add("hidden");
      $("detailView").style.transition = "";
      $("detailView").style.transform = "";
      $("backBtn").classList.add("hidden");
    }
    if (tabScrollY[activeTab] !== undefined) {
      tabScrollY[activeTab] = window.scrollY;
    }
    activeTab = tab;

    const viewMap = {
      home: $("homeView"),
      fav: $("favView"),
      nav: $("navView"),
      notices: $("noticesView"),
      search: $("searchView")
    };
    Object.keys(viewMap).forEach((k) => {
      viewMap[k].classList.toggle("hidden", k !== activeTab);
    });

    $("bottomNav").classList.remove("hidden");
    if (activeTab === "search") showSearchDock();
    else hideSearchDock();

    const pill = $("navPillIndicator");
    const tabIndex = { home: 0, fav: 1, nav: 2, notices: 3 };
    if (pill) {
      if (tabIndex[activeTab] !== undefined) {
        pill.style.setProperty("--tab-idx", String(tabIndex[activeTab]));
        pill.classList.remove("is-hidden");
      } else {
        pill.classList.add("is-hidden");
      }
    }

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === activeTab);
    });
    $("navSearchBtn").classList.toggle("active", activeTab === "search");

    renderActiveTab(true);
    window.scrollTo(0, tabScrollY[activeTab] || 0);

    if (activeTab === "search" && focusSearch) {
      setTimeout(() => $("searchInput").focus(), 60);
    }
  }

  // =========================================================================
  // Route Detail View: iOS Slide Push/Pop + Left-Edge Swipe-to-Back
  // =========================================================================
  function getActiveTabViewEl() {
    const map = { home: $("homeView"), fav: $("favView"), nav: $("navView"), notices: $("noticesView"), search: $("searchView") };
    return map[activeTab] || $("homeView");
  }

  function scrollToExpandedStop(smooth = false) {
    const dv = $("detailView");
    if (!expandedSeq || expandedSeq <= 1) {
      dv.scrollTop = 0;
      return;
    }
    requestAnimationFrame(() => {
      const row = document.querySelector(`#stopsList .stop-row[data-seq="${expandedSeq}"]`);
      if (row) row.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" });
    });
  }

  let detailTransitionTimer = null;

  function openRoute(routeNum, fromCardEl, dirKey = "y", seq = 1) {
    const hdr = document.querySelector(".top-header");
    if (hdr) hdr.classList.remove("is-hidden");
    currentRoute = routes.find((r) => routeId(r) === routeNum);
    if (!currentRoute) return;
    if (tabScrollY[activeTab] !== undefined) tabScrollY[activeTab] = window.scrollY;
    currentDir = currentRoute[dirKey] ? dirKey : "y";
    expandedSeq = seq || 1;

    const dv = $("detailView");
    clearTimeout(detailTransitionTimer);

    $("bottomNav").classList.add("hidden");
    $("bottomSearchDock").classList.add("hidden");
    $("bottomSearchDock").classList.remove("closing");
    $("backBtn").classList.remove("hidden");

    renderDetail();
    dv.scrollTop = 0;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      getActiveTabViewEl().classList.add("hidden");
      dv.classList.remove("hidden");
      dv.style.transition = "";
      dv.style.transform = "translate3d(-50%, 0, 0)";
      if (expandedSeq > 1) scrollToExpandedStop(false);
      return;
    }

    dv.style.transition = "none";
    dv.style.transform = "translate3d(calc(-50% + 100%), 0, 0)";
    dv.classList.remove("hidden");
    if (expandedSeq > 1) scrollToExpandedStop(false);
    void dv.offsetWidth;

    dv.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
    dv.style.transform = "translate3d(-50%, 0, 0)";

    detailTransitionTimer = setTimeout(() => {
      dv.style.transition = "";
      if (currentRoute) getActiveTabViewEl().classList.add("hidden");
    }, 290);
  }

  function finishGoHome() {
    const dv = $("detailView");
    currentRoute = null;
    dv.classList.add("hidden");
    dv.style.transition = "";
    dv.style.transform = "";
    $("backBtn").classList.add("hidden");
    getActiveTabViewEl().classList.remove("hidden");
    $("bottomNav").classList.remove("hidden");
    if (activeTab === "search") showSearchDock();
    window.scrollTo(0, tabScrollY[activeTab] || 0);
  }

  function goHome(fromSwipe = false) {
    if (!currentRoute) return;
    const dv = $("detailView");
    clearTimeout(detailTransitionTimer);
    getActiveTabViewEl().classList.remove("hidden");
    window.scrollTo(0, tabScrollY[activeTab] || 0);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishGoHome();
      return;
    }

    dv.style.transition = fromSwipe
      ? "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)"
      : "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)";
    dv.style.transform = "translate3d(calc(-50% + 100%), 0, 0)";

    detailTransitionTimer = setTimeout(() => {
      finishGoHome();
    }, fromSwipe ? 225 : 265);
  }

  // Left-edge swipe right to return from detailView
  (function initEdgeSwipeBack() {
    const dv = $("detailView");
    let tracking = false;
    let swiping = false;
    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let startTime = 0;

    dv.addEventListener("touchstart", (e) => {
      if (!currentRoute || e.touches.length !== 1) return;
      if (!$("ttModal").classList.contains("hidden") ||
          !$("notesModal").classList.contains("hidden") ||
          !$("journeyModal").classList.contains("hidden") ||
          !$("stopNearbyModal").classList.contains("hidden") ||
          !$("navDetailModal").classList.contains("hidden") ||
          !$("optionsModal").classList.contains("hidden")) return;
      const t = e.touches[0];
      tracking = true;
      swiping = false;
      startX = t.clientX;
      startY = t.clientY;
      lastDx = 0;
      startTime = Date.now();
    }, { passive: true });

    dv.addEventListener("touchmove", (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!swiping) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          tracking = false;
          return;
        }
        if (dx > 10 && dx > Math.abs(dy) * 1.2) {
          swiping = true;
          clearTimeout(detailTransitionTimer);
          getActiveTabViewEl().classList.remove("hidden");
          window.scrollTo(0, tabScrollY[activeTab] || 0);
          dv.style.transition = "none";
        } else {
          return;
        }
      }

      if (swiping) {
        e.preventDefault();
        lastDx = Math.max(0, dx);
        dv.style.transform = `translate3d(calc(-50% + ${lastDx}px), 0, 0)`;
      }
    }, { passive: false });

    function endSwipe() {
      if (!tracking) return;
      tracking = false;
      if (!swiping) return;
      swiping = false;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = lastDx / elapsed;
      if (lastDx > 95 || (lastDx > 40 && velocity > 0.35)) {
        goHome(true);
      } else {
        dv.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
        dv.style.transform = "translate3d(-50%, 0, 0)";
        detailTransitionTimer = setTimeout(() => {
          dv.style.transition = "";
          if (currentRoute) getActiveTabViewEl().classList.add("hidden");
        }, 225);
      }
    }

    dv.addEventListener("touchend", endSwipe, { passive: true });
    dv.addEventListener("touchcancel", endSwipe, { passive: true });
  })();

  // Swipe down anywhere on bottom-sheet modals (at scroll top or header) to dismiss
  (function initModalSwipeClose() {
    document.querySelectorAll(".modal").forEach((modal) => {
      const sheet = modal.querySelector(".modal-sheet");
      const backdrop = modal.querySelector(".modal-backdrop");
      const body = modal.querySelector(".modal-body");
      if (!sheet) return;

      let tracking = false;
      let swiping = false;
      let startX = 0;
      let startY = 0;
      let lastDy = 0;
      let startTime = 0;
      let startedInBody = false;

      sheet.addEventListener("touchstart", (e) => {
        if (modal.classList.contains("hidden") || modal.classList.contains("closing") || e.touches.length !== 1) return;
        const t = e.touches[0];
        startedInBody = !!(body && body.contains(e.target));
        if (startedInBody && body.scrollTop > 0) return;
        tracking = true;
        swiping = false;
        startX = t.clientX;
        startY = t.clientY;
        lastDy = 0;
        startTime = Date.now();
      }, { passive: true });

      sheet.addEventListener("touchmove", (e) => {
        if (!tracking || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;

        if (!swiping) {
          if (dy < -6 || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy))) {
            tracking = false;
            return;
          }
          if (dy > 10 && (!startedInBody || !body || body.scrollTop <= 0)) {
            swiping = true;
            sheet.style.transition = "none";
            if (backdrop) backdrop.style.transition = "none";
          } else {
            return;
          }
        }

        if (swiping) {
          e.preventDefault();
          lastDy = Math.max(0, dy);
          sheet.style.transform = `translate3d(0, ${lastDy}px, 0)`;
          if (backdrop) {
            const ratio = Math.max(0, 1 - lastDy / Math.max(220, sheet.offsetHeight * 0.7));
            backdrop.style.opacity = String(ratio);
          }
        }
      }, { passive: false });

      function endModalSwipe() {
        if (!tracking) return;
        tracking = false;
        if (!swiping) return;
        swiping = false;
        const elapsed = Math.max(1, Date.now() - startTime);
        const velocity = lastDy / elapsed;
        if (lastDy > 95 || (lastDy > 40 && velocity > 0.35)) {
          sheet.style.transition = "transform 0.2s cubic-bezier(0.4, 0, 1, 1)";
          sheet.style.transform = "translate3d(0, 100%, 0)";
          if (backdrop) {
            backdrop.style.transition = "opacity 0.2s ease";
            backdrop.style.opacity = "0";
          }
          setTimeout(() => {
            modal.classList.add("hidden");
            sheet.style.transition = "";
            sheet.style.transform = "";
            if (backdrop) {
              backdrop.style.transition = "";
              backdrop.style.opacity = "";
            }
          }, 205);
        } else {
          sheet.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
          sheet.style.transform = "translate3d(0, 0, 0)";
          if (backdrop) {
            backdrop.style.transition = "opacity 0.2s ease";
            backdrop.style.opacity = "";
          }
          setTimeout(() => {
            sheet.style.transition = "";
            sheet.style.transform = "";
            if (backdrop) backdrop.style.transition = "";
          }, 225);
        }
      }

      sheet.addEventListener("touchend", endModalSwipe, { passive: true });
      sheet.addEventListener("touchcancel", endModalSwipe, { passive: true });
    });
  })();

  function statusBadgeHtml(status, variant) {
    const vText = variant === "cph"
      ? (lang === "zh" ? "經青山醫院" : "via Castle Peak Hospital")
      : variant === "reg"
        ? (lang === "zh" ? "常規" : "Regular")
        : "";

    if (status === "scheduled") {
      const label = lang === "zh"
        ? (vText ? `預定班次，${vText}` : "預定班次")
        : (vText ? `Scheduled, ${vText}` : "Scheduled");
      return `<span class="status-pill sched">${label}</span>`;
    }
    if (status === "slow") {
      const slowPill = `<span class="status-pill slow">${lang === "zh" ? "行車緩慢" : "Slow"}</span>`;
      const varPill = vText ? `<span class="status-pill sched">（${vText}）</span>` : "";
      return slowPill + varPill;
    }
    if (vText) {
      return `<span class="status-pill sched">（${vText}）</span>`;
    }
    return "";
  }

  function renderDetail() {
    if (!currentRoute) return;
    const dirObj = currentRoute[currentDir];
    $("swapBtn").classList.toggle("hidden", !currentRoute.z);
    $("favBtn").classList.toggle("fav-on", favRoutes.has(routeId(currentRoute)));

    const badge = $("detailRouteBadge");
    badge.textContent = currentRoute.route;
    badge.className = `route-badge large ${getRouteBadgeClass(currentRoute)}`;

    const isNctRoute = hasOperator(currentRoute, "NCT");
    const destObj = dirObj.dest || (currentDir === "y" ? currentRoute.termini?.z : currentRoute.termini?.y) || {};
    const destShort = (lang === "zh" ? destObj.short_zh : destObj.short_en) || "";
    const viaSub = !isNctRoute
      ? (lang === "zh" ? "資料由 sheung-mun-city.fandom.com 提供" : "Data provided by sheung-mun-city.fandom.com")
      : (lang === "zh"
        ? (currentRoute.subtitle_zh || (currentRoute.via_zh ? `經：${currentRoute.via_zh}` : (destObj.full_zh || "")))
        : (currentRoute.subtitle_en || (currentRoute.via_en ? `Via: ${currentRoute.via_en}` : (destObj.full_en || ""))));
    $("detailDestMain").innerHTML = `<span class="scroll-inner"><span class="scroll-copy">${(lang === "zh" ? "往 " : "To ") + destShort + specialSuffixHtml(currentRoute)}</span></span>`;
    $("detailDestMain").className = "dest-main scroll-x";
    $("detailDestSub").innerHTML = `<span class="scroll-inner"><span class="scroll-copy">${viaSub}</span></span>`;
    $("detailDestSub").className = "dest-sub scroll-x";

    const state = computeRouteState(currentRoute, currentDir, dirObj);

    const noteArr = (currentRoute.notes && currentRoute.notes[lang]) || [];
    if (noteArr.length > 0) {
      $("notesBtn").classList.remove("hidden");
      $("inlineNote").classList.remove("hidden");
      $("inlineNote").textContent = noteArr[0];
    } else {
      $("notesBtn").classList.add("hidden");
      $("inlineNote").classList.add("hidden");
    }

    const stopsEl = $("stopsList");
    stopsEl.innerHTML = dirObj.stops.map((s, idx) => {
      const isExpanded = s.seq === expandedSeq;
      const etaRes = isExpanded ? state.getStopETAs(idx) : { etas: [], lastBusPassed: false };
      const etas = etaRes.etas;
      const busCount = state.busAtStop[idx] || 0;

      const leftActionsHtml = `
        <div class="stop-left-actions">
          <button class="stop-left-btn" type="button" data-action="journey" data-idx="${idx}" title="${lang === "zh" ? "預計車程" : "Est. Journey Time"}" aria-label="${lang === "zh" ? "預計車程" : "Est. Journey Time"}">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
          </button>
          <button class="stop-left-btn" type="button" data-action="nearby" data-idx="${idx}" title="${lang === "zh" ? "鄰近路線" : "Nearby Routes"}" aria-label="${lang === "zh" ? "鄰近路線" : "Nearby Routes"}">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          </button>
        </div>`;

      const busColHtml = isExpanded
        ? `<div class="bus-col">${leftActionsHtml}</div>`
        : (busCount > 0
          ? `<div class="bus-col"><div class="bus-wrap"><img src="assets/Bus.png" alt="Bus" class="bus-icon" />${busCount > 1 ? `<span class="bus-count">${busCount}</span>` : ""}</div></div>`
          : `<div class="bus-col"></div>`);

      const emptyMsg = etaRes.lastBusPassed
        ? (lang === "zh" ? "尾班車已過本站" : "Last bus has departed")
        : (lang === "zh" ? "暫時沒有預定班次" : "No scheduled departures");

      const panelHtml = isExpanded
        ? `<div class="eta-panel">${
            etas.length > 0
              ? etas.map((e) => `
                  <div class="eta-item">
                    <div class="eta-left">
                      ${e.status === "interrupted"
                        ? `<span class="eta-min interrupted">${lang === "zh" ? "服務中斷" : "Interrupted"}</span>`
                        : `<span class="eta-min">${e.diff <= 1 ? (lang === "zh" ? "即將到達" : "Arriving") : `${e.diff} ${lang === "zh" ? "分鐘" : "min"}`}</span>
                           <span class="eta-time">${e.arrTime}</span>`
                      }
                    </div>
                    <div class="eta-right">
                      ${e.isLastBus ? `<span class="status-pill lastbus">${lang === "zh" ? "尾班車" : "Last Bus"}</span>` : ""}
                      ${statusBadgeHtml(e.status, e.variant)}
                      ${e.op === "ALL" ? "" : `<span class="op-tag ${e.op === "NCT" ? "nct" : "pib"}">${e.op}</span>`}
                    </div>
                  </div>`).join("")
              : `<div class="eta-empty">${emptyMsg}</div>`
          }</div>`
        : "";

      const baseName = lang === "zh"
        ? (s.name_zh || s.name_en || `#${s.seq}`)
        : (s.name_en || s.name_zh || `#${s.seq}`);
      const roadName = lang === "zh" ? s.road : (s.road_en || s.road);
      const stopTitle = roadName && lang === "zh"
        ? `${baseName}，${roadName}`
        : (roadName && lang === "en" ? `${baseName}, ${roadName}` : baseName);

      const tagList = !isNctRoute
        ? []
        : (lang === "zh"
          ? (Array.isArray(s.tags) ? s.tags.slice(0, 3) : [])
          : (Array.isArray(s.tags_en) ? s.tags_en.slice(0, 3) : []));
      const tagsHtml = tagList.map((t) => `<span class="stop-tag">${t}</span>`).join("");

      return `
        <div class="stop-row ${isExpanded ? "active" : ""}" data-seq="${s.seq}">
          ${busColHtml}
          <div class="stop-rail">
            <div class="rail-line-top"></div>
            <div class="rail-dot"></div>
            <div class="rail-line-bottom"></div>
          </div>
          <div class="stop-card">
            <div class="stop-top">
              <div class="stop-name scroll-x"><span class="scroll-inner"><span class="scroll-copy">${s.seq}. ${stopTitle}</span></span></div>
              <div class="stop-fare">${s.fare || ""}</div>
            </div>
            ${tagsHtml ? `<div class="stop-tags">${tagsHtml}</div>` : ""}
            ${panelHtml}
          </div>
        </div>
      `;
    }).join("");

    stopsEl.querySelectorAll(".stop-left-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.idx, 10);
        if (Number.isNaN(idx)) return;
        if (btn.dataset.action === "journey") openJourneyModal(idx);
        else if (btn.dataset.action === "nearby") openStopNearbyModal(dirObj.stops[idx]);
      });
    });

    stopsEl.querySelectorAll(".stop-row").forEach((el) => {
      el.addEventListener("click", () => {
        const seq = parseInt(el.dataset.seq, 10);
        expandedSeq = expandedSeq === seq ? null : seq;
        renderDetail();
      });
    });
    setupOverflowScroll();
  }

  function setupOverflowScroll() {
    requestAnimationFrame(() => {
      document.querySelectorAll(".scroll-x").forEach((el) => {
        const inner = el.querySelector(".scroll-inner");
        const firstCopy = el.querySelector(".scroll-copy");
        if (!inner || !firstCopy) return;
        while (inner.children.length > 1) inner.removeChild(inner.lastChild);
        el.classList.remove("is-overflow");

        const overflow = firstCopy.scrollWidth - el.clientWidth;
        if (overflow > 4) {
          const clone = firstCopy.cloneNode(true);
          inner.appendChild(clone);
          const dur = Math.max(7, Math.min(18, Math.round(firstCopy.scrollWidth / 28)));
          el.style.setProperty("--scroll-dur", `${dur}s`);
          el.classList.add("is-overflow");
        }
      });
    });
  }

  // =========================================================================
  // Modals: Options, Timetable, Notes
  // =========================================================================
  function openOptionsPopover() {
    $("mockLocInput").value = mockLocation;
    $("clearLocBtn").classList.toggle("hidden", !mockLocation);
    $("locSuggestions").classList.add("hidden");
    $("optionsModal").classList.remove("hidden");
    $("menuBtn").setAttribute("aria-expanded", "true");
  }

  function closeOptionsPopover() {
    const opt = $("optionsModal");
    if (opt.classList.contains("hidden") || opt.classList.contains("closing")) return;
    $("menuBtn").setAttribute("aria-expanded", "false");
    opt.classList.add("closing");
    setTimeout(() => {
      opt.classList.add("hidden");
      opt.classList.remove("closing");
    }, 160);
  }

  function applyMockLocation() {
    const val = $("mockLocInput").value.trim();
    if (val) {
      mockLocation = val;
      localStorage.setItem("nct_mock_loc", mockLocation);
      renderNearbyList();
    }
    closeOptionsPopover();
  }

  function openTimetableModal() {
    if (!currentRoute) return;
    const dirObj = currentRoute[currentDir];
    $("swapBtn").classList.toggle("hidden", !currentRoute.z);
    $("favBtn").classList.toggle("fav-on", favRoutes.has(routeId(currentRoute)));
    $("ttModalTitle").textContent = `${currentRoute.route} ${lang === "zh" ? "時間表" : "Timetable"}`;
    const keys = Object.keys(dirObj.departures || dirObj.headways || {});
    if (!selectedDayKey || !keys.includes(selectedDayKey)) {
      selectedDayKey = pickDayKey(dirObj.departures || dirObj.headways, getNowGMT8()) || keys[0];
    }
    renderTimetableBody(keys);
    $("ttModal").classList.remove("hidden");
  }

  function renderTimetableBody(keys) {
    const dirObj = currentRoute[currentDir];
    $("swapBtn").classList.toggle("hidden", !currentRoute.z);
    $("favBtn").classList.toggle("fav-on", favRoutes.has(routeId(currentRoute)));
    $("ttDayTabs").innerHTML = keys.map((k) =>
      `<button class="day-tab ${k === selectedDayKey ? "active" : ""}" data-day="${k}">${formatDayLabel(k)}</button>`
    ).join("");

    $("ttDayTabs").querySelectorAll(".day-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedDayKey = btn.dataset.day;
        renderTimetableBody(keys);
      });
    });

    const hw = (dirObj.headways && dirObj.headways[selectedDayKey]) || [];
    const dep = (dirObj.departures && dirObj.departures[selectedDayKey]) || null;

    let html = `<div class="tt-section-title">${lang === "zh" ? "由總站開出" : "Departing from Terminus"}</div>`;
    if (hw.length > 0) {
      html += `<div class="tt-grid">` + hw.map((item) => {
        const idx = item.lastIndexOf(":");
        const range = idx >= 0 ? item.slice(0, idx).trim() : item;
        const freq = idx >= 0 ? item.slice(idx + 1).trim() : "";
        return `<span>${range}</span><strong>${freq}</strong>`;
      }).join("") + `</div>`;
    }

    if (dep) {
      const isNight = currentRoute.route.startsWith("N");
      const merged = [];
      Object.keys(dep).forEach((op) => {
        (dep[op] || []).forEach((t) => merged.push({ t, op }));
      });
      merged.sort((a, b) => (parseHHMMToMins(a.t, isNight) || 0) - (parseHHMMToMins(b.t, isNight) || 0));

      const firstTime = merged.length > 0 ? merged[0].t.replace(/†/g, "") : "-";
      const lastTime = merged.length > 0 ? merged[merged.length - 1].t.replace(/†/g, "") : "-";
      const summaryHtml = `<div class="tt-summary">
        <span>${lang === "zh" ? "頭班車" : "First Bus"}: <strong>${firstTime}</strong></span>
        <span>${lang === "zh" ? "尾班車" : "Last Bus"}: <strong>${lastTime}</strong></span>
      </div>`;

      const hasDagger = merged.some((x) => x.t.includes("†"));
      const daggerNote = hasDagger
        ? `<div class="tt-note">${lang === "zh" ? "註：† 班次經青山醫院。" : "Note: Departures marked † observe via Castle Peak Hospital."}</div>`
        : "";

      const disclaimerHtml = `<div class="tt-disclaimer">${
        lang === "zh"
          ? "以上班次時間基於歷史數據推算，僅供參考；實際服務或受路面情況影響，請提早候車。"
          : "Departure times are estimated from historical data for reference only. Actual services may vary; please arrive early."
      }</div>`;

      html += summaryHtml + disclaimerHtml + `<div class="dep-group">
        <div class="dep-chips">
          ${merged.map((x) => `<span class="dep-chip ${x.op === "NCT" ? "nct" : ""}">${x.t}</span>`).join("")}
        </div>
        ${daggerNote}
      </div>`;
    }

    if (hw.length === 0 && !dep) {
      const noteMsg = lang === "zh"
        ? (dirObj.timetable_note_zh || "此路線沒有固定班次，只於指定活動或有需要時提供服務。")
        : (dirObj.timetable_note_en || "No fixed timetable. Operates during designated events or on demand only.");
      html += `<div class="tt-note">${noteMsg}</div>`;
    }

    $("ttBody").innerHTML = html;
  }

  function openNotesModal() {
    if (!currentRoute) return;
    $("notesModalTitle").textContent = `${currentRoute.route} ${lang === "zh" ? "乘客通告" : "Service Notes"}`;
    const arr = (currentRoute.notes && currentRoute.notes[lang]) || [];
    $("notesBody").innerHTML = arr.map((n) => `<p>• ${n}</p>`).join("");
    $("notesModal").classList.remove("hidden");
  }

  let activeJourneyIdx = null;
  let activeNearbyStop = null;

  function openJourneyModal(stopIdx) {
    if (!currentRoute) return;
    const dirObj = currentRoute[currentDir];
    const stops = dirObj?.stops || [];
    const boardStop = stops[stopIdx];
    if (!boardStop) return;
    activeJourneyIdx = stopIdx;

    const state = computeRouteState(currentRoute, currentDir, dirObj);
    const etaRes = state.getStopETAs(stopIdx);
    const firstEta = etaRes.etas[0] || null;
    $("journeyModalTitle").textContent = `${currentRoute.route} ${lang === "zh" ? "預計車程" : "Est. Journey Time"}`;

    const hasValidWait = firstEta && firstEta.status !== "interrupted";
    const waitMins = hasValidWait ? firstEta.diff : 0;

    let bannerHtml = "";
    if (!hasValidWait) {
      const bannerMsg = firstEta && firstEta.status === "interrupted"
        ? (lang === "zh" ? "下班車服務中斷，以下僅供參考純行車時間。" : "Next bus is interrupted; showing pure ride time only.")
        : (lang === "zh" ? "暫時沒有預定班次，以下只顯示純行車時間。" : "No scheduled departures; showing pure ride time only.");
      bannerHtml = `<div class="inline-note journey-banner">${bannerMsg}</div>`;
    }

    const isNctRoute = hasOperator(currentRoute, "NCT");
    const rowsHtml = [];
    for (let j = stopIdx; j < stops.length; j++) {
      const s = stops[j];
      const baseName = lang === "zh"
        ? (s.name_zh || s.name_en || `#${s.seq}`)
        : (s.name_en || s.name_zh || `#${s.seq}`);
      const roadName = lang === "zh" ? s.road : (s.road_en || s.road);
      const stopTitle = roadName && lang === "zh"
        ? `${baseName}，${roadName}`
        : (roadName && lang === "en" ? `${baseName}, ${roadName}` : baseName);

      const tagList = !isNctRoute
        ? []
        : (lang === "zh"
          ? (Array.isArray(s.tags) ? s.tags.slice(0, 3) : [])
          : (Array.isArray(s.tags_en) ? s.tags_en.slice(0, 3) : []));
      const tagsHtml = tagList.map((t) => `<span class="stop-tag">${t}</span>`).join("");

      let rightColHtml = "";
      if (j === stopIdx) {
        const boardSub = hasValidWait
          ? (firstEta.diff <= 1
            ? (lang === "zh" ? `即將到達 (${firstEta.arrTime})` : `Arriving (${firstEta.arrTime})`)
            : (lang === "zh" ? `預計 ${firstEta.diff} 分鐘 (${firstEta.arrTime})` : `Est. ${firstEta.diff} min (${firstEta.arrTime})`))
          : (lang === "zh" ? "暫無班次" : "No service");
        rightColHtml = `
          <div class="journey-time-col">
            <div class="journey-board-tag">${lang === "zh" ? "上車站" : "Boarding"}</div>
            <div class="journey-sub">${boardSub}</div>
          </div>`;
      } else {
        const rideDiff = Math.max(1, Math.round(state.cumBase[j] - state.cumBase[stopIdx]));
        const totalMins = hasValidWait ? (waitMins + rideDiff) : rideDiff;
        const estArrTime = hasValidWait
          ? minsToHHMM(Math.round(firstEta.arrMins + (state.cumBase[j] - state.cumBase[stopIdx])))
          : "";
        const mainText = `${totalMins} ${lang === "zh" ? "分鐘" : "min"}`;
        rightColHtml = `
          <div class="journey-time-col">
            <div class="journey-total">${mainText}</div>
            ${estArrTime ? `<div class="journey-sub">${estArrTime}</div>` : ""}
          </div>`;
      }

      rowsHtml.push(`
        <div class="stop-row ${j === stopIdx ? "journey-board" : ""}">
          <div class="stop-rail">
            <div class="rail-line-top"></div>
            <div class="rail-dot"></div>
            <div class="rail-line-bottom"></div>
          </div>
          <div class="stop-card">
            <div class="stop-top">
              <div class="journey-stop-left">
                <div class="stop-name scroll-x"><span class="scroll-inner"><span class="scroll-copy">${s.seq}. ${stopTitle}</span></span></div>
                ${tagsHtml ? `<div class="stop-tags">${tagsHtml}</div>` : ""}
              </div>
              ${rightColHtml}
            </div>
          </div>
        </div>
      `);
    }

    const emptyNotice = stopIdx >= stops.length - 1
      ? `<div class="empty-state">${lang === "zh" ? "此站為終點站，沒有後續車站。" : "This is the terminus; no subsequent stops."}</div>`
      : "";

    $("journeyBody").innerHTML = `${bannerHtml}<div class="stops-list journey-timeline">${rowsHtml.join("")}</div>${emptyNotice}`;
    $("journeyModal").classList.remove("hidden");
    setupOverflowScroll();
  }

  function openStopNearbyModal(stop) {
    if (!stop) return;
    activeNearbyStop = stop;
    const stopName = lang === "zh" ? stop.name_zh : (stop.name_en || stop.name_zh);
    $("stopNearbyModalTitle").textContent = `${lang === "zh" ? "鄰近路線" : "Nearby Routes"} — ${stopName}`;

    const { entries } = collectNearbyEntries(stop.name_zh, false);
    const body = $("stopNearbyBody");
    if (entries.length === 0) {
      body.innerHTML = `<div class="empty-state">${lang === "zh" ? "此站附近暫無其他路線。" : "No nearby routes found for this stop."}</div>`;
    } else {
      body.innerHTML = `<div class="stop-nearby-list">${entries.map(buildNearbyEntryCard).join("")}</div>`;
      body.querySelectorAll(".route-card").forEach((el) => {
        el.addEventListener("click", () => {
          const dir = el.dataset.dir || "y";
          const seq = parseInt(el.dataset.seq, 10) || 1;
          closeModal($("stopNearbyModal"));
          openRoute(el.dataset.route, el, dir, seq);
        });
      });
    }
    $("stopNearbyModal").classList.remove("hidden");
    setupOverflowScroll();
  }

  function closeModal(modalEl) {
    if (modalEl.classList.contains("hidden") || modalEl.classList.contains("closing")) return;
    modalEl.classList.add("closing");
    setTimeout(() => {
      modalEl.classList.add("hidden");
      modalEl.classList.remove("closing");
    }, 210);
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================
  $("backBtn").addEventListener("click", () => goHome(false));
  $("nctLogo").addEventListener("click", () => switchTab("home"));

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("navSearchBtn").addEventListener("click", () => switchTab("search", true));

  $("searchInput").addEventListener("input", () => {
    $("searchList").classList.remove("animate-cards");
    renderSearchList();
  });
  $("clearSearchBtn").addEventListener("click", () => {
    $("searchInput").value = "";
    renderSearchList();
    $("searchInput").focus();
  });

  $("homeFilterBtn").addEventListener("click", toggleFilter);
  $("favFilterBtn").addEventListener("click", toggleFilter);
  $("searchFilterBtn").addEventListener("click", toggleFilter);

  $("menuBtn").addEventListener("click", () => {
    if ($("optionsModal").classList.contains("hidden")) openOptionsPopover();
    else closeOptionsPopover();
  });
  document.querySelector(".options-backdrop").addEventListener("click", closeOptionsPopover);
  $("optLangZh").addEventListener("click", () => {
    lang = "zh";
    localStorage.setItem("nct_lang", "zh");
    applyLang();
  });
  $("optLangEn").addEventListener("click", () => {
    lang = "en";
    localStorage.setItem("nct_lang", "en");
    applyLang();
  });
  $("optThemeSystem").addEventListener("click", () => { themeMode = "system"; applyTheme(); });
  $("optThemeLight").addEventListener("click", () => { themeMode = "light"; applyTheme(); });
  $("optThemeDark").addEventListener("click", () => { themeMode = "dark"; applyTheme(); });

  themeMql.addEventListener("change", () => {
    if (themeMode === "system") applyTheme();
  });
  window.addEventListener("languagechange", () => {
    const cur = localStorage.getItem("nct_lang");
    if (cur !== "zh" && cur !== "en") {
      lang = detectSystemLang();
      applyLang();
    }
  });
  $("applyLocBtn").addEventListener("click", applyMockLocation);
  $("mockLocInput").addEventListener("input", renderLocSuggestions);
  $("clearLocBtn").addEventListener("click", () => {
    $("mockLocInput").value = "";
    renderLocSuggestions();
    $("mockLocInput").focus();
  });
  $("mockLocInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyMockLocation();
  });

  $("favBtn").addEventListener("click", () => {
    if (!currentRoute) return;
    const rid = routeId(currentRoute);
    if (favRoutes.has(rid)) favRoutes.delete(rid);
    else favRoutes.add(rid);
    localStorage.setItem("nct_favs", JSON.stringify([...favRoutes]));
    $("favBtn").classList.toggle("fav-on", favRoutes.has(rid));
    renderActiveTab();
  });

  function findOppositeStop(route, prevDirKey, selectedSeq) {
    const prevStops = route[prevDirKey]?.stops || [];
    const nextDirKey = prevDirKey === "y" ? "z" : "y";
    const nextStops = route[nextDirKey]?.stops || [];
    if (prevStops.length === 0 || nextStops.length === 0) return 1;

    const curIdx = prevStops.findIndex((s) => s.seq === selectedSeq);
    if (curIdx < 0) return nextStops[0].seq;

    const selectedStop = prevStops[curIdx];
    const cache = new Map();
    const getMatchMap = (name) => {
      if (!name) return new Map();
      if (!cache.has(name)) cache.set(name, findNearbyMatches(name).matchedNames);
      return cache.get(name);
    };

    const directMap = getMatchMap(selectedStop.name_zh);
    const mirrorRatio = 1 - curIdx / Math.max(1, prevStops.length - 1);

    // Precompute best anchor index in nextStops for neighbors within +-2 stops
    const neighborAnchors = [];
    [-2, -1, 1, 2].forEach((offset) => {
      const aIdx = curIdx + offset;
      if (aIdx < 0 || aIdx >= prevStops.length) return;
      const aStop = prevStops[aIdx];
      if (!aStop.name_zh) return;
      const aMap = getMatchMap(aStop.name_zh);
      let bestJ = -1;
      let bestSc = 0;
      const aMirror = 1 - aIdx / Math.max(1, prevStops.length - 1);
      for (let j = 0; j < nextStops.length; j++) {
        const sc = nextStops[j].name_zh === aStop.name_zh ? 100 : (aMap.get(nextStops[j].name_zh) || 0);
        if (sc >= 75) {
          const adj = sc - Math.abs(j / Math.max(1, nextStops.length - 1) - aMirror) * 6;
          if (adj > bestSc) {
            bestSc = adj;
            bestJ = j;
          }
        }
      }
      if (bestJ >= 0) {
        neighborAnchors.push({ offset, jAnchor: bestJ, score: bestSc });
      }
    });

    let bestSeq = nextStops[0].seq;
    let bestTotal = 0;

    for (let j = 0; j < nextStops.length; j++) {
      const cand = nextStops[j];
      const posDiff = Math.abs(j / Math.max(1, nextStops.length - 1) - mirrorRatio);
      let total = 0;

      // 1. Direct name / nearby graph match
      const dm = cand.name_zh === selectedStop.name_zh ? 100 : (directMap.get(cand.name_zh) || 0);
      if (dm > 0) total += dm * 1.2;

      // 2. Same road + mirrored position
      if (selectedStop.road && cand.road && selectedStop.road === cand.road) {
        total += Math.max(20, 55 - posDiff * 25);
      }

      // 3. Neighbor-shift anchor interpolation (e.g. neighbor matches opposite -> shift by offset)
      for (const anc of neighborAnchors) {
        const expectedJ = anc.jAnchor + anc.offset;
        const dist = Math.abs(j - expectedJ);
        const w = Math.abs(anc.offset) === 1 ? 45 : 22;
        if (dist === 0) total += w * (anc.score / 100);
        else if (dist === 1) total += (w * 0.33) * (anc.score / 100);
      }

      // Gentle mirrored-position tie-breaker
      if (total > 0) total -= posDiff * 8;

      if (total > bestTotal) {
        bestTotal = total;
        bestSeq = cand.seq;
      }
    }

    return bestTotal >= 25 ? bestSeq : nextStops[0].seq;
  }

  $("swapBtn").addEventListener("click", () => {
    if (!currentRoute || !currentRoute.z) return;
    $("swapBtn").classList.remove("flip");
    void $("swapBtn").offsetWidth;
    $("swapBtn").classList.add("flip");

    const prevDirKey = currentDir;
    const nextDirKey = prevDirKey === "y" ? "z" : "y";
    const nextSeq = findOppositeStop(currentRoute, prevDirKey, expandedSeq);
    currentDir = nextDirKey;
    expandedSeq = nextSeq;
    renderDetail();
    scrollToExpandedStop(true);
  });

  $("ttBtn").addEventListener("click", openTimetableModal);
  $("notesBtn").addEventListener("click", openNotesModal);
  $("closeTtBtn").addEventListener("click", () => closeModal($("ttModal")));
  $("closeNotesBtn").addEventListener("click", () => closeModal($("notesModal")));
  $("closeJourneyBtn").addEventListener("click", () => closeModal($("journeyModal")));
  $("closeStopNearbyBtn").addEventListener("click", () => closeModal($("stopNearbyModal")));
  $("closeNavDetailBtn").addEventListener("click", () => closeModal($("navDetailModal")));
  document.querySelectorAll(".modal-backdrop").forEach((b) => {
    b.addEventListener("click", () => {
      closeModal($("ttModal"));
      closeModal($("notesModal"));
      closeModal($("journeyModal"));
      closeModal($("stopNearbyModal"));
      closeModal($("navDetailModal"));
    });
  });

  // Navigation tab listeners
  $("navOriginInput").addEventListener("input", () => {
    renderNavSuggestions("origin");
  });
  $("navDestInput").addEventListener("input", () => {
    renderNavSuggestions("dest");
  });
  $("navOriginInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      $("navSuggestions").classList.add("hidden");
      renderNavView();
    }
  });
  $("navDestInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      $("navSuggestions").classList.add("hidden");
      renderNavView();
    }
  });
  $("navOriginInput").addEventListener("focus", () => renderNavSuggestions("origin"));
  $("navDestInput").addEventListener("focus", () => renderNavSuggestions("dest"));
  $("navOriginClear").addEventListener("click", () => {
    $("navOriginInput").value = "";
    renderNavSuggestions("origin");
    renderNavView();
    $("navOriginInput").focus();
  });
  $("navDestClear").addEventListener("click", () => {
    $("navDestInput").value = "";
    renderNavSuggestions("dest");
    renderNavView();
    $("navDestInput").focus();
  });
  $("navSwapBtn").addEventListener("click", () => {
    const curOrigin = $("navOriginInput").value.trim() || mockLocation;
    const curDest = $("navDestInput").value.trim();
    $("navOriginInput").value = curDest;
    $("navDestInput").value = curOrigin;
    $("navSuggestions").classList.add("hidden");
    renderNavView();
  });
  const sortIdxMap = { smart: 0, fastest: 1, cheapest: 2 };
  document.querySelectorAll(".nav-sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      navSort = btn.dataset.sort;
      const ind = $("navSortIndicator");
      if (ind) ind.style.setProperty("--sort-idx", String(sortIdxMap[navSort] ?? 0));
      document.querySelectorAll(".nav-sort-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderNavView();
    });
  });

  // Top header auto-hide on scroll down, reveal on slight scroll up (immune to rubber-band overscroll)
  (function initHeaderScrollHide() {
    const header = document.querySelector(".top-header");
    if (!header) return;
    let lastY = Math.max(0, window.scrollY || 0);
    let ticking = false;

    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (currentRoute || !$("optionsModal").classList.contains("hidden")) {
          header.classList.remove("is-hidden");
          lastY = Math.max(0, window.scrollY || 0);
          return;
        }
        const curY = window.scrollY || 0;
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

        // Ignore top rubber-band overscroll
        if (curY <= 0) {
          header.classList.remove("is-hidden");
          lastY = 0;
          return;
        }
        // Ignore bottom rubber-band overscroll / bounce
        if (maxY > 0 && (curY >= maxY - 2 || (lastY >= maxY - 2 && curY >= maxY - 16))) {
          lastY = Math.min(curY, maxY);
          return;
        }

        const dy = curY - lastY;
        if (curY <= 48) {
          header.classList.remove("is-hidden");
          lastY = curY;
        } else if (dy > 8) {
          header.classList.add("is-hidden");
          lastY = curY;
        } else if (dy < -6) {
          header.classList.remove("is-hidden");
          lastY = curY;
        }
      });
    }, { passive: true });
  })();

  // Init & auto-ticking ETA (every GMT+8 minute change)
  applyTheme();
  applyFilterBtns();
  applyLang();

  let lastMinute = getNowGMT8().getMinutes();
  setInterval(() => {
    const curMin = getNowGMT8().getMinutes();
    if (curMin !== lastMinute) {
      lastMinute = curMin;
      if (currentRoute) {
        renderDetail();
        if (!$("journeyModal").classList.contains("hidden") && activeJourneyIdx !== null) {
          openJourneyModal(activeJourneyIdx);
        }
        if (!$("stopNearbyModal").classList.contains("hidden") && activeNearbyStop) {
          openStopNearbyModal(activeNearbyStop);
        }
      } else renderActiveTab();
    }
  }, 1000);
})();
