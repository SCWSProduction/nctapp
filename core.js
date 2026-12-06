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

function compareRouteNatural(a, b) {
  const ka = parseRouteKey(a.route);
  const kb = parseRouteKey(b.route);
  if (ka.hasPrefix !== kb.hasPrefix) return ka.hasPrefix - kb.hasPrefix;
  if (ka.prefix !== kb.prefix) return ka.prefix.localeCompare(kb.prefix);
  if (ka.num !== kb.num) return ka.num - kb.num;
  return ka.suffix.localeCompare(kb.suffix);
}

const routes = (window.NCT_ROUTES || []).slice().sort(compareRouteNatural);

if (typeof applyAllRouteRules === "function") {
  applyAllRouteRules(routes);
}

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

let fontSizeMode = localStorage.getItem("nct_font_size") || "normal";
if (fontSizeMode !== "normal" && fontSizeMode !== "large") fontSizeMode = "normal";

let overflowMode = localStorage.getItem("nct_overflow_mode") || "scroll";
if (overflowMode !== "scroll" && overflowMode !== "fit") overflowMode = "scroll";

let timeZoneMode = localStorage.getItem("nct_tz") || "hk";
if (timeZoneMode !== "hk" && timeZoneMode !== "local") timeZoneMode = "hk";

let mockTimeMode = localStorage.getItem("nct_mock_time_mode") || "live";
if (mockTimeMode !== "live" && mockTimeMode !== "custom") mockTimeMode = "live";

let mockTimeInputVal = localStorage.getItem("nct_mock_time_val") || "";
let mockTimeAnchorMs = null;
let mockTimeSetAtMs = Date.now();
if (mockTimeMode === "custom" && mockTimeInputVal) {
  const parsed = new Date(mockTimeInputVal);
  if (!Number.isNaN(parsed.getTime())) {
    mockTimeAnchorMs = parsed.getTime();
  } else {
    mockTimeMode = "live";
  }
}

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

const APP_VERSION = "v0.3";
const DATA_UPDATED = "2026-12-06";

const $ = (id) => document.getElementById(id);

const DAY_ZH = {
  "Mon-Fri": "星期一至五",
  "Mon-Fri (School Days)": "星期一至五（上課日）",
  "Mon-Sat": "星期一至六",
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

function formatNoServiceTodayMsg(keys) {
  if (!Array.isArray(keys) || keys.length === 0) {
    return lang === "zh" ? "暫時沒有預定班次" : "No scheduled departures";
  }
  const sep = lang === "zh" ? "、" : ", ";
  const daysStr = keys.map((k) => formatDayLabel(k)).join(sep);
  return lang === "zh" ? `此路線只於${daysStr}服務` : `Operates on ${daysStr} only`;
}

function getRouteBadgeClass(r) {
  if (!hasOperator(r, "NCT")) return "type-non-nct";
  if (r.type) return `type-${r.type}`;
  if (r.route === "11B") return "type-express";
  if (r.route === "N11") return "type-night";
  return "type-urban";
}

// =========================================================================
// Theme, Language & Options Controls
// =========================================================================
function applyTheme() {
  const resolvedTheme = themeMode === "system" ? (themeMql.matches ? "dark" : "light") : themeMode;
  document.documentElement.setAttribute("data-theme", resolvedTheme);
  localStorage.setItem("nct_theme", themeMode);
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", resolvedTheme === "dark" ? "#0b0e14" : "#eef2f7");
  }
  const themeIdx = themeMode === "system" ? 0 : (themeMode === "light" ? 1 : 2);
  const tInd = $("optThemeIndicator");
  if (tInd) tInd.style.setProperty("--seg-idx", String(themeIdx));
  $("optThemeSystem").classList.toggle("active", themeMode === "system");
  $("optThemeLight").classList.toggle("active", themeMode === "light");
  $("optThemeDark").classList.toggle("active", themeMode === "dark");
}

