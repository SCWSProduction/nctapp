// =========================================================================
// Binary Filter UI (Off / In-Service Only)
// =========================================================================
function applyFilterBtns() {
  const btns = [$("topFilterBtn"), $("stopNearbyFilterBtn")];
  btns.forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("active", onlyInService);
    btn.setAttribute("aria-pressed", String(onlyInService));
  });
}

function updateTopFilterVisibility() {
  const btn = $("topFilterBtn");
  if (!btn) return;
  const shouldShow = !currentRoute && activeTab === "home";
  btn.classList.toggle("is-hidden", !shouldShow);
}

function animateListFLIP(listEl, renderFn) {
  if (!listEl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    renderFn();
    return;
  }

  const getKey = (el) => {
    const swipeItem = el.closest(".fav-swipe-item");
    if (swipeItem && swipeItem.dataset.favId) return `fav:${swipeItem.dataset.favId}`;
    if (el.dataset.route) return `r:${el.dataset.route}|${el.dataset.dir || ""}`;
    if (el.classList.contains("fav-group-label")) return `g:${el.textContent}`;
    return null;
  };

  const getTarget = (el) => el.closest(".fav-swipe-item") || el;
  const oldTops = new Map();
  listEl.querySelectorAll(".route-card, .fav-group-label").forEach((el) => {
    const k = getKey(el);
    if (k) oldTops.set(k, getTarget(el).getBoundingClientRect().top);
  });

  listEl.classList.remove("animate-cards");
  renderFn();

  if (oldTops.size === 0) return;

  const toMove = [];
  const toFade = [];
  listEl.querySelectorAll(".route-card, .fav-group-label").forEach((el) => {
    const k = getKey(el);
    if (!k) return;
    const target = getTarget(el);
    if (oldTops.has(k)) {
      const dy = oldTops.get(k) - target.getBoundingClientRect().top;
      if (Math.abs(dy) >= 1) {
        target.style.transition = "none";
        target.style.transform = `translate3d(0, ${dy}px, 0)`;
        target.style.position = target.style.position || "relative";
        target.style.zIndex = dy > 0 ? "2" : "1";
        toMove.push(target);
      }
    } else {
      target.style.transition = "none";
      target.style.opacity = "0";
      target.style.transform = "scale(0.97)";
      toFade.push(target);
    }
  });

  if (toMove.length === 0 && toFade.length === 0) return;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      toMove.forEach((el) => {
        el.style.transition = "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "translate3d(0, 0, 0)";
      });
      toFade.forEach((el) => {
        el.style.transition = "opacity 0.22s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)";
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
      el.style.zIndex = "";
    });
  }, 340);
}

