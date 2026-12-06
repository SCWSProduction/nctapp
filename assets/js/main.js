// =========================================================================
// Event Listeners
// =========================================================================
$("backBtn").addEventListener("click", () => goHome(false));

document.querySelectorAll(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});
$("navSearchBtn").addEventListener("click", () => switchTab("search", true));

$("searchInput").addEventListener("input", () => {
  animateListFLIP($("searchList"), () => renderSearchList(true));
});
$("exitSearchBtn").addEventListener("click", () => {
  switchTab(prevTabBeforeSearch || "home");
});

$("routeKeypad").addEventListener("click", (e) => {
  const btn = e.target.closest(".kp-key");
  if (!btn || btn.classList.contains("is-disabled")) return;
  const action = btn.dataset.action;
  if (action === "clear") {
    triggerHaptic([28, 30, 28]);
    $("searchInput").value = "";
    animateListFLIP($("searchList"), () => renderSearchList(true));
  } else if (action === "backspace") {
    triggerHaptic(36);
    const inp = $("searchInput");
    inp.value = inp.value.slice(0, -1);
    animateListFLIP($("searchList"), () => renderSearchList(true));
  } else if (btn.dataset.key) {
    triggerHaptic(15);
    appendSearchChar(btn.dataset.key);
  }
});

// Desktop physical keyboard support on Search Tab
document.addEventListener("keydown", (e) => {
  if (activeTab !== "search" || currentRoute) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$("optionsModal").classList.contains("hidden") || !$("locModal").classList.contains("hidden")) return;
  const activeEl = document.activeElement;
  if (activeEl && activeEl !== $("searchInput") && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) return;

  if (e.key === "Backspace") {
    e.preventDefault();
    const inp = $("searchInput");
    if (inp.value.length > 0) {
      inp.value = inp.value.slice(0, -1);
      animateListFLIP($("searchList"), () => renderSearchList(true));
    }
  } else if (e.key === "Escape") {
    if ($("searchInput").value.length > 0) {
      e.preventDefault();
      $("searchInput").value = "";
      animateListFLIP($("searchList"), () => renderSearchList(true));
    }
  } else if (/^[0-9a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    appendSearchChar(e.key);
  }
});

$("topFilterBtn").addEventListener("click", toggleFilter);
$("stopNearbyFilterBtn").addEventListener("click", toggleFilter);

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

$("optFontNormal").addEventListener("click", () => { fontSizeMode = "normal"; applyDisplayPrefs(); });
$("optFontLarge").addEventListener("click", () => { fontSizeMode = "large"; applyDisplayPrefs(); });
$("optOverflowScroll").addEventListener("click", () => { overflowMode = "scroll"; applyDisplayPrefs(); });
$("optOverflowFit").addEventListener("click", () => { overflowMode = "fit"; applyDisplayPrefs(); });

$("optTimeHk").addEventListener("click", () => {
  timeZoneMode = "hk";
  mockTimeMode = "live";
  mockTimeAnchorMs = null;
  applyTimePrefs(true);
});
$("optTimeLocal").addEventListener("click", () => {
  timeZoneMode = "local";
  mockTimeMode = "live";
  mockTimeAnchorMs = null;
  applyTimePrefs(true);
});
$("optTimeCustom").addEventListener("click", () => {
  mockTimeMode = "custom";
  const inp = $("mockDateTimeInput");
  const curVal = (inp && inp.value) || mockTimeInputVal || formatDateTimeLocalValue(getNowGMT8());
  if (inp) inp.value = curVal;
  mockTimeInputVal = curVal;
  const parsed = new Date(curVal);
  mockTimeAnchorMs = Number.isNaN(parsed.getTime()) ? getNowGMT8().getTime() : parsed.getTime();
  mockTimeSetAtMs = Date.now();
  applyTimePrefs(true);
});
$("mockDateTimeInput").addEventListener("change", () => {
  const val = $("mockDateTimeInput").value;
  if (!val) return;
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return;
  mockTimeMode = "custom";
  mockTimeInputVal = val;
  mockTimeAnchorMs = parsed.getTime();
  mockTimeSetAtMs = Date.now();
  applyTimePrefs(true);
});
$("resetMockTimeBtn").addEventListener("click", () => {
  mockTimeMode = "live";
  mockTimeAnchorMs = null;
  applyTimePrefs(true);
});