function applyDisplayPrefs() {
  document.documentElement.setAttribute("data-font-size", fontSizeMode);
  document.documentElement.setAttribute("data-overflow-mode", overflowMode);
  localStorage.setItem("nct_font_size", fontSizeMode);
  localStorage.setItem("nct_overflow_mode", overflowMode);

  const fsInd = $("optFontSizeIndicator");
  if (fsInd) fsInd.style.setProperty("--seg-idx", fontSizeMode === "normal" ? "0" : "1");
  $("optFontNormal").classList.toggle("active", fontSizeMode === "normal");
  $("optFontLarge").classList.toggle("active", fontSizeMode === "large");

  const ovInd = $("optOverflowIndicator");
  if (ovInd) ovInd.style.setProperty("--seg-idx", overflowMode === "scroll" ? "0" : "1");
  $("optOverflowScroll").classList.toggle("active", overflowMode === "scroll");
  $("optOverflowFit").classList.toggle("active", overflowMode === "fit");

  if (typeof setupOverflowScroll === "function") setupOverflowScroll();
}

function updateMockTimeBanner() {
  const banner = $("mockTimeBanner");
  if (!banner) return;
  if (mockTimeMode !== "custom" || mockTimeAnchorMs === null) {
    banner.classList.add("hidden");
    return;
  }
  const d = getNowGMT8();
  const wkZh = ["日", "一", "二", "三", "四", "五", "六"];
  const wkEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const phTag = isPublicHolidayGMT8(d) ? (lang === "zh" ? " · 紅日" : " · PH") : "";
  $("mockTimeBannerText").textContent = lang === "zh"
    ? `模擬時間：${y}-${m}-${day}（${wkZh[d.getDay()]}）${hh}:${mm}${phTag}`
    : `Mock Time: ${y}-${m}-${day} (${wkEn[d.getDay()]}) ${hh}:${mm}${phTag}`;
  $("resetMockTimeBtn").textContent = lang === "zh" ? "恢復即時" : "Live";
  banner.classList.remove("hidden");
}