function toggleFilter() {
  onlyInService = !onlyInService;
  applyFilterBtns();
  if (!$("stopNearbyModal").classList.contains("hidden") && activeNearbyStop) {
    openStopNearbyModal(activeNearbyStop, false, true);
  }
  if (activeTab === "home") {
    const listEl = $("nearbyList");
    if (listEl) {
      animateListFLIP(listEl, renderNearbyList);
    } else {
      renderNearbyList();
    }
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

function isAlightingOnlyStop(dirObj, idx) {
  if (!dirObj || !Array.isArray(dirObj.stops)) return true;
  if (idx >= dirObj.stops.length - 1) return true;
  const s = dirObj.stops[idx];
  const zh = (s && s.name_zh) || "";
  const en = (s && s.name_en) || "";
  if (zh.includes("落客站") || /drop[\s-]*off|alighting/i.test(en)) return true;
  return false;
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
      if (isAlightingOnlyStop(dirObj, i)) continue;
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
    const etaRes = state.getStopETAs(bestIdx);
    if (requireService && !etaRes.hasOwnEta) return;
    const firstEta = etaRes.ownFirstEta || null;
    const candidate = {
      route: r,
      dirKey: dk,
      dirObj,
      stop: bestStop,
      stopIdx: bestIdx,
      score: bestScore,
      firstEta,
      ownFirstEta: etaRes.ownFirstEta || null,
      hasOwnEta: Boolean(etaRes.hasOwnEta),
      lastBusPassed: etaRes.lastBusPassed,
      noServiceToday: state.noServiceToday,
      serviceDaysKeys: state.serviceDaysKeys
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
  const stopFareLabel = fareText ? (lang === "zh" ? `此站：${fareText}` : `Fare: ${fareText}`) : "";

  let etaMainHtml = "";
  let etaSubHtml = "";
  if (e.firstEta) {
    const isNctCard = e.firstEta.op === "NCT" || (e.firstEta.op === "ALL" && hasOperator(r, "NCT"));
    const loadHtml = loadBadgeHtml(e.firstEta.load);
    const st = e.firstEta.status;
    const opChip = (!isNctCard && e.firstEta.op && e.firstEta.op !== "ALL")
      ? `<span class="eta-mini-op">${e.firstEta.op}</span>`
      : "";
    let statusChip = "";
    if (st === "scheduled") {
      statusChip = `<span class="eta-mini-status sched">${lang === "zh" ? "預定班次" : "Scheduled"}</span>`;
    } else if (isNctCard) {
      if (st === "delayed") statusChip = `<span class="eta-mini-status delayed">${lang === "zh" ? "延遲開出" : "Delayed"}</span>`;
      else if (st === "slow") statusChip = `<span class="eta-mini-status slow">${lang === "zh" ? "行車緩慢" : "Slow"}</span>`;
    }

    if (st === "interrupted") {
      etaMainHtml = `<div class="nearby-eta-main interrupted">${lang === "zh" ? "服務中斷" : "Interrupted"}</div>`;
    } else if (e.firstEta.diff <= 1) {
      const isFirst = e.stopIdx === 0 || (e.stop && e.stop.seq === 1);
      if (st === "scheduled") {
        etaMainHtml = `<div class="nearby-eta-main scheduled-now">${formatEtaNowLabel(isFirst)}</div>`;
        etaSubHtml = `<div class="nearby-eta-sub-row">${opChip}${statusChip}</div>`;
      } else if (st === "delayed") {
        etaMainHtml = `<div class="nearby-eta-main scheduled-now">${formatEtaNowLabel(isFirst)}</div>`;
        etaSubHtml = `<div class="nearby-eta-sub-row">${statusChip}<span class="nearby-eta-sub">${e.firstEta.arrTime}</span></div>`;
      } else {
        etaMainHtml = `<div class="nearby-eta-main arriving"><span class="live-pulse-dot" aria-hidden="true"></span>${formatEtaNowLabel(isFirst)}</div>`;
        const leftPart = statusChip || loadHtml || opChip;
        etaSubHtml = `<div class="nearby-eta-sub-row">${leftPart}<span class="nearby-eta-sub">${e.firstEta.arrTime}</span></div>`;
      }
    } else {
      etaMainHtml = `<div class="nearby-eta-main">${e.firstEta.diff} ${lang === "zh" ? "分鐘" : "min"}</div>`;
      if (st === "scheduled") {
        etaSubHtml = `<div class="nearby-eta-sub-row">${opChip}${statusChip}</div>`;
      } else {
        const leftPart = statusChip || loadHtml || opChip;
        etaSubHtml = `<div class="nearby-eta-sub-row">${leftPart}<span class="nearby-eta-sub">${e.firstEta.arrTime}</span></div>`;
      }
    }
  } else {
    const noEtaTitle = e.lastBusPassed
      ? (lang === "zh" ? "尾班車已過本站" : "Last bus has departed")
      : (e.noServiceToday
        ? formatNoServiceTodayMsg(e.serviceDaysKeys)
        : (lang === "zh" ? "暫時沒有預定班次" : "No scheduled departures"));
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
        if (isAlightingOnlyStop(dirObj, i)) continue;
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
      const etaRes = state.getStopETAs(bestIdx);
      if (applyServiceFilter && !etaRes.hasOwnEta) return;

      // List cards (Home / Stop Nearby) only show this route/variant's OWN next bus so special/main variants never spam duplicate ETAs
      const firstEta = etaRes.ownFirstEta || null;
      entries.push({
        route: r,
        routeOrder,
        dirKey: dk,
        dirObj,
        stop: bestStop,
        stopIdx: bestIdx,
        score: bestScore,
        firstEta,
        ownFirstEta: etaRes.ownFirstEta || null,
        hasOwnEta: Boolean(etaRes.hasOwnEta),
        lastBusPassed: etaRes.lastBusPassed,
        noServiceToday: state.noServiceToday,
        serviceDaysKeys: state.serviceDaysKeys
      });
    });
  });

  // Sort by: NCT always first -> proximity score tier -> soonest ETA -> actual operator/variant of that ETA (own before borrowed) -> own ETA -> natural route order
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
    const ownA = (a.firstEta && a.firstEta.isOwn) ? 0 : 1;
    const ownB = (b.firstEta && b.firstEta.isOwn) ? 0 : 1;
    if (ownA !== ownB) return ownA - ownB;
    const ownEtaA = a.ownFirstEta ? a.ownFirstEta.diff : 9999;
    const ownEtaB = b.ownFirstEta ? b.ownFirstEta.diff : 9999;
    if (ownEtaA !== ownEtaB) return ownEtaA - ownEtaB;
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
        ? `找不到「${mockLocation}」附近的路線，請點擊上方位置更改。`
        : `No nearby routes found for "${mockLocation}". Tap the location above to change.`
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

function wrapFavSwipeCard(rid, cardHtml) {
  const delLabel = lang === "zh" ? "移除" : "Remove";
  return `
    <div class="fav-swipe-item" data-fav-id="${rid}">
      <div class="fav-swipe-action">
        <button class="fav-delete-btn" type="button" aria-label="${delLabel}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          <span>${delLabel}</span>
        </button>
      </div>
      <div class="fav-swipe-content">${cardHtml}</div>
    </div>
  `;
}

function removeFavWithAnimation(item, rid) {
  if (!item || item.classList.contains("is-removing")) return;
  item.classList.add("is-removing");
  const content = item.querySelector(".fav-swipe-content");
  const h = item.getBoundingClientRect().height;
  item.style.height = `${h}px`;
  if (content) {
    content.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease";
    content.style.transform = "translateX(-105%)";
    content.style.opacity = "0";
  }
  requestAnimationFrame(() => {
    item.style.transition = "height 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, margin 0.22s ease";
    item.style.height = "0px";
    item.style.opacity = "0";
    item.style.marginTop = "-10px";
  });
  setTimeout(() => {
    const removedRoute = routes.find((r) => routeId(r) === rid);
    const routeLabel = removedRoute ? removedRoute.route : rid;
    favRoutes.delete(rid);
    localStorage.setItem("nct_favs", JSON.stringify([...favRoutes]));
    if (currentRoute && routeId(currentRoute) === rid) {
      $("favBtn").classList.remove("fav-on");
    }
    renderFavList();
    showGlassToast(
      lang === "zh" ? `已從收藏移除 ${routeLabel}` : `Removed ${routeLabel} from favorites`,
      lang === "zh" ? "復原" : "Undo",
      () => {
        favRoutes.add(rid);
        localStorage.setItem("nct_favs", JSON.stringify([...favRoutes]));
        if (currentRoute && routeId(currentRoute) === rid) {
          $("favBtn").classList.add("fav-on");
        }
        renderFavList();
      },
      4200
    );
  }, 230);
}

function bindFavSwipeHandlers(list) {
  const ACTION_W = 84;
  let openItem = null;
  let suppressClickUntil = 0;

  function closeItem(item) {
    if (!item) return;
    const content = item.querySelector(".fav-swipe-content");
    item.classList.remove("is-open", "is-full-delete", "is-swiping");
    if (content) {
      content.style.transition = "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)";
      content.style.transform = "translateX(0px)";
    }
    if (openItem === item) openItem = null;
  }

  list.querySelectorAll(".fav-swipe-item").forEach((item) => {
    const rid = item.dataset.favId;
    const content = item.querySelector(".fav-swipe-content");
    const card = item.querySelector(".route-card");
    const delBtn = item.querySelector(".fav-delete-btn");

    if (delBtn) {
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeFavWithAnimation(item, rid);
      });
    }

    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startOffset = 0;
    let currentX = 0;
    let locked = null;
    let dragging = false;

    content.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (item.classList.contains("is-removing")) return;
      if (openItem && openItem !== item) closeItem(openItem);
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startOffset = item.classList.contains("is-open") ? -ACTION_W : 0;
      currentX = startOffset;
      locked = null;
      dragging = false;
    });

    content.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          if (startOffset === 0 && dx > 0) {
            locked = "v";
            return;
          }
          locked = "h";
          dragging = true;
          item.classList.add("is-swiping");
          try { content.setPointerCapture(e.pointerId); } catch (_) {}
          content.style.transition = "none";
        } else {
          locked = "v";
          return;
        }
      }

      if (locked !== "h") return;
      const w = item.offsetWidth || 320;
      const nextX = Math.max(-w, Math.min(0, startOffset + dx));
      currentX = nextX;
      content.style.transform = `translateX(${nextX}px)`;
      const deleteThreshold = Math.max(ACTION_W * 1.9, w * 0.48);
      item.classList.toggle("is-full-delete", -nextX >= deleteThreshold);
    });

    const finishDrag = (e) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      if (!dragging) return;
      dragging = false;
      suppressClickUntil = Date.now() + 260;

      const w = item.offsetWidth || 320;
      const deleteThreshold = Math.max(ACTION_W * 1.9, w * 0.48);
      if (-currentX >= deleteThreshold) {
        removeFavWithAnimation(item, rid);
        return;
      }

      content.style.transition = "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)";
      item.classList.remove("is-full-delete");
      if (-currentX >= ACTION_W * 0.45) {
        item.classList.add("is-open");
        item.classList.remove("is-swiping");
        content.style.transform = `translateX(-${ACTION_W}px)`;
        openItem = item;
      } else {
        item.classList.remove("is-open", "is-swiping");
        content.style.transform = "translateX(0px)";
        if (openItem === item) openItem = null;
      }
    };

    content.addEventListener("pointerup", finishDrag);
    content.addEventListener("pointercancel", finishDrag);

    if (card) {
      card.addEventListener("click", (e) => {
        if (Date.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (item.classList.contains("is-open")) {
          closeItem(item);
          return;
        }
        if (openItem && openItem !== item) {
          closeItem(openItem);
          return;
        }
        const dir = card.dataset.dir || "y";
        const seq = parseInt(card.dataset.seq, 10) || 1;
        openRoute(card.dataset.route, card, dir, seq);
      });
    }
  });
}