$("glassToastAction").addEventListener("click", () => {
  const fn = glassToastHandler;
  hideGlassToast();
  if (typeof fn === "function") fn();
});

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
$("homeLocBtn").addEventListener("click", openLocModal);
$("favLocBtn").addEventListener("click", openLocModal);
$("closeLocModalBtn").addEventListener("click", () => closeModal($("locModal")));
$("applyLocBtn").addEventListener("click", applyMockLocation);
if ($("randomLocBtn")) $("randomLocBtn").addEventListener("click", () => { triggerHaptic(22); applyRandomMockLocation(); });
if ($("optShareBtn")) $("optShareBtn").addEventListener("click", shareApp);
if ($("exitDevModeBtn")) {
  $("exitDevModeBtn").addEventListener("click", () => {
    devMode = false;
    localStorage.setItem("nct_dev_mode", "0");
    updateDevModeBanner();
    renderActiveTab();
    if (currentRoute) renderDetail();
  });
}
if ($("optVersionMeta")) {
  let _verTapCount = 0;
  let _verTapTimer = null;
  $("optVersionMeta").addEventListener("click", () => {
    _verTapCount++;
    clearTimeout(_verTapTimer);
    if (_verTapCount >= 5) {
      _verTapCount = 0;
      devMode = !devMode;
      localStorage.setItem("nct_dev_mode", devMode ? "1" : "0");
      triggerHaptic([25, 30, 25]);
      updateDevModeBanner();
      if (typeof showGlassToast === "function") {
        showGlassToast(
          lang === "zh"
            ? (devMode ? "已開啟開發人員模式" : "已關閉開發人員模式")
            : (devMode ? "Developer Mode Enabled" : "Developer Mode Disabled"),
          null, null, 2400
        );
      }
      renderActiveTab();
      if (currentRoute) renderDetail();
    } else {
      _verTapTimer = setTimeout(() => { _verTapCount = 0; }, 2200);
    }
  });
}
if ($("navRefreshBtn")) {
  $("navRefreshBtn").addEventListener("click", () => {
    triggerHaptic(18);
    const btn = $("navRefreshBtn");
    btn.classList.remove("is-spinning");
    void btn.offsetWidth;
    btn.classList.add("is-spinning");
    setTimeout(() => btn.classList.remove("is-spinning"), 420);
    renderNavView();
  });
}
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
  triggerHaptic(22);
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
  triggerHaptic(22);
  $("swapBtn").classList.remove("flip");
  void $("swapBtn").offsetWidth;
  $("swapBtn").classList.add("flip");

  const prevDirKey = currentDir;
  const nextDirKey = prevDirKey === "y" ? "z" : "y";
  const nextSeq = findOppositeStop(currentRoute, prevDirKey, expandedSeq);
  currentDir = nextDirKey;
  expandedSeq = nextSeq;
  const swapBtn = $("swapBtn");
  const stopsListEl = $("stopsList");
  swapBtn.classList.remove("is-spinning");
  void swapBtn.offsetWidth;
  swapBtn.classList.add("is-spinning");
  renderDetail();
  stopsListEl.classList.remove("is-swapping");
  void stopsListEl.offsetWidth;
  stopsListEl.classList.add("is-swapping");
  scrollToExpandedStop(true);
});

