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
  const doScroll = () => {
    const row = document.querySelector(`#stopsList .stop-row[data-seq="${expandedSeq}"]`);
    if (!row) return;
    const targetTop = Math.max(0, row.offsetTop - Math.round((dv.clientHeight - row.offsetHeight) / 2));
    if (smooth) {
      dv.scrollTo({ top: targetTop, behavior: "smooth" });
    } else {
      dv.scrollTop = targetTop;
    }
  };
  if (smooth) requestAnimationFrame(doScroll);
  else doScroll();
}

let detailTransitionTimer = null;

function openRoute(routeNum, fromCardEl, dirKey = "y", seq = 1) {
  currentRoute = routes.find((r) => routeId(r) === routeNum);
  if (!currentRoute) return;
  if (tabScrollY[activeTab] !== undefined) tabScrollY[activeTab] = window.scrollY;
  currentDir = currentRoute[dirKey] ? dirKey : "y";
  expandedSeq = seq || 1;

  const dv = $("detailView");
  clearTimeout(detailTransitionTimer);

  $("backBtn").classList.remove("is-hidden");
  if ($("navRefreshBtn")) $("navRefreshBtn").classList.add("is-suppressed");
  updateTopFilterVisibility();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();

  renderDetail();

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    getActiveTabViewEl().classList.add("hidden");
    dv.classList.remove("hidden");
    dv.style.transition = "";
    dv.style.transform = "translate3d(0, 0, 0)";
    scrollToExpandedStop(false);
    return;
  }

  dv.style.transition = "none";
  dv.style.transform = "translate3d(100%, 0, 0)";
  dv.classList.remove("hidden");
  scrollToExpandedStop(false);
  void dv.offsetWidth;

  requestAnimationFrame(() => {
    if (!currentRoute) return;
    dv.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
    dv.style.transform = "translate3d(0, 0, 0)";
  });

  detailTransitionTimer = setTimeout(() => {
    dv.style.transition = "";
    if (currentRoute) getActiveTabViewEl().classList.add("hidden");
  }, 310);
}

function finishGoHome() {
  const dv = $("detailView");
  currentRoute = null;
  dv.classList.add("hidden");
  dv.style.transition = "";
  dv.style.transform = "";
  $("backBtn").classList.add("is-hidden");
  updateTopFilterVisibility();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  getActiveTabViewEl().classList.remove("hidden");
  window.scrollTo(0, tabScrollY[activeTab] || 0);
  if (activeTab === "nav" && typeof returnToNavPlan !== "undefined" && returnToNavPlan) {
    returnToNavPlan = null;
    $("navDetailModal").classList.remove("behind-detail");
  }
  if ($("navRefreshBtn") && $("navDetailModal").classList.contains("hidden")) {
    $("navRefreshBtn").classList.remove("is-suppressed");
  }
}

