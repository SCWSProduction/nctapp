// =========================================================================
// Modals: Options, Timetable, Notes
// =========================================================================
function syncBodyScrollLock() {
  const hasModal = Boolean(
    document.querySelector(".modal:not(.hidden), #optionsModal:not(.hidden)")
  );
  document.documentElement.classList.toggle("modal-open", hasModal);
  document.body.classList.toggle("modal-open", hasModal);
}

function openOptionsPopover() {
  $("optionsModal").classList.remove("hidden");
  $("menuBtn").setAttribute("aria-expanded", "true");
  syncBodyScrollLock();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
}

function closeOptionsPopover() {
  const opt = $("optionsModal");
  if (opt.classList.contains("hidden") || opt.classList.contains("closing")) return;
  $("menuBtn").setAttribute("aria-expanded", "false");
  opt.classList.add("closing");
  setTimeout(() => {
    opt.classList.add("hidden");
    opt.classList.remove("closing");
    syncBodyScrollLock();
    if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  }, 160);
}

function openLocModal() {
  $("locModalTitle").textContent = lang === "zh" ? "更改模擬位置" : "Change Location";
  const inp = $("mockLocInput");
  inp.value = mockLocation;
  $("clearLocBtn").classList.toggle("hidden", !mockLocation);
  $("locSuggestions").classList.add("hidden");
  $("locSuggestions").innerHTML = "";
  $("locModal").classList.remove("hidden");
  syncBodyScrollLock();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  // Focus synchronously inside user click gesture so iOS Safari opens the keyboard without jumping
  try {
    inp.focus({ preventScroll: true });
  } catch (_) {
    inp.focus();
  }
  try { inp.setSelectionRange(0, inp.value.length); } catch (_) {}
}

let glassToastTimer = null;
let glassToastHandler = null;

function hideGlassToast() {
  const toast = $("glassToast");
  if (!toast || toast.classList.contains("hidden")) return;
  if (glassToastTimer) {
    clearTimeout(glassToastTimer);
    glassToastTimer = null;
  }
  toast.classList.remove("is-visible");
  setTimeout(() => {
    if (!toast.classList.contains("is-visible")) {
      toast.classList.add("hidden");
    }
  }, 220);
}

function showGlassToast(message, actionLabel = "", onAction = null, durationMs = 3600) {
  const toast = $("glassToast");
  const textEl = $("glassToastText");
  const actionBtn = $("glassToastAction");
  if (!toast || !textEl || !actionBtn) return;

  if (glassToastTimer) {
    clearTimeout(glassToastTimer);
    glassToastTimer = null;
  }

  textEl.textContent = message;
  glassToastHandler = typeof onAction === "function" ? onAction : null;
  if (actionLabel && glassToastHandler) {
    actionBtn.textContent = actionLabel;
    actionBtn.classList.remove("hidden");
  } else {
    actionBtn.classList.add("hidden");
  }

  toast.classList.remove("hidden");
  requestAnimationFrame(() => toast.classList.add("is-visible"));

  glassToastTimer = setTimeout(() => {
    hideGlassToast();
  }, durationMs);
}

function applyMockLocation() {
  const val = $("mockLocInput").value.trim();
  if (val) {
    mockLocation = val;
    localStorage.setItem("nct_mock_loc", mockLocation);
    renderNearbyList();
    if (activeTab === "fav") renderFavList();
    updateNavOriginPlaceholder();
    showGlassToast(
      lang === "zh" ? `已切換位置：${mockLocation}` : `Location set to ${mockLocation}`,
      "",
      null,
      2200
    );
  }
  closeModal($("locModal"));
}

function applyRandomMockLocation() {
  const keys = [...stopIndex.keys()].filter((k) => k && k !== mockLocation);
  if (keys.length === 0) return;
  const picked = keys[Math.floor(Math.random() * keys.length)];
  $("mockLocInput").value = picked;
  applyMockLocation();
}