$("ttBtn").addEventListener("click", () => openTimetableModal(false));
$("notesBtn").addEventListener("click", openNotesModal);
$("closeTtBtn").addEventListener("click", () => closeModal($("ttModal")));
$("closeNotesBtn").addEventListener("click", () => closeModal($("notesModal")));
$("closeJourneyBtn").addEventListener("click", () => closeModal($("journeyModal")));
$("closeStopNearbyBtn").addEventListener("click", () => closeModal($("stopNearbyModal")));
$("closeNavDetailBtn").addEventListener("click", () => closeModal($("navDetailModal")));
$("closeIosInstallBtn").addEventListener("click", () => closeModal($("iosInstallModal")));
document.querySelectorAll(".modal-backdrop").forEach((b) => {
  b.addEventListener("click", () => {
    closeModal($("ttModal"));
    closeModal($("notesModal"));
    closeModal($("journeyModal"));
    closeModal($("stopNearbyModal"));
    closeModal($("navDetailModal"));
    closeModal($("locModal"));
    closeModal($("iosInstallModal"));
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
  triggerHaptic(22);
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
    if (navSort !== btn.dataset.sort) triggerHaptic(15);
    navSort = btn.dataset.sort;
    const ind = $("navSortIndicator");
    if (ind) ind.style.setProperty("--sort-idx", String(sortIdxMap[navSort] ?? 0));
    document.querySelectorAll(".nav-sort-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderNavView();
  });
});

// PWA Install Prompt (shows on every page load/refresh when not in Standalone mode; hidden on Search & Detail)
let syncPwaBarVisibility = () => {};
(function initPwaInstallPrompt() {
  const isStandalone = () =>
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;

  const bar = $("pwaInstallBar");
  const installBtn = $("pwaInstallBtn");
  const closeBtn = $("pwaCloseBtn");
  if (!bar || !installBtn || !closeBtn) return;

  let deferredPrompt = null;
  let dismissedThisLoad = false;
  let readyToShow = false;

  function isAllowedPage() {
    if (currentRoute) return false;
    if (document.querySelector(".modal:not(.hidden)")) return false;
    return activeTab === "home" || activeTab === "fav" || activeTab === "nav" || activeTab === "notices";
  }

  function hideBar() {
    bar.classList.remove("is-visible");
    setTimeout(() => {
      if (!bar.classList.contains("is-visible")) bar.classList.add("hidden");
    }, 240);
  }

  function showBar() {
    if (isStandalone() || dismissedThisLoad || !isAllowedPage()) {
      hideBar();
      return;
    }
    bar.classList.remove("hidden");
    requestAnimationFrame(() => bar.classList.add("is-visible"));
  }

  syncPwaBarVisibility = () => {
    if (!readyToShow) return;
    if (isStandalone() || dismissedThisLoad || !isAllowedPage()) {
      hideBar();
    } else {
      showBar();
    }
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (readyToShow) syncPwaBarVisibility();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    dismissedThisLoad = true;
    hideBar();
  });

  installBtn.addEventListener("click", async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === "accepted") {
          dismissedThisLoad = true;
          hideBar();
        }
      } catch (_) {
        openIosInstallModal();
      }
    } else {
      openIosInstallModal();
    }
  });

  closeBtn.addEventListener("click", () => {
    dismissedThisLoad = true;
    hideBar();
  });

  if (!isStandalone()) {
    setTimeout(() => {
      readyToShow = true;
      syncPwaBarVisibility();
    }, 900);
  }
})();