function renderFavList() {
  const list = $("favList");
  const { matchedNames, anchorNode } = findNearbyMatches(mockLocation);
  const locDisplay = anchorNode
    ? (lang === "zh" ? anchorNode.name_zh : anchorNode.name_en)
    : mockLocation;
  $("favLocLabel").textContent = locDisplay || "";

  const filtered = routes.filter((r) => favRoutes.has(routeId(r)));

  if (filtered.length === 0) {
    const msg = lang === "zh"
      ? "尚未收藏任何路線，請進入路線後點選心形圖示加入。"
      : "No favorite routes yet. Open a route and tap the heart icon to add.";
    list.innerHTML = `<div class="empty-state">${msg}</div>`;
    return;
  }

  const gNctNear = [];
  const gOtherNear = [];
  const gNctFar = [];
  const gOtherFar = [];

  filtered.forEach((r) => {
    const isNct = hasOperator(r, "NCT");
    const near = findBestStopInRoute(r, matchedNames, false);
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
    if (etaA !== etaB) return etaA - etaB;
    const ownA = (a.firstEta && a.firstEta.isOwn) ? 0 : 1;
    const ownB = (b.firstEta && b.firstEta.isOwn) ? 0 : 1;
    if (ownA !== ownB) return ownA - ownB;
    const ownEtaA = a.ownFirstEta ? a.ownFirstEta.diff : 9999;
    const ownEtaB = b.ownFirstEta ? b.ownFirstEta.diff : 9999;
    if (ownEtaA !== ownEtaB) return ownEtaA - ownEtaB;
    return compareRouteNatural(a.route, b.route);
  });
  sortNear(gNctNear);
  sortNear(gOtherNear);

  const nearHtml = [...gNctNear, ...gOtherNear]
    .map((e) => wrapFavSwipeCard(routeId(e.route), buildNearbyEntryCard(e)))
    .join("");
  const farHtml = [...gNctFar, ...gOtherFar]
    .map((r) => wrapFavSwipeCard(routeId(r), buildStandardRouteCard(r)))
    .join("");

  const sections = [
    { label: lang === "zh" ? "附近路線" : "Nearby Routes", html: nearHtml },
    { label: lang === "zh" ? "其他路線" : "Other Routes", html: farHtml }
  ].filter((sec) => sec.html);

  list.innerHTML = sections
    .map((sec) => `<div class="fav-group-label">${sec.label}</div>${sec.html}`)
    .join("");

  bindFavSwipeHandlers(list);
  setupOverflowScroll();
}