function goHome(fromSwipe = false) {
  if (!currentRoute) return;
  const dv = $("detailView");
  clearTimeout(detailTransitionTimer);
  $("backBtn").classList.add("is-hidden");
  updateTopFilterVisibility();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  getActiveTabViewEl().classList.remove("hidden");
  window.scrollTo(0, tabScrollY[activeTab] || 0);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finishGoHome();
    return;
  }

  dv.style.transition = fromSwipe
    ? "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)"
    : "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)";
  dv.style.transform = "translate3d(100%, 0, 0)";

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
        (!$("navDetailModal").classList.contains("hidden") && !$("navDetailModal").classList.contains("behind-detail")) ||
        !$("iosInstallModal").classList.contains("hidden") ||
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
      dv.style.transform = `translate3d(${lastDx}px, 0, 0)`;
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
      dv.style.transform = "translate3d(0, 0, 0)";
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
          if (typeof syncBodyScrollLock === "function") syncBodyScrollLock();
          if (modal.id === "navDetailModal" && $("navRefreshBtn") && !currentRoute) {
            $("navRefreshBtn").classList.remove("is-suppressed");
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
  if (status === "delayed") {
    const delayedPill = `<span class="status-pill delayed">${lang === "zh" ? "延遲開出" : "Delayed"}</span>`;
    const varPill = vText ? `<span class="status-pill sched">（${vText}）</span>` : "";
    return delayedPill + varPill;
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

  const devBar = $("devRouteBar");
  if (devBar) {
    if (typeof devMode !== "undefined" && devMode && typeof getRouteDemandProfile === "function") {
      const prof = getRouteDemandProfile(currentRoute);
      const typePart = prof.type === "hub"
        ? `hub(fill:${prof.fillDir || "-"})`
        : prof.type === "commuter"
          ? `commuter(out:${prof.outDir || "y"})`
          : prof.type;
      const opsList = normalizeOps(currentRoute.operators);
      const traitParts = [];
      opsList.forEach((op) => {
        if (typeof getTripTraits === "function") {
          const tr = [...getTripTraits(currentRoute, op)];
          if (tr.length > 0) traitParts.push(`${op}:${tr.join("+")}`);
        }
      });
      const cutPart = state.cutDeps && state.cutDeps.length > 0
        ? ` · cut:[${state.cutDeps.slice(0, 8).join(", ")}${state.cutDeps.length > 8 ? "..." : ""}]`
        : "";
      devBar.textContent = `DEV · type:${typePart}${traitParts.length ? ` · ${traitParts.join(" | ")}` : ""}${cutPart}`;
      devBar.classList.remove("hidden");
    } else {
      devBar.classList.add("hidden");
    }
  }

  function buildLeftActionsHtml(idx) {
    const isLastStop = idx >= dirObj.stops.length - 1;
    const journeyBtnHtml = isLastStop ? "" : `
        <button class="stop-left-btn" type="button" data-action="journey" data-idx="${idx}" title="${lang === "zh" ? "預計車程" : "Est. Journey Time"}" aria-label="${lang === "zh" ? "預計車程" : "Est. Journey Time"}">
          <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
        </button>`;
    return `
      <div class="stop-left-actions">
        ${journeyBtnHtml}
        <button class="stop-left-btn" type="button" data-action="nearby" data-idx="${idx}" title="${lang === "zh" ? "鄰近路線" : "Nearby Routes"}" aria-label="${lang === "zh" ? "鄰近路線" : "Nearby Routes"}">
          <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        </button>
      </div>`;
  }

  function buildBusIconHtml(busList) {
    if (!Array.isArray(busList) || busList.length === 0) return "";
    const rank = (b) => {
      if (b.isRg) return 6;
      if (b.isLastBus) return 5;
      if (b.colorState === "slow") return 4;
      if (b.colorState === "normal") return 3;
      if (b.colorState === "non-nct") return 2;
      return 1;
    };
    const primary = busList.slice().sort((a, b) => rank(b) - rank(a))[0];
    const busCount = busList.length;

    const viewingSpecial = String(currentRoute.route).endsWith("*");
    let tagText = "";
    let tagCls = "reg";
    if (primary.isLastBus) {
      tagText = lang === "zh" ? "尾班" : "Last";
      tagCls = "lastbus";
    } else if (!viewingSpecial) {
      // Viewing main route: only label non-self special departures (e.g. 11K CPH or partner * special)
      const isOtherSpecial = primary.variant === "cph" ||
        primary.variant === "special" ||
        (primary.partnerRoute && String(primary.partnerRoute.route).endsWith("*"));
      if (isOtherSpecial) {
        tagText = lang === "zh" ? "特班" : "Special";
        tagCls = "special";
      }
    } else {
      // Viewing special route (*): only label non-self departures (e.g. main route regular bus -> 常規/Normal)
      const isOtherRegular = primary.variant === "reg" ||
        (primary.partnerRoute && !String(primary.partnerRoute.route).endsWith("*"));
      const isOtherSiblingSpecial = primary.partnerRoute && String(primary.partnerRoute.route).endsWith("*");
      if (isOtherRegular) {
        tagText = lang === "zh" ? "常規" : "Normal";
        tagCls = "reg";
      } else if (isOtherSiblingSpecial) {
        tagText = lang === "zh" ? "特班" : "Special";
        tagCls = "special";
      }
    }

    // Double-decker bus inline SVG (or RG Easter Egg icon)
    const busSvg = primary.isRg
      ? `<img class="bus-icon-rg" src="assets/rg.png" alt="RG" />`
      : `<svg class="bus-icon-svg state-${primary.colorState}" viewBox="0 0 24 24" width="22" height="24" fill="currentColor" aria-hidden="true"><rect x="2.1" y="10.8" width="1.3" height="2.8" rx="0.6"/><rect x="20.6" y="10.8" width="1.3" height="2.8" rx="0.6"/><path fill-rule="evenodd" clip-rule="evenodd" d="M6.5 1.5h11A2.5 2.5 0 0 1 20 4v14a1.5 1.5 0 0 1-1.5 1.5H18V21a1.25 1.25 0 0 1-2.5 0v-1.5h-7V21A1.25 1.25 0 0 1 6 21v-1.5h-.5A1.5 1.5 0 0 1 4 18V4a2.5 2.5 0 0 1 2.5-2.5zm.3 2.7a.8.8 0 0 0-.8.8v3.2a.8.8 0 0 0 .8.8h10.4a.8.8 0 0 0 .8-.8V5a.8.8 0 0 0-.8-.8H6.8zm0 6.4a.8.8 0 0 0-.8.8v3.1a.8.8 0 0 0 .8.8h10.4a.8.8 0 0 0 .8-.8v-3.1a.8.8 0 0 0-.8-.8H6.8zm.4 5.7a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm9.6 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>`;

    return `<div class="bus-wrap"><div class="bus-icon-box">${busSvg}${busCount > 1 ? `<span class="bus-count state-${primary.colorState}">${busCount}</span>` : ""}</div>${tagText ? `<span class="bus-tag ${tagCls}">${tagText}</span>` : ""}</div>`;
  }

  function buildEtaPanelHtml(idx) {
    const etaRes = state.getStopETAs(idx);
    const etas = etaRes.etas;
    const emptyMsg = etaRes.lastBusPassed
      ? (lang === "zh" ? "尾班車已過本站" : "Last bus has departed")
      : (state.noServiceToday
        ? formatNoServiceTodayMsg(state.serviceDaysKeys)
        : (lang === "zh" ? "暫時沒有預定班次" : "No scheduled departures"));

    return `<div class="eta-panel">${
      etas.length > 0
        ? etas.map((e) => {
            const isLiveNow = e.diff <= 1 && e.status !== "scheduled";
            const atPlace = lang === "zh"
              ? (e.breakStopZh ? ` @${e.breakStopZh}` : "")
              : (e.breakStopEn ? ` @${e.breakStopEn}` : "");
            return `
            <div class="eta-item">
              <div class="eta-left">
                ${e.status === "interrupted"
                  ? `<span class="eta-min interrupted">${(lang === "zh" ? "服務中斷" : "Interrupted") + atPlace}</span>`
                  : `<span class="eta-min ${isLiveNow ? "arriving" : ""}">${
                      e.diff <= 1
                        ? `${isLiveNow ? '<span class="live-pulse-dot" aria-hidden="true"></span>' : ""}${formatEtaNowLabel(idx === 0)}`
                        : `${e.diff} ${lang === "zh" ? "分鐘" : "min"}`
                    }</span>
                     <span class="eta-time">${e.arrTime}</span>`
                }
              </div>
              <div class="eta-right">
                ${(typeof devMode !== "undefined" && devMode) ? (() => {
                  const kMap = { rg: "RG", ghost: "GHOST", breakdown: "BD", turtle: "TURTLE", superSlow: "TURTLE", jam: "JAM", jamHeavy: "JAM", fast: "FAST", superFast: "FAST" };
                  const dTag = e.isSpam ? "SPAM" : (kMap[e.debugKind] || "");
                  return dTag ? `<span class="dev-pill">${dTag}</span>` : "";
                })() : ""}
                ${e.isLastBus ? `<span class="status-pill lastbus">${lang === "zh" ? "尾班車" : "Last Bus"}</span>` : ""}
                ${statusBadgeHtml(e.status, e.variant)}
                ${loadBadgeHtml(e.load)}
                ${e.op === "ALL" ? "" : `<span class="op-tag ${e.op === "NCT" ? "nct" : "pib"}">${e.op}</span>`}
              </div>
            </div>`;
          }).join("")
        : `<div class="eta-empty">${emptyMsg}</div>`
    }</div>`;
  }

  function bindStopLeftBtns(container) {
    container.querySelectorAll(".stop-left-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.idx, 10);
        if (Number.isNaN(idx)) return;
        if (btn.dataset.action === "journey") openJourneyModal(idx);
        else if (btn.dataset.action === "nearby") openStopNearbyModal(dirObj.stops[idx]);
      });
    });
  }

  const stopsEl = $("stopsList");
  const keepSwapping = stopsEl.classList.contains("is-swapping");
  stopsEl.className = `stops-list ${getRouteBadgeClass(currentRoute)}${keepSwapping ? " is-swapping" : ""}`;
  stopsEl.innerHTML = dirObj.stops.map((s, idx) => {
    const isExpanded = s.seq === expandedSeq;
    const busList = state.busDetailsAtStop[idx] || [];
    const busColHtml = `<div class="bus-col">${isExpanded ? buildLeftActionsHtml(idx) : buildBusIconHtml(busList)}</div>`;
    const panelHtml = isExpanded ? buildEtaPanelHtml(idx) : "";

    const baseName = lang === "zh"
      ? (s.name_zh || s.name_en || `#${s.seq}`)
      : (s.name_en || s.name_zh || `#${s.seq}`);
    const roadName = lang === "zh" ? s.road : (s.road_en || s.road);
    const stopTitle = roadName && lang === "zh"
      ? `${baseName}，${roadName}`
      : (roadName && lang === "en" ? `${baseName}, ${roadName}` : baseName);

    const tagList = (!isNctRoute && !(typeof devMode !== "undefined" && devMode))
      ? []
      : (lang === "zh"
        ? (Array.isArray(s.tags) ? s.tags.slice(0, 3) : [])
        : (Array.isArray(s.tags_en) ? s.tags_en.slice(0, 3) : []));
    const tagsHtml = tagList.map((t) => `<span class="stop-tag">${t}</span>`).join("");

    return `
      <div class="stop-row ${isExpanded ? "active" : ""}" data-seq="${s.seq}" data-idx="${idx}">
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
          <div class="eta-accordion"><div class="eta-accordion-inner">${panelHtml}</div></div>
        </div>
      </div>
    `;
  }).join("");

  bindStopLeftBtns(stopsEl);

  stopsEl.querySelectorAll(".stop-row").forEach((el) => {
    el.addEventListener("click", () => {
      const seq = parseInt(el.dataset.seq, 10);
      const idx = parseInt(el.dataset.idx, 10);
      const prevSeq = expandedSeq;
      expandedSeq = prevSeq === seq ? null : seq;

      // Collapse previously active row smoothly
      if (prevSeq !== null && prevSeq !== seq) {
        const prevRow = stopsEl.querySelector(`.stop-row[data-seq="${prevSeq}"]`);
        if (prevRow) {
          const prevIdx = parseInt(prevRow.dataset.idx, 10);
          prevRow.classList.remove("active");
          const prevBusCol = prevRow.querySelector(".bus-col");
          if (prevBusCol) prevBusCol.innerHTML = buildBusIconHtml(state.busDetailsAtStop[prevIdx] || []);
        }
      }

      if (expandedSeq === seq) {
        const inner = el.querySelector(".eta-accordion-inner");
        if (inner) inner.innerHTML = buildEtaPanelHtml(idx);
        const busCol = el.querySelector(".bus-col");
        if (busCol) {
          busCol.innerHTML = buildLeftActionsHtml(idx);
          bindStopLeftBtns(busCol);
        }
        requestAnimationFrame(() => el.classList.add("active"));
      } else {
        el.classList.remove("active");
        const busCol = el.querySelector(".bus-col");
        if (busCol) busCol.innerHTML = buildBusIconHtml(state.busDetailsAtStop[idx] || []);
      }
    });
  });
  setupOverflowScroll();
}

function setupOverflowScroll() {
  requestAnimationFrame(() => {
    const mode = typeof overflowMode !== "undefined" ? overflowMode : "scroll";
    document.querySelectorAll(".scroll-x").forEach((el) => {
      const inner = el.querySelector(".scroll-inner");
      const firstCopy = el.querySelector(".scroll-copy");
      if (!inner || !firstCopy) return;
      while (inner.children.length > 1) inner.removeChild(inner.lastChild);
      el.classList.remove("is-overflow", "is-fit");
      el.style.removeProperty("--fit-scale");

      const availW = el.clientWidth;
      const contentW = firstCopy.scrollWidth;
      const overflow = contentW - availW;
      if (overflow > 4 && availW > 0) {
        if (mode === "fit") {
          const ratio = Math.max(0.55, availW / contentW);
          el.style.setProperty("--fit-scale", ratio.toFixed(3));
          el.classList.add("is-fit");
        } else {
          const clone = firstCopy.cloneNode(true);
          inner.appendChild(clone);
          const dur = Math.max(7, Math.min(18, Math.round(contentW / 28)));
          el.style.setProperty("--scroll-dur", `${dur}s`);
          el.classList.add("is-overflow");
        }
      }
    });
  });
}