// Liquid Glass Interactive Physics: Capsule Drag (follows finger + pops out) & Bar Elastic Deformation
(function initHorizontalSegmentSwipes() {
  function rubberBand(val, min, max, factor = 0.25) {
    if (val < min) return min - Math.tanh((min - val) * 1.4) * factor;
    if (val > max) return max + Math.tanh((val - max) * 1.4) * factor;
    return val;
  }

  function bindCapsuleDrag(container, itemSelector, indicatorEl, cssVar) {
    if (!container || !indicatorEl) return;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let activeIdx = -1;
    let items = [];
    let barRect = null;
    let padLeft = 0;
    let stepWidth = 0;
    let currentIdxFloat = 0;
    let moved = false;
    let suppressNativeClickUntil = 0;
    let isSyntheticClick = false;

    function idxFromClientX(clientX) {
      const raw = (clientX - barRect.left - padLeft - stepWidth * 0.5) / stepWidth;
      return rubberBand(raw, 0, items.length - 1, 0.22);
    }

    container.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      items = [...container.querySelectorAll(itemSelector)].filter((el) => el.offsetParent !== null);
      if (items.length < 2) return;

      activeIdx = items.findIndex((el) => el.classList.contains("active"));
      if (activeIdx < 0) activeIdx = 0;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      barRect = container.getBoundingClientRect();
      const cs = getComputedStyle(container);
      padLeft = parseFloat(cs.paddingLeft) || 4;
      const indRect = indicatorEl.getBoundingClientRect();
      stepWidth = indRect.width > 0 ? indRect.width : ((barRect.width - padLeft * 2) / items.length);
      moved = false;
      currentIdxFloat = activeIdx;
    });

    container.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointerId || !barRect) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        moved = true;
        indicatorEl.classList.remove("is-hidden");
        indicatorEl.classList.add("is-dragging");
        indicatorEl.style.transition = "none";
        try { container.setPointerCapture(e.pointerId); } catch (_) {}
      }

      // Pill continuously tracks finger horizontally
      currentIdxFloat = idxFromClientX(e.clientX);
      indicatorEl.style.setProperty(cssVar, currentIdxFloat.toFixed(4));

      // Full-screen progressive elastic bar deformation (subtle near bar, builds up across full screen)
      const screenH = Math.max(500, window.innerHeight || 750);
      const screenW = Math.max(320, window.innerWidth || 400);
      const ny = dy / (screenH * 0.75);
      const nx = dx / (screenW * 0.85);
      const pullY = Math.tanh(ny) * 5.5;
      const pullX = Math.tanh(nx) * 4;
      const vertStretch = Math.tanh(Math.abs(ny)) * 0.065;
      const edgeOver = currentIdxFloat < 0 ? -currentIdxFloat : (currentIdxFloat > items.length - 1 ? currentIdxFloat - (items.length - 1) : 0);
      const horizStretch = Math.min(0.045, edgeOver * 0.14);

      const barSx = 1 - vertStretch * 0.42 + horizStretch;
      const barSy = 1 + vertStretch - horizStretch * 0.42;
      container.style.transition = "none";
      container.style.transform = `translate3d(${pullX.toFixed(2)}px, ${pullY.toFixed(2)}px, 0) scale(${barSx.toFixed(4)}, ${barSy.toFixed(4)})`;
    });

    function endDrag(e) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;

      const wasMoved = moved;
      const targetIdx = Math.max(0, Math.min(items.length - 1, Math.round(currentIdxFloat)));
      indicatorEl.classList.remove("is-dragging");
      indicatorEl.style.transition = "";
      container.style.transition = "transform 0.32s cubic-bezier(0.22, 1.12, 0.36, 1)";
      container.style.transform = "";

      if (wasMoved) {
        suppressNativeClickUntil = Date.now() + 260;
        indicatorEl.style.setProperty(cssVar, String(targetIdx));
        if (items[targetIdx] && (targetIdx !== activeIdx || !items[targetIdx].classList.contains("active"))) {
          isSyntheticClick = true;
          try { items[targetIdx].click(); } finally { isSyntheticClick = false; }
        }
      }

      activeIdx = -1;
      barRect = null;
      moved = false;
    }

    container.addEventListener("pointerup", endDrag);
    container.addEventListener("pointercancel", endDrag);

    container.addEventListener("click", (e) => {
      if (isSyntheticClick) return;
      if (Date.now() < suppressNativeClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Subtle pop pulse on tap
      const btn = e.target.closest(itemSelector);
      if (btn && !indicatorEl.classList.contains("is-dragging")) {
        indicatorEl.classList.add("is-moving");
        clearTimeout(indicatorEl._moveTimer);
        indicatorEl._moveTimer = setTimeout(() => indicatorEl.classList.remove("is-moving"), 260);
      }
    }, true);
  }

  function bindSwipe(container, itemSelector) {
    if (!container) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;

    container.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    container.addEventListener("touchend", (e) => {
      if (!tracking) return;
      tracking = false;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) < 28 || Math.abs(dx) < Math.abs(dy) * 1.25) return;

      const items = [...container.querySelectorAll(itemSelector)].filter((el) => el.offsetParent !== null);
      if (items.length < 2) return;
      const activeIdx = items.findIndex((el) => el.classList.contains("active"));
      if (activeIdx < 0) return;

      const nextIdx = dx > 0
        ? Math.min(items.length - 1, activeIdx + 1)
        : Math.max(0, activeIdx - 1);
      if (nextIdx !== activeIdx) items[nextIdx].click();
    }, { passive: true });

    container.addEventListener("touchcancel", () => { tracking = false; }, { passive: true });
  }

  bindCapsuleDrag(document.querySelector(".liquid-pill-bar"), ".nav-tab", $("navPillIndicator"), "--tab-idx");
  document.querySelectorAll("#optionsModal .glass-segment").forEach((seg) => {
    const ind = seg.querySelector(".seg-indicator");
    bindCapsuleDrag(seg, ".seg-btn", ind, "--seg-idx");
  });
  bindCapsuleDrag($("navSortBar"), ".nav-sort-btn", $("navSortIndicator"), "--sort-idx");
  bindSwipe($("ttDayTabs"), ".day-tab");
})();