function getSearchEligibleRoutes() {
  return routes;
}

function updateRouteKeypad(prefixUpper) {
  const keypad = $("routeKeypad");
  const alphaGrid = $("kpAlphaGrid");
  if (!keypad || !alphaGrid) return;

  const eligible = getSearchEligibleRoutes();
  const validDigits = new Set();
  const validLetters = new Set();
  const len = prefixUpper.length;

  eligible.forEach((r) => {
    const code = String(r.route).toUpperCase().replace(/\*+$/, "");
    if (!code.startsWith(prefixUpper)) return;
    if (code.length > len) {
      const nextCh = code[len];
      if (nextCh >= "0" && nextCh <= "9") validDigits.add(nextCh);
      else if (nextCh >= "A" && nextCh <= "Z") validLetters.add(nextCh);
    }
  });

  const setKeyDisabled = (el, dis) => {
    el.classList.toggle("is-disabled", dis);
    el.setAttribute("aria-disabled", dis ? "true" : "false");
    const sw = el.querySelector(".haptic-switch-overlay");
    if (sw) sw.disabled = dis;
  };

  keypad.querySelectorAll(".kp-num").forEach((btn) => {
    const k = btn.dataset.key;
    setKeyDisabled(btn, !validDigits.has(k));
  });

  keypad.querySelectorAll(".kp-fn").forEach((btn) => {
    setKeyDisabled(btn, len === 0);
  });

  const letters = [...validLetters].sort();
  alphaGrid.innerHTML = letters
    .map((ch) => `<div class="kp-key kp-alpha" role="button" tabindex="0" data-key="${ch}"><input class="haptic-switch-overlay" type="checkbox" switch aria-hidden="true" tabindex="-1" />${ch}</div>`)
    .join("");
}

