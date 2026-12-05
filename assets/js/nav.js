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
  if (!hasOperator(r, "NCT") && String(r.route).endsWith("*")) return;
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
          ? `${formatEtaNowLabel(leg.boardStop && leg.boardStop.seq === 1)} (${leg.firstEta.arrTime})`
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
  $("navDetailBody").scrollTop = 0;
  setupOverflowScroll();
}