// Elastic Liquid Deformation for Circular Glass Buttons (all directions)
(function initLiquidCircleButtons() {
  let activeBtn = null;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let captured = false;

  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const btn = e.target.closest(".glass-circle-btn, .liquid-search-orb");
    if (!btn || btn.classList.contains("is-hidden")) return;
    activeBtn = btn;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    captured = false;
    btn.style.transition = "transform 0.12s cubic-bezier(0.22, 1, 0.36, 1)";
    btn.style.transform = "scale(1.03)";
  });

  document.addEventListener("pointermove", (e) => {
    if (!activeBtn || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!captured && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      captured = true;
      try { activeBtn.setPointerCapture(e.pointerId); } catch (_) {}
    }
    if (!captured) return;
    const refSpan = Math.max(360, Math.min(window.innerWidth || 400, window.innerHeight || 750) * 0.85);
    const nx = dx / refSpan;
    const ny = dy / refSpan;
    const tx = Math.tanh(nx) * 9.5;
    const ty = Math.tanh(ny) * 9.5;
    const absNx = Math.abs(nx);
    const absNy = Math.abs(ny);
    const sx = 1.02 + Math.tanh(absNx) * 0.18 - Math.tanh(absNy) * 0.085;
    const sy = 1.02 + Math.tanh(absNy) * 0.18 - Math.tanh(absNx) * 0.085;
    activeBtn.style.transition = "none";
    activeBtn.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  });

  function releaseCircle(e) {
    if (!activeBtn || e.pointerId !== pointerId) return;
    const btn = activeBtn;
    activeBtn = null;
    pointerId = null;
    captured = false;
    btn.style.transition = "transform 0.3s cubic-bezier(0.22, 1.12, 0.36, 1)";
    btn.style.transform = "";
    setTimeout(() => {
      if (btn && btn !== activeBtn) btn.style.transition = "";
    }, 320);
  }

  document.addEventListener("pointerup", releaseCircle);
  document.addEventListener("pointercancel", releaseCircle);
})();

// Mobile Virtual Keyboard Viewport Handler (Allow free scrolling while keeping search bar docked above keyboard)
(function initMobileKeyboardViewport() {
  const searchInput = $("searchInput");
  if (searchInput) {
    searchInput.addEventListener("focus", () => {
      if (activeTab === "search") {
        window.scrollTo(0, 0);
      }
    });
  }

  if (!window.visualViewport) return;
  const vv = window.visualViewport;
  let wasKbOpen = false;
  const syncViewport = () => {
    const kbHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    const isKbOpen = kbHeight > 100 && document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA");
    document.documentElement.classList.toggle("keyboard-open", Boolean(isKbOpen));
    document.documentElement.style.setProperty("--kb-offset", `${Math.round(kbHeight)}px`);
    document.documentElement.style.setProperty("--vv-height", `${Math.round(vv.height)}px`);
    // Only reset scroll ONCE when keyboard first opens; never fight manual user scrolling
    if (isKbOpen && !wasKbOpen && activeTab === "search" && document.activeElement === searchInput) {
      window.scrollTo(0, 0);
    }
    wasKbOpen = Boolean(isKbOpen);
  };
  vv.addEventListener("resize", syncViewport);
  vv.addEventListener("scroll", syncViewport);
  document.addEventListener("focusin", () => setTimeout(syncViewport, 50));
  document.addEventListener("focusout", () => setTimeout(syncViewport, 80));
})();

// Prevent background page scroll when dragging over modal backdrops or bottom search numpad
(function initOverlayTouchScrollLock() {
  document.querySelectorAll(".modal-backdrop, .options-backdrop").forEach((el) => {
    el.addEventListener("touchmove", (e) => {
      e.preventDefault();
    }, { passive: false });
  });
  const dock = $("bottomSearchDock");
  if (dock) {
    dock.addEventListener("touchmove", (e) => {
      const alphaGrid = e.target.closest && e.target.closest(".kp-alpha-grid");
      if (alphaGrid && alphaGrid.scrollHeight > alphaGrid.clientHeight) return;
      e.preventDefault();
    }, { passive: false });
  }
})();