function appendSearchChar(ch) {
  const inp = $("searchInput");
  if (!inp) return;
  const cur = inp.value.trim().toUpperCase();
  const next = cur + ch.toUpperCase();
  const eligible = getSearchEligibleRoutes();
  const hasMatch = eligible.some((r) => String(r.route).toUpperCase().replace(/\*+$/, "").startsWith(next));
  if (!hasMatch) return;
  inp.value = next;
  animateListFLIP($("searchList"), () => renderSearchList(true));
}

function renderSearchList(resetScroll = false) {
  const q = $("searchInput").value.trim().toUpperCase();
  const list = $("searchList");

  updateRouteKeypad(q);

  // Prefix matching (順打: e.g. 13C matches 13C, 3C does not match 13C), natural route order
  const filtered = getSearchEligibleRoutes()
    .filter((r) => {
      if (!q) return true;
      const code = String(r.route).toUpperCase().replace(/\*+$/, "");
      return code.startsWith(q);
    })
    .slice()
    .sort(compareRouteNatural);

  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state">${lang === "zh" ? "沒有符合條件的路線編號" : "No matching route numbers"}</div>`;
    if (activeTab === "search" && resetScroll && window.scrollY > 4) window.scrollTo(0, 0);
    return;
  }

  list.innerHTML = filtered.map(buildStandardRouteCard).join("");
  list.querySelectorAll(".route-card").forEach((el) => {
    el.addEventListener("click", () => {
      openRoute(el.dataset.route, el, "y", 1);
    });
  });
  if (activeTab === "search" && resetScroll && window.scrollY > 4) {
    window.scrollTo(0, 0);
  }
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