async function shareApp() {
  const shareUrl = (location.protocol === "http:" || location.protocol === "https:")
    ? location.href
    : "https://scwsproduction.github.io/nctapp/";
  const shareTitle = document.title || "NCT App";
  closeOptionsPopover();

  if (navigator.share) {
    try {
      await navigator.share({ title: shareTitle, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  let copied = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch (_) {}
  }
  if (!copied) {
    try {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (_) {}
  }

  showGlassToast(
    copied
      ? (lang === "zh" ? "已複製連結" : "Link copied")
      : (lang === "zh" ? "無法自動分享，請手動複製網址" : "Unable to share; please copy the URL"),
    "",
    null,
    2400
  );
}

function openTimetableModal(preserveDay = false) {
  if (!currentRoute) return;
  const dirObj = currentRoute[currentDir];
  $("swapBtn").classList.toggle("hidden", !currentRoute.z);
  $("favBtn").classList.toggle("fav-on", favRoutes.has(routeId(currentRoute)));
  $("ttModalTitle").textContent = lang === "zh" ? "時間表" : "Timetable";
  const keys = Object.keys(dirObj.departures || dirObj.headways || {});
  if (!preserveDay || !selectedDayKey || !keys.includes(selectedDayKey)) {
    selectedDayKey = getDefaultTimetableDayKey(currentRoute, dirObj) || keys[0];
  }
  renderTimetableBody(keys);
  $("ttModal").classList.remove("hidden");
  syncBodyScrollLock();
  if (!preserveDay) $("ttBody").scrollTop = 0;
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

  const originTerminus = (currentDir === "y" ? currentRoute.termini?.y : currentRoute.termini?.z) || {};
  const originName = (lang === "zh"
    ? (originTerminus.short_zh || originTerminus.full_zh)
    : (originTerminus.short_en || originTerminus.full_en)) ||
    (dirObj.stops?.[0] ? (lang === "zh" ? dirObj.stops[0].name_zh : dirObj.stops[0].name_en) : "");
  const depTitle = originName
    ? (lang === "zh" ? `由${originName}開出` : `From ${originName}`)
    : (lang === "zh" ? "由總站開出" : "From Terminus");

  const isNight = currentRoute.route.startsWith("N");
  const merged = [];
  if (dep) {
    Object.keys(dep).forEach((op) => {
      (dep[op] || []).forEach((t) => {
        const clean = String(t).replace(/†/g, "");
        const mins = parseHHMMToMins(clean, isNight);
        merged.push({ t, clean, mins: mins !== null ? mins : 0, op });
      });
    });
    merged.sort((a, b) => a.mins - b.mins);
  }

  let spanHtml = "";
  if (merged.length > 0) {
    // Detect a one-off >= 2-hour (120-min) service break (e.g. AM/PM split peaks),
    // while ignoring regular ultra-sparse routes (e.g. 08:00, 11:00, 14:00, 17:00) where big gaps happen multiple times
    const bigGapIndices = [];
    for (let i = 0; i < merged.length - 1; i++) {
      if (merged[i + 1].mins - merged[i].mins >= 120) {
        bigGapIndices.push(i);
      }
    }

    let firstStr = "";
    let lastStr = "";
    if (bigGapIndices.length === 1) {
      const splitIdx = bigGapIndices[0];
      firstStr = `${merged[0].clean}/${merged[splitIdx + 1].clean}`;
      lastStr = `${merged[splitIdx].clean}/${merged[merged.length - 1].clean}`;
    } else {
      firstStr = merged[0].clean;
      lastStr = merged[merged.length - 1].clean;
    }

    const spanLabel = lang === "zh"
      ? `首 ${firstStr} · 末 ${lastStr}`
      : (bigGapIndices.length === 1
        ? `${merged[0].clean}–${merged[bigGapIndices[0]].clean} / ${merged[bigGapIndices[0] + 1].clean}–${merged[merged.length - 1].clean}`
        : `${firstStr} – ${lastStr}`);
    spanHtml = `<span class="tt-span-sep">|</span><span class="tt-span-times">${spanLabel}</span>`;
  } else if (hw.length > 0) {
    // Fallback if a route only defines headways without departures
    const ranges = [];
    hw.forEach((item) => {
      const idx = item.lastIndexOf(":");
      const range = idx >= 0 ? item.slice(0, idx).trim() : item.trim();
      const m = range.match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/);
      if (m) {
        ranges.push({
          sStr: m[1],
          eStr: m[2],
          sMin: parseHHMMToMins(m[1], isNight) || 0,
          eMin: parseHHMMToMins(m[2], isNight) || 0
        });
      }
    });
    if (ranges.length > 0) {
      const bigGaps = [];
      for (let i = 0; i < ranges.length - 1; i++) {
        if (ranges[i + 1].sMin - ranges[i].eMin >= 120) bigGaps.push(i);
      }
      const firstStr = bigGaps.length === 1 ? `${ranges[0].sStr}/${ranges[bigGaps[0] + 1].sStr}` : ranges[0].sStr;
      const lastStr = bigGaps.length === 1 ? `${ranges[bigGaps[0]].eStr}/${ranges[ranges.length - 1].eStr}` : ranges[ranges.length - 1].eStr;
      const spanLabel = lang === "zh" ? `首 ${firstStr} · 末 ${lastStr}` : `${firstStr} – ${lastStr}`;
      spanHtml = `<span class="tt-span-sep">|</span><span class="tt-span-times">${spanLabel}</span>`;
    }
  }

  let html = `<div class="tt-section-title">${depTitle}${spanHtml}</div>`;
  if (hw.length > 0) {
    html += `<div class="tt-grid"><span class="tt-col-empty"></span><span class="tt-col-head">${lang === "zh" ? "班次（分鐘）" : "Headway (min)"}</span>` + hw.map((item) => {
      const idx = item.lastIndexOf(":");
      const range = idx >= 0 ? item.slice(0, idx).trim() : item;
      const freq = idx >= 0 ? item.slice(idx + 1).trim() : "";
      return `<span>${range}</span><strong>${freq}</strong>`;
    }).join("") + `</div>`;
  }

  if (dep) {
    const hasDagger = merged.some((x) => x.t.includes("†"));
    const daggerNote = hasDagger
      ? `<div class="tt-note">${lang === "zh" ? "註：† 班次經青山醫院。" : "Note: Departures marked † observe via Castle Peak Hospital."}</div>`
      : "";

    const disclaimerHtml = `<div class="tt-disclaimer">${
      lang === "zh"
        ? "以上班次時間基於歷史數據推算，僅供參考；實際服務或受路面情況影響，請提早候車。"
        : "Departure times are estimated from historical data for reference only. Actual services may vary; please arrive early."
    }</div>`;

    html += disclaimerHtml + `<div class="dep-group">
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
  $("notesModalTitle").textContent = lang === "zh" ? "乘客通告" : "Service Notes";
  const arr = (currentRoute.notes && currentRoute.notes[lang]) || [];
  $("notesBody").innerHTML = arr.map((n) => `<p>• ${n}</p>`).join("");
  $("notesModal").classList.remove("hidden");
  syncBodyScrollLock();
}

let activeJourneyIdx = null;
let activeNearbyStop = null;

function openJourneyModal(stopIdx, resetScroll = true) {
  if (!currentRoute) return;
  const dirObj = currentRoute[currentDir];
  const stops = dirObj?.stops || [];
  const boardStop = stops[stopIdx];
  if (!boardStop) return;
  activeJourneyIdx = stopIdx;

  const state = computeRouteState(currentRoute, currentDir, dirObj);
  const etaRes = state.getStopETAs(stopIdx);
  const firstEta = etaRes.etas.find((e) => e.status !== "interrupted") || etaRes.etas[0] || null;
  $("journeyModalTitle").textContent = lang === "zh" ? "預計車程" : "Est. Journey Time";

  const hasValidWait = firstEta && firstEta.status !== "interrupted";
  const waitMins = hasValidWait ? firstEta.diff : 0;

  let bannerHtml = "";
  if (!hasValidWait) {
    const bannerMsg = firstEta && firstEta.status === "interrupted"
      ? (lang === "zh" ? "下班車服務中斷，以下僅供參考純行車時間。" : "Next bus is interrupted; showing pure ride time only.")
      : (state.noServiceToday
        ? (lang === "zh"
          ? `${formatNoServiceTodayMsg(state.serviceDaysKeys)}，以下只顯示純行車時間。`
          : `${formatNoServiceTodayMsg(state.serviceDaysKeys)}; showing pure ride time only.`)
        : (lang === "zh" ? "暫時沒有預定班次，以下只顯示純行車時間。" : "No scheduled departures; showing pure ride time only."));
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
          ? `${formatEtaNowLabel(stopIdx === 0)} (${firstEta.arrTime})`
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

  $("journeyBody").innerHTML = `${bannerHtml}<div class="stops-list journey-timeline ${getRouteBadgeClass(currentRoute)}">${rowsHtml.join("")}</div>${emptyNotice}`;
  $("journeyModal").classList.remove("hidden");
  syncBodyScrollLock();
  if (resetScroll) $("journeyBody").scrollTop = 0;
  setupOverflowScroll();
}

function openStopNearbyModal(stop, resetScroll = true, useFlip = false) {
  if (!stop) return;
  activeNearbyStop = stop;
  const stopName = lang === "zh" ? stop.name_zh : (stop.name_en || stop.name_zh);
  $("stopNearbyModalTitle").textContent = `${lang === "zh" ? "鄰近路線" : "Nearby Routes"} — ${stopName}`;

  const body = $("stopNearbyBody");
  const renderList = () => {
    const { entries } = collectNearbyEntries(stop.name_zh, onlyInService);
    if (entries.length === 0) {
      body.innerHTML = `<div class="empty-state">${lang === "zh" ? "此站附近暫無符合條件的路線。" : "No nearby routes found for this stop."}</div>`;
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
    setupOverflowScroll();
  };

  const wasOpen = !$("stopNearbyModal").classList.contains("hidden");
  if (useFlip && wasOpen && typeof animateListFLIP === "function") {
    animateListFLIP(body, renderList);
  } else {
    renderList();
  }
  $("stopNearbyModal").classList.remove("hidden");
  syncBodyScrollLock();
  if (resetScroll) body.scrollTop = 0;
}

function openIosInstallModal() {
  $("iosInstallTitle").textContent = lang === "zh" ? "安裝 NCT App 至主畫面" : "Install NCT App";
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  $("iosInstallBody").innerHTML = isIos
    ? (lang === "zh"
      ? `
        <div class="ios-step-card"><span class="ios-step-num">1</span><span>點擊 Safari 底部工具列嘅「<strong>分享</strong>」按鈕（方框加向上箭咀）</span></div>
        <div class="ios-step-card"><span class="ios-step-num">2</span><span>向下滑動並點選「<strong>加入主畫面</strong>」，再按右上角「加入」即可</span></div>
      `
      : `
        <div class="ios-step-card"><span class="ios-step-num">1</span><span>Tap the <strong>Share</strong> button in Safari's bottom toolbar</span></div>
        <div class="ios-step-card"><span class="ios-step-num">2</span><span>Scroll down and tap <strong>Add to Home Screen</strong>, then tap Add</span></div>
      `)
    : (lang === "zh"
      ? `
        <div class="ios-step-card"><span class="ios-step-num">1</span><span>點擊瀏覽器選單（右上角或底部 <strong>⋮ / ⋯</strong>）</span></div>
        <div class="ios-step-card"><span class="ios-step-num">2</span><span>選擇「<strong>安裝應用程式</strong>」或「<strong>加入主畫面</strong>」即可</span></div>
      `
      : `
        <div class="ios-step-card"><span class="ios-step-num">1</span><span>Open your browser menu (<strong>⋮ / ⋯</strong>)</span></div>
        <div class="ios-step-card"><span class="ios-step-num">2</span><span>Select <strong>Install App</strong> or <strong>Add to Home Screen</strong></span></div>
      `);
  $("iosInstallModal").classList.remove("hidden");
  syncBodyScrollLock();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
}

function closeModal(modalEl) {
  if (modalEl.classList.contains("hidden") || modalEl.classList.contains("closing")) return;
  if (document.activeElement && modalEl.contains(document.activeElement)) {
    try { document.activeElement.blur(); } catch (_) {}
  }
  modalEl.classList.add("closing");
  setTimeout(() => {
    modalEl.classList.add("hidden");
    modalEl.classList.remove("closing");
    syncBodyScrollLock();
    if (modalEl.id === "navDetailModal" && $("navRefreshBtn") && !currentRoute) {
      $("navRefreshBtn").classList.remove("is-suppressed");
    }
    if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  }, 210);
}