// iOS Safari PWA / Standalone Cache Auto-Update Guard (avoids stale HTML + new CSS/JS mismatch)
(function initPwaVersionGuard() {
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  const curVer = document.documentElement.getAttribute("data-app-version") || "";
  if (!curVer) return;
  const checkUpdate = () => {
    fetch(`./index.html?_=${Date.now()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.text() : ""))
      .then((html) => {
        const m = html && html.match(/data-app-version="([^"]+)"/);
        if (m && m[1] && m[1] !== curVer) {
          const reloadKey = `nct_reloaded_${m[1]}`;
          if (!sessionStorage.getItem(reloadKey)) {
            sessionStorage.setItem(reloadKey, "1");
            window.location.reload();
          }
        }
      })
      .catch(() => {});
  };
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) checkUpdate();
  });
  checkUpdate();
})();

// Init & auto-ticking ETA + live bus icon position
applyTheme();
applyDisplayPrefs();
applyTimePrefs(false);
applyFilterBtns();
updateTopFilterVisibility();
applyLang();

// Dismiss cold-launch Splash Screen smoothly
(function dismissSplash() {
  const splash = $("appSplash");
  if (!splash) return;
  setTimeout(() => {
    splash.classList.add("is-done");
    setTimeout(() => {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
    }, 380);
  }, 360);
})();

function getCurrentBusSig() {
  if (!currentRoute || !currentRoute[currentDir]) return "";
  const st = computeRouteState(currentRoute, currentDir, currentRoute[currentDir]);
  return Object.entries(st.busDetailsAtStop || {})
    .map(([k, arr]) => `${k}:${arr.map((b) => `${b.colorState}${b.isLastBus ? "L" : ""}`).join("+")}`)
    .join(",");
}

const LIVE_REFRESH_MS = 15000;
let lastMinute = getNowGMT8().getMinutes();
let lastBusSig = getCurrentBusSig();
let lastLiveRefreshAt = Date.now();
let tickCount = 0;

function refreshLiveUI(force = false) {
  const nowMs = Date.now();
  const curMin = getNowGMT8().getMinutes();
  const minChanged = curMin !== lastMinute;
  const intervalDue = (nowMs - lastLiveRefreshAt) >= LIVE_REFRESH_MS;
  const busSig = currentRoute ? getCurrentBusSig() : "";
  const busChanged = currentRoute && busSig !== lastBusSig;
  if (!force && !minChanged && !busChanged && !intervalDue) return;

  lastMinute = curMin;
  lastBusSig = busSig;
  if (force || minChanged || intervalDue) {
    lastLiveRefreshAt = nowMs;
    updateMockTimeBanner();
    updateDevModeBanner();
  }

  if (currentRoute) {
    renderDetail();
    if (force || minChanged || intervalDue) {
      if (!$("journeyModal").classList.contains("hidden") && activeJourneyIdx !== null) {
        openJourneyModal(activeJourneyIdx, false);
      }
      if (!$("stopNearbyModal").classList.contains("hidden") && activeNearbyStop) {
        openStopNearbyModal(activeNearbyStop, false, true);
      }
    }
  } else if (force || minChanged || intervalDue) {
    if (activeTab === "home") {
      animateListFLIP($("nearbyList"), renderNearbyList);
    } else if (activeTab === "fav") {
      const favList = $("favList");
      const hasActiveSwipe = favList && favList.querySelector(".fav-swipe-item.is-swiping, .fav-swipe-item.is-open");
      if (force || !hasActiveSwipe) {
        animateListFLIP(favList, renderFavList);
      }
    } else if (activeTab === "nav") {
      // Do not auto-rerender nav tab; only reveal the floating Refresh button if plans/ETAs changed
      if (typeof checkNavHasUpdates === "function") checkNavHasUpdates();
    } else if (activeTab === "search" && force) {
      renderSearchList(false);
    }
  }
}

setInterval(() => {
  tickCount++;
  const curMin = getNowGMT8().getMinutes();
  if (curMin !== lastMinute || tickCount % 4 === 0) {
    refreshLiveUI(false);
  }
}, 1000);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refreshLiveUI(true);
  }
});