function applyTimePrefs(refreshUI = true) {
  localStorage.setItem("nct_tz", timeZoneMode);
  localStorage.setItem("nct_mock_time_mode", mockTimeMode);
  if (mockTimeInputVal) localStorage.setItem("nct_mock_time_val", mockTimeInputVal);
  else localStorage.removeItem("nct_mock_time_val");

  const activeTimeIdx = mockTimeMode === "custom" ? 2 : (timeZoneMode === "local" ? 1 : 0);
  const tInd = $("optTimeIndicator");
  if (tInd) tInd.style.setProperty("--seg-idx", String(activeTimeIdx));
  $("optTimeHk").classList.toggle("active", activeTimeIdx === 0);
  $("optTimeLocal").classList.toggle("active", activeTimeIdx === 1);
  $("optTimeCustom").classList.toggle("active", activeTimeIdx === 2);

  const row = $("optMockTimeRow");
  if (row) row.classList.toggle("hidden", mockTimeMode !== "custom");
  if (mockTimeMode === "custom") {
    const inp = $("mockDateTimeInput");
    if (inp && !inp.value) {
      inp.value = mockTimeInputVal || formatDateTimeLocalValue(getNowGMT8());
    }
  }
  updateMockTimeBanner();
  if (refreshUI && typeof refreshLiveUI === "function") {
    refreshLiveUI(true);
  }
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
    ? { home: "首頁", fav: "收藏", nav: "行程", notices: "通告" }
    : { home: "Home", fav: "Saved", nav: "Trip", notices: "Notices" };
  document.querySelectorAll(".nav-label").forEach((el) => {
    const k = el.dataset.label;
    if (labels[k]) el.textContent = labels[k];
  });

  $("nearbyTitle").textContent = lang === "zh" ? "鄰近" : "Nearby";
  $("favTitle").textContent = lang === "zh" ? "收藏" : "Saved";
  if ($("navPageTitle")) $("navPageTitle").textContent = lang === "zh" ? "行程" : "Trip";
  if ($("noticesPageTitle")) $("noticesPageTitle").textContent = lang === "zh" ? "通告" : "Notices";
  if ($("searchPageTitle")) $("searchPageTitle").textContent = lang === "zh" ? "搜尋" : "Search";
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
  if ($("kpClearBtn")) $("kpClearBtn").textContent = lang === "zh" ? "清除" : "CLR";
  $("optLangLabel").textContent = lang === "zh" ? "語言" : "Language";
  $("optThemeLabel").textContent = lang === "zh" ? "外觀" : "Appearance";
  $("optFontSizeLabel").textContent = lang === "zh" ? "字體大小" : "Font Size";
  $("optFontNormal").textContent = lang === "zh" ? "標準" : "Normal";
  $("optFontLarge").textContent = lang === "zh" ? "大字" : "Large";
  $("optOverflowLabel").textContent = lang === "zh" ? "長文字" : "Long Text";
  $("optOverflowScroll").textContent = lang === "zh" ? "滾動" : "Scroll";
  $("optOverflowFit").textContent = lang === "zh" ? "壓扁" : "Fit";
  $("optTimeLabel").textContent = lang === "zh" ? "時間" : "Time";
  $("optTimeHk").textContent = lang === "zh" ? "香港" : "HK";
  $("optTimeLocal").textContent = lang === "zh" ? "本地" : "Local";
  $("optTimeCustom").textContent = lang === "zh" ? "自訂" : "Custom";
  $("locModalTitle").textContent = lang === "zh" ? "更改模擬位置" : "Change Location";
  $("mockLocInput").placeholder = lang === "zh" ? "輸入車站或地點" : "Enter stop or place";
  if ($("randomLocBtn")) {
    $("randomLocBtn").title = lang === "zh" ? "隨機位置" : "Random Location";
    $("randomLocBtn").setAttribute("aria-label", lang === "zh" ? "隨機位置" : "Random Location");
  }
  if ($("optShareLabel")) $("optShareLabel").textContent = lang === "zh" ? "分享" : "Share";
  if ($("navRefreshLabel")) $("navRefreshLabel").textContent = lang === "zh" ? "更新" : "Refresh";
  if ($("optVersionMeta")) {
    $("optVersionMeta").textContent = lang === "zh"
      ? `${APP_VERSION} · 資料更新：${DATA_UPDATED}`
      : `${APP_VERSION} · Data updated: ${DATA_UPDATED}`;
  }
  if ($("optCopyright")) {
    $("optCopyright").innerHTML = lang === "zh"
      ? `© 新城市交通有限公司 (NCT Co. Ltd.)<br>技術支援：SCWS Production`
      : `© New City Transport Co. Ltd. (NCT)<br>Powered by SCWS Production`;
  }
  if ($("pwaBarTitle")) {
    $("pwaBarTitle").textContent = lang === "zh" ? "安裝 NCT App" : "Install NCT App";
    $("pwaBarSub").textContent = lang === "zh" ? "加入主畫面獲得全螢幕體驗" : "Add to Home Screen for full-screen app";
    $("pwaInstallBtn").textContent = lang === "zh" ? "安裝" : "Install";
  }
  updateMockTimeBanner();

  applyFilterBtns();
  renderActiveTab();
  if (currentRoute) {
    renderDetail();
    if (!$("ttModal").classList.contains("hidden")) openTimetableModal(true);
    if (!$("notesModal").classList.contains("hidden")) openNotesModal();
  }
}

let _hapticLabel = null;
function initHapticSwitch() {
  if (_hapticLabel || !document.body) return _hapticLabel;
  const wrap = document.createElement("div");
  wrap.id = "nctHapticWrap";
  wrap.setAttribute("aria-hidden", "true");
  wrap.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.001;overflow:hidden;pointer-events:none;z-index:-1;";
  const input = document.createElement("input");
  input.id = "nctHapticSwitch";
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
  const label = document.createElement("label");
  label.id = "nctHapticLabel";
  label.htmlFor = "nctHapticSwitch";
  label.setAttribute("aria-hidden", "true");
  wrap.appendChild(input);
  wrap.appendChild(label);
  document.body.appendChild(wrap);
  _hapticLabel = label;
  return _hapticLabel;
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHapticSwitch, { once: true });
} else {
  initHapticSwitch();
}

function triggerHaptic(ms = 12) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(Math.max(ms, 20));
      return;
    }
    const label = initHapticSwitch();
    if (label) label.click();
  } catch (e) {}
}