let searchDockHideTimer = null;

function showSearchDock() {
  const dock = $("bottomSearchDock");
  if (!dock) return;
  if (searchDockHideTimer) {
    clearTimeout(searchDockHideTimer);
    searchDockHideTimer = null;
  }
  dock.classList.remove("closing", "hidden");
  void dock.offsetWidth;
  requestAnimationFrame(() => {
    if (activeTab === "search") dock.classList.add("is-open");
  });
}

function hideSearchDock() {
  const dock = $("bottomSearchDock");
  if (!dock || dock.classList.contains("hidden")) return;
  if (searchDockHideTimer) {
    clearTimeout(searchDockHideTimer);
    searchDockHideTimer = null;
  }
  dock.classList.remove("is-open");
  dock.classList.add("closing");
  searchDockHideTimer = setTimeout(() => {
    searchDockHideTimer = null;
    if (activeTab !== "search") {
      dock.classList.add("hidden");
      dock.classList.remove("closing");
    }
  }, 190);
}

let prevTabBeforeSearch = "home";

function switchTab(tab, focusSearch = false) {
  if (!currentRoute && activeTab === tab) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (typeof returnToNavPlan !== "undefined" && returnToNavPlan) {
    returnToNavPlan = null;
    const ndm = $("navDetailModal");
    if (ndm) {
      ndm.classList.remove("behind-detail");
      ndm.classList.add("hidden");
    }
  }
  if (currentRoute) {
    currentRoute = null;
    $("detailView").classList.add("hidden");
    $("detailView").style.transition = "";
    $("detailView").style.transform = "";
    $("backBtn").classList.add("is-hidden");
  }
  if (tabScrollY[activeTab] !== undefined) {
    tabScrollY[activeTab] = window.scrollY;
  }
  if (tab === "search" && activeTab !== "search") {
    prevTabBeforeSearch = activeTab;
  }
  if (tab === "search") {
    const inp = $("searchInput");
    if (inp) inp.value = "";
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

  const pill = $("navPillIndicator");
  const tabIndex = { home: 0, fav: 1, nav: 2, notices: 3 };
  if (pill) {
    if (tabIndex[activeTab] !== undefined) {
      const prevIdx = pill.style.getPropertyValue("--tab-idx");
      const nextIdx = String(tabIndex[activeTab]);
      pill.style.setProperty("--tab-idx", nextIdx);
      pill.classList.remove("is-hidden");
      if (prevIdx !== "" && prevIdx !== nextIdx && !pill.classList.contains("is-dragging")) {
        pill.classList.add("is-moving");
        clearTimeout(pill._moveTimer);
        pill._moveTimer = setTimeout(() => pill.classList.remove("is-moving"), 280);
      }
    } else {
      pill.classList.add("is-hidden");
    }
  }

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === activeTab);
  });
  $("navSearchBtn").classList.toggle("active", activeTab === "search");
  updateTopFilterVisibility();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();

  renderActiveTab(true);
  if (activeTab === "search") {
    $("bottomNav").classList.add("hidden");
    showSearchDock();
    window.scrollTo(0, 0);
  } else {
    $("bottomNav").classList.remove("hidden");
    hideSearchDock();
    window.scrollTo(0, tabScrollY[activeTab] || 0);
  }
}
