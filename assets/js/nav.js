// =========================================================================
// Tab 3: Point-to-Point Route Navigation Engine & UI
// =========================================================================
let navSort = "smart"; // "smart" | "fastest" | "cheapest"
let navActiveField = null; // "origin" | "dest"
let navLastPlans = [];
let returnToNavPlan = null;
let navRenderedOrigin = "";
let navRenderedDest = "";
let navRenderedSig = "";

function buildNavPlansSig(plans) {
  if (!Array.isArray(plans) || plans.length === 0) return "";
  return plans.map((p) => {
    const seqKey = p.legs.map((l, i) => {
      const opts = (p.legOptions && p.legOptions[i]) || [l];
      return opts.map((o) => `${routeId(o.route)}:${o.dirKey}`).join("/");
    }).join(">");
    return `${seqKey}|${p.hasService ? 1 : 0}|${p.totalMins}|${p.estArrTime || ""}`;
  }).join(";");
}

function checkNavHasUpdates() {
  if (!navRenderedDest) return;
  const refreshBtn = $("navRefreshBtn");
  if (!refreshBtn || !refreshBtn.classList.contains("hidden")) return;
  const { status, plans } = computeNavPlans(navRenderedOrigin, navRenderedDest);
  const nextSig = status === "ok" ? buildNavPlansSig(plans) : status;
  if (nextSig !== navRenderedSig) {
    refreshBtn.classList.remove("hidden");
  }
}

function parseFareNum(fareStr) {
  if (!fareStr) return 0;
  const m = String(fareStr).match(/[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}

function scoreToWalkMins(score) {
  if (score >= 95) return 0;
  if (score >= 86) return 2;
  if (score >= 78) return 3;
  return 4;
}

function updateNavOriginPlaceholder() {
  const { anchorNode } = findNearbyMatches(mockLocation);
  const locLabel = anchorNode
    ? (lang === "zh" ? anchorNode.name_zh : (anchorNode.name_en || anchorNode.name_zh))
    : mockLocation;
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

  const matches = searchStopSuggestions(q, 7);
  if (matches.length === 0 || (matches.length === 1 && (matches[0].name_zh.toLowerCase() === q || matches[0].name_en.toLowerCase() === q))) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }

  box.innerHTML = matches.map((node) => {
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
  if (oAnchor && dAnchor && oAnchor === dAnchor) {
    return { status: "too_close", plans: [] };
  }
  const isVeryNear = Boolean(
    (dAnchor && (oMatch.get(dAnchor) || 0) >= 80) ||
    (oAnchor && (dMatch.get(oAnchor) || 0) >= 80)
  );

  const walkTransferCache = new Map();
  function getWalkTransferStops(stopName) {
    if (!stopName) return [];
    if (!walkTransferCache.has(stopName)) {
      const m = findNearbyMatches(stopName).matchedNames;
      const list = [];
      for (const [other, sc] of m.entries()) {
        if (other !== stopName && sc >= 80) list.push(other);
      }
      walkTransferCache.set(stopName, list);
    }
    return walkTransferCache.get(stopName);
  }

  const stateCache = new Map();
  function getState(rd) {
    const key = `${routeId(rd.route)}|${rd.dirKey}`;
    if (!stateCache.has(key)) stateCache.set(key, computeRouteState(rd.route, rd.dirKey, rd.dirObj));
    return stateCache.get(key);
  }

  // Compute service time windows [firstDepMins, lastDepMins] per dayKey for a route direction
  const serviceWindowCache = new Map();
  function getDirServiceWindows(rd) {
    const key = `${routeId(rd.route)}|${rd.dirKey}`;
    if (serviceWindowCache.has(key)) return serviceWindowCache.get(key);
    const depObj = rd.dirObj && rd.dirObj.departures;
    const windows = [];
    if (depObj) {
      const isNight = rd.route.route.startsWith("N");
      Object.values(depObj).forEach((opMap) => {
        if (!opMap) return;
        let minM = Infinity;
        let maxM = -Infinity;
        Object.values(opMap).forEach((times) => {
          if (!Array.isArray(times)) return;
          for (const tStr of times) {
            const clean = String(tStr).replace(/†/g, "");
            const m = parseHHMMToMins(clean, isNight);
            if (m !== null) {
              if (m < minM) minM = m;
              if (m > maxM) maxM = m;
            }
          }
        });
        if (minM < Infinity && maxM > -Infinity) {
          windows.push([minM, maxM]);
        }
      });
    }
    serviceWindowCache.set(key, windows);
    return windows;
  }

  function areLegsTimeCompatible(legs, transferWalk) {
    if (!Array.isArray(legs) || legs.length <= 1) return true;
    const MAX_WAIT_SLACK = 25;
    for (let i = 0; i < legs.length - 1; i++) {
      const legA = legs[i];
      const legB = legs[i + 1];
      const winA = getDirServiceWindows({ route: legA.route, dirKey: legA.dirKey, dirObj: legA.dirObj });
      const winB = getDirServiceWindows({ route: legB.route, dirKey: legB.dirKey, dirObj: legB.dirObj });
      // Exclude unscheduled routes (e.g. X* event routes with no fixed departures) from transfers
      if (winA.length === 0 || winB.length === 0) return false;

      const alightOffA = (legA.state && legA.state.cumBase[legA.alightIdx]) || 0;
      const boardOffB = (legB.state && legB.state.cumBase[legB.boardIdx]) || 0;

      let overlaps = false;
      for (const [aMin, aMax] of winA) {
        const aStart = aMin + alightOffA + transferWalk;
        const aEnd = aMax + alightOffA + transferWalk;
        for (const [bMin, bMax] of winB) {
          const bStart = bMin + boardOffB;
          const bEnd = bMax + boardOffB;
          // Check across midnight wrap (-1440, 0, +1440)
          for (const shift of [-1440, 0, 1440]) {
            const bs = bStart + shift;
            const be = bEnd + shift;
            if (aStart <= be && aEnd + MAX_WAIT_SLACK >= bs) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) break;
        }
        if (overlaps) break;
      }
      if (!overlaps) return false;
    }
    return true;
  }

  const normStop = (s) => (typeof normalizeTagStopName === "function" ? normalizeTagStopName(s) : String(s || "").trim());
  const oNorm = normStop(oAnchor || originQuery);
  const dNorm = normStop(dAnchor || destQuery);

  const directRdSet = new Set();
  raptorRouteDirs.forEach((rd, rdIdx) => {
    const stops = rd.dirObj.stops;
    let firstO = Infinity;
    let lastD = -1;
    for (let i = 0; i < stops.length; i++) {
      const sn = stops[i].name_zh;
      if (!sn) continue;
      if (oMatch.has(sn) && i < stops.length - 1 && i < firstO) firstO = i;
      if (dMatch.has(sn) && i > firstO) lastD = i;
    }
    if (lastD > firstO) directRdSet.add(rdIdx);
  });

  function pickBoardableEta(etas, minWaitMins) {
    const valid = (etas || []).filter((e) => e.status !== "interrupted");
    if (valid.length === 0) return null;
    // Prefer catchable non-ghost bus (skip diff < minWaitMins and scheduled diff <= 1)
    const catchableLive = valid.find((e) => e.diff >= minWaitMins && !(e.status === "scheduled" && e.diff <= 1));
    if (catchableLive) return { eta: catchableLive, waitMins: Math.max(0, catchableLive.diff - minWaitMins), suspectedGhost: false };
    const catchableAny = valid.find((e) => e.diff >= minWaitMins);
    if (catchableAny) {
      return {
        eta: catchableAny,
        waitMins: Math.max(0, catchableAny.diff - minWaitMins),
        suspectedGhost: catchableAny.status === "scheduled" && catchableAny.diff <= 1
      };
    }
    // All listed buses arrive before user can walk to stop: keep route in-service with realistic wait fallback
    const last = valid[valid.length - 1];
    return {
      eta: last,
      waitMins: 5,
      suspectedGhost: last.status === "scheduled" && last.diff <= 1
    };
  }

  function runRaptor(liveOnly) {
    const bestPlansBySeq = new Map(); // seqKey -> plan
    const TRANSFER_WALK = 2;
    const MAX_ROUNDS = 3; // Round 1 = 0 transfer, Round 2 = 1 transfer, Round 3 = 2 transfers

    // Per-stop labels for current & next round: stopName -> { bestAny: label|null, bestNct: label|null }
    let prevLabels = new Map();

    function recordPlan(legs, walkO, walkD, totalMins, transferWalkTotal) {
      const firstBoardNorm = normStop(legs[0].boardStop.name_zh);
      const lastAlightNorm = normStop(legs[legs.length - 1].alightStop.name_zh);
      if (
        (lastAlightNorm && oNorm && lastAlightNorm === oNorm) ||
        (firstBoardNorm && dNorm && firstBoardNorm === dNorm) ||
        (firstBoardNorm && lastAlightNorm && firstBoardNorm === lastAlightNorm)
      ) return;
      if (legs.length > 1) {
        if (legs.some((l) => (l.alightIdx - l.boardIdx) <= 1)) return;
        if (legs.some((l) => directRdSet.has(l.rdIdx))) return;
      }
      const hasService = legs.every((l) => l.hasService);
      if (liveOnly && !hasService) return;
      if (!hasService && legs.length > 1 && !areLegsTimeCompatible(legs, TRANSFER_WALK)) return;
      const seqKey = legs.map((l) => `${routeId(l.route)}:${l.dirKey}`).join(">");
      const fare = Math.round(legs.reduce((s, l) => s + l.fare, 0) * 10) / 10;
      const nctCount = legs.filter((l) => hasOperator(l.route, "NCT")).length;
      const nctTier = nctCount === legs.length ? 0 : (nctCount > 0 ? 1 : 2);
      const estArrMins = hasService ? Math.round(legs[0].state.nowMins + totalMins) : null;
      const plan = {
        transfers: legs.length - 1,
        hasService,
        totalMins,
        walkO,
        walkD,
        originName: oAnchor || originQuery,
        destName: dAnchor || destQuery,
        walkMins: walkO + transferWalkTotal + walkD,
        transferWalk: TRANSFER_WALK,
        fare,
        nctTier,
        estArrTime: estArrMins !== null ? minsToHHMM(estArrMins) : "",
        legs
      };
      const prev = bestPlansBySeq.get(seqKey);
      if (
        !prev ||
        totalMins < prev.totalMins ||
        (totalMins === prev.totalMins && plan.walkMins < prev.walkMins)
      ) {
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
          const oScore = oMatch.get(sName);
          const walkO = scoreToWalkMins(oScore);
          const etaRes = state.getStopETAs(i);
          const picked = pickBoardableEta(etaRes.etas, walkO);
          const firstEta = picked ? picked.eta : null;
          const hasService = !!firstEta;
          if (!liveOnly || hasService) {
            const waitMins = picked ? picked.waitMins : 0;
            const boardCost = walkO + waitMins;
            const rideFromPrev = activeBoard ? Math.round(state.cumBase[i] - state.cumBase[activeBoard.boardIdx]) : 0;
            const prevArrAtI = activeBoard ? (activeBoard.boardCost + rideFromPrev) : Infinity;
            const shouldReplace =
              !activeBoard ||
              walkO < activeBoard.walkO ||
              boardCost < prevArrAtI ||
              (boardCost === prevArrAtI && walkO === activeBoard.walkO && oScore > activeBoard.oScore);
            if (shouldReplace) {
              activeBoard = {
                boardIdx: i,
                oScore,
                walkO,
                waitMins,
                firstEta,
                hasService,
                suspectedGhost: picked ? picked.suspectedGhost : false,
                isScheduledOnly: firstEta ? firstEta.status === "scheduled" : false,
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
            rdIdx,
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
            hasSuspectedGhost: activeBoard.suspectedGhost,
            isScheduledOnly: activeBoard.isScheduledOnly,
            fare: activeBoard.fare
          };

          if (dMatch.has(sName)) {
            const walkD = scoreToWalkMins(dMatch.get(sName));
            recordPlan([legObj], activeBoard.walkO, walkD, arrAtStop + walkD, 0);
          } else if (ride <= 45) {
            tryUpdateLabel(r1Labels, sName, {
              arrDiff: arrAtStop,
              walkO: activeBoard.walkO,
              transferWalkTotal: 0,
              allNct: rd.isNct,
              usedBases: [rd.base],
              legs: [legObj]
            });
          }
        }
      }
    }
    prevLabels = r1Labels;

    // ---- Rounds 2 & 3: 1-Transfer & 2-Transfer (same stop or cross-stop score >= 80) ----
    for (let round = 2; round <= MAX_ROUNDS; round++) {
      const nextLabels = new Map();
      const markedRDs = new Map(); // rdIdx -> earliest stopIdx

      for (const [stopName] of prevLabels.entries()) {
        const stopTargets = [stopName, ...getWalkTransferStops(stopName)];
        for (const tStop of stopTargets) {
          const list = raptorStopToRDs.get(tStop);
          if (!list) continue;
          for (const { rdIdx, stopIdx } of list) {
            const prev = markedRDs.get(rdIdx);
            if (prev === undefined || stopIdx < prev) markedRDs.set(rdIdx, stopIdx);
          }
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

          // Can we board from prevLabels at sName (or via cross-stop walk >= 80)?
          const transferSources = [];
          if (prevLabels.has(sName)) {
            transferSources.push({ bucket: prevLabels.get(sName), xWalk: TRANSFER_WALK, fromName: sName });
          }
          for (const nbName of getWalkTransferStops(sName)) {
            if (prevLabels.has(nbName)) {
              transferSources.push({ bucket: prevLabels.get(nbName), xWalk: 3, fromName: nbName });
            }
          }

          if (transferSources.length > 0 && i < stops.length - 1) {
            const etaRes = state.getStopETAs(i, { maxDiff: 120, includeAll: true });
            const allValid = (etaRes.allEtas || etaRes.etas || []).filter((e) => e.status !== "interrupted");
            const firstEta = allValid[0] || null;
            const hasService = !!firstEta;
            if (!liveOnly || hasService) {
              for (const src of transferSources) {
                const cands = [src.bucket.bestAny, src.bucket.bestNct].filter(Boolean);
                for (const pLabel of cands) {
                  if (pLabel.usedBases.includes(rd.base)) continue;
                  const arrTransfer = pLabel.arrDiff + src.xWalk;
                  let waitMins = 0;
                  let boardEta = null;
                  if (hasService) {
                    boardEta =
                      allValid.find((e) => e.diff >= arrTransfer && !(e.status === "scheduled" && e.diff <= 1)) ||
                      allValid.find((e) => e.diff >= arrTransfer) ||
                      null;
                    waitMins = boardEta ? (boardEta.diff - arrTransfer) : Math.max(3, Math.min(12, firstEta.diff));
                  }
                  const boardCost = arrTransfer + waitMins;
                  const candBoard = {
                    boardIdx: i,
                    parentLabel: pLabel,
                    waitMins,
                    xWalk: src.xWalk,
                    transferFromName: src.fromName,
                    firstEta,
                    boardEta,
                    hasService,
                    fare: parseFareNum(stops[i].fare || rd.route.full_fare),
                    boardCost
                  };
                  const shouldReplaceTransfer = (prev, cand) => {
                    if (!prev) return true;
                    const prevArr = prev.boardCost + Math.round(state.cumBase[i] - state.cumBase[prev.boardIdx]);
                    return cand.boardCost < prevArr || (cand.boardCost <= prevArr && cand.xWalk < prev.xWalk);
                  };
                  if (shouldReplaceTransfer(activeAny, candBoard)) {
                    activeAny = candBoard;
                  }
                  if (pLabel.allNct && rd.isNct && shouldReplaceTransfer(activeNct, candBoard)) {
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
              rdIdx,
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
              transferWalk: ab.xWalk,
              transferFromName: ab.transferFromName,
              firstEta: ab.firstEta,
              boardEta: ab.boardEta,
              hasService: ab.hasService,
              fare: ab.fare
            };
            const newLegs = [...ab.parentLabel.legs, legObj];
            const newXWalkTotal = (ab.parentLabel.transferWalkTotal || 0) + (ab.xWalk || TRANSFER_WALK);

            if (dMatch.has(sName)) {
              const walkD = scoreToWalkMins(dMatch.get(sName));
              recordPlan(newLegs, ab.parentLabel.walkO, walkD, arrAtStop + walkD, newXWalkTotal);
            } else if (round < MAX_ROUNDS && ride <= 45) {
              tryUpdateLabel(nextLabels, sName, {
                arrDiff: arrAtStop,
                walkO: ab.parentLabel.walkO,
                transferWalkTotal: newXWalkTotal,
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

  const fairScore = (p) => {
    const leg0 = p.legs[0];
    const ghostPenalty = leg0 && leg0.hasSuspectedGhost ? 8 : 0;
    const schedPenalty = leg0 && leg0.isScheduledOnly ? 1.5 : 0;
    return p.totalMins + p.transfers * 7 + p.fare * 0.4 + ghostPenalty + schedPenalty;
  };

  function canMergePlans(rep, cand) {
    if (rep.hasService !== cand.hasService) return false;
    if (rep.legs.length !== cand.legs.length) return false;
    if (navSort === "cheapest") {
      if (rep.fare !== cand.fare) return false;
    } else if (Math.abs(rep.fare - cand.fare) > 2.0) {
      return false;
    }
    for (let i = 0; i < rep.legs.length; i++) {
      const a = rep.legs[i];
      const b = cand.legs[i];
      if (a.boardStop.name_zh !== b.boardStop.name_zh) return false;
      if (a.alightStop.name_zh !== b.alightStop.name_zh) return false;
      if (hasOperator(a.route, "NCT") !== hasOperator(b.route, "NCT")) return false;
      if (navSort === "cheapest") {
        if (a.fare !== b.fare) return false;
      } else if (Math.abs(a.fare - b.fare) > 1.5) {
        return false;
      }
      if (Math.abs(a.rideMins - b.rideMins) > 4) return false;
    }
    return true;
  }

  function mergeEquivalentPlans(sortedPlans, limit) {
    const groups = [];
    for (const p of sortedPlans) {
      let target = null;
      for (const g of groups) {
        if (canMergePlans(g, p)) {
          target = g;
          break;
        }
      }
      if (!target) {
        if (groups.length >= limit) continue;
        const cloned = {
          ...p,
          minFare: p.fare,
          maxFare: p.fare,
          legOptions: p.legs.map((l) => [l])
        };
        groups.push(cloned);
      } else {
        target.minFare = Math.min(target.minFare, p.fare);
        target.maxFare = Math.max(target.maxFare, p.fare);
        for (let i = 0; i < p.legs.length; i++) {
          const candLeg = p.legs[i];
          const candKey = `${routeId(candLeg.route)}:${candLeg.dirKey}`;
          const opts = target.legOptions[i];
          if (!opts.some((o) => `${routeId(o.route)}:${o.dirKey}` === candKey)) {
            opts.push(candLeg);
          }
        }
      }
    }
    return groups;
  }

  function sortPlanGroup(arr, limit) {
    if (navSort === "fastest") {
      return arr.slice().sort((a, b) => {
        if (a.totalMins !== b.totalMins) return a.totalMins - b.totalMins;
        if (a.transfers !== b.transfers) return a.transfers - b.transfers;
        return a.fare - b.fare;
      }).slice(0, limit);
    }
    if (navSort === "cheapest") {
      return arr.slice().sort((a, b) => {
        if (a.fare !== b.fare) return a.fare - b.fare;
        if (a.totalMins !== b.totalMins) return a.totalMins - b.totalMins;
        return a.transfers - b.transfers;
      }).slice(0, limit);
    }
    // Fair Smart Sort: always try to surface at least 1 pure-NCT plan (even via transfer / longer ride), plus 1 more within +15 mins
    const byFair = arr.slice().sort((a, b) => fairScore(a) - fairScore(b));
    if (byFair.length <= 1) return byFair.slice(0, limit);
    const minTime = byFair.reduce((mn, p) => Math.min(mn, p.totalMins), Infinity);
    const pinned = [];
    const pinnedSet = new Set();

    const pureNctPool = byFair.filter((p) => p.nctTier === 0 && p.totalMins <= minTime * 2.5 + 25);
    const firstPureNct = pureNctPool.find((p) => p.transfers <= 1) || pureNctPool[0] || null;
    if (firstPureNct) {
      pinned.push(firstPureNct);
      pinnedSet.add(firstPureNct);
    }

    for (const p of byFair) {
      if (pinned.length >= 2) break;
      if (pinnedSet.has(p)) continue;
      if (p.nctTier === 0 && p.totalMins <= minTime + 15) {
        pinned.push(p);
        pinnedSet.add(p);
      }
    }
    if (pinned.length === 0) {
      for (const p of byFair) {
        if (pinned.length >= 1) break;
        if (p.nctTier === 1 && p.totalMins <= minTime + 15) {
          pinned.push(p);
          pinnedSet.add(p);
        }
      }
    }
    const rest = byFair.filter((p) => !pinnedSet.has(p));
    return [...pinned, ...rest].slice(0, limit);
  }

  // Sort generously first so fastest/best representative leads each group, then merge per-leg equivalents
  const outLive = mergeEquivalentPlans(sortPlanGroup(filteredLive, 45), 15);
  const outOff = mergeEquivalentPlans(sortPlanGroup(allRaw, 36), 12);

  const isExactDirectPlan = (p) => (
    p.transfers === 0 &&
    normStop(p.legs[0].boardStop.name_zh) === oNorm &&
    normStop(p.legs[0].alightStop.name_zh) === dNorm
  );

  // Short-distance search: if very near (score >= 80) or pure bus ride >= walking time, show hint + exact-stop direct buses if any
  const nearScore = Math.max(
    dAnchor ? (oMatch.get(dAnchor) || 0) : 0,
    oAnchor ? (dMatch.get(oAnchor) || 0) : 0
  );
  let needShortCheck = isVeryNear;
  if (!needShortCheck && nearScore > 0) {
    const directWalkMins = scoreToWalkMins(nearScore);
    const best = outLive[0] || outOff[0];
    const pureRide = best ? best.legs.reduce((s, l) => s + l.rideMins, 0) : Infinity;
    if (!best || pureRide >= directWalkMins) needShortCheck = true;
  }

  if (needShortCheck) {
    const exactDirect = [...outLive, ...outOff].filter(isExactDirectPlan);
    if (exactDirect.length === 0) {
      return { status: "too_close", plans: [] };
    }
    return { status: "ok", tooCloseHint: true, plans: exactDirect };
  }

  return { status: "ok", tooCloseHint: false, plans: [...outLive, ...outOff] };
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
  const refreshBtn = $("navRefreshBtn");

  if (!destVal) {
    sortBar.classList.add("hidden");
    if (refreshBtn) refreshBtn.classList.add("hidden");
    navLastPlans = [];
    navRenderedOrigin = "";
    navRenderedDest = "";
    navRenderedSig = "";
    resEl.innerHTML = `<div class="empty-state">${
      lang === "zh"
        ? "請輸入目的地車站（起點留空會自動使用目前位置）。"
        : "Enter destination stop (blank origin uses current location)."
    }</div>`;
    return;
  }

  const { status, plans, tooCloseHint } = computeNavPlans(originVal, destVal);
  navLastPlans = plans;

  if (status === "too_close") {
    sortBar.classList.add("hidden");
    if (refreshBtn) refreshBtn.classList.add("hidden");
    navRenderedOrigin = "";
    navRenderedDest = "";
    navRenderedSig = "";
    resEl.innerHTML = `<div class="empty-state">${
      lang === "zh"
        ? "起點同目的地相同或非常鄰近，步行即可到達。"
        : "Origin and destination are the same or very close — within walking distance."
    }</div>`;
    return;
  }

  if (status === "not_found" || plans.length === 0) {
    sortBar.classList.add("hidden");
    if (refreshBtn) refreshBtn.classList.add("hidden");
    navRenderedOrigin = "";
    navRenderedDest = "";
    navRenderedSig = "";
    resEl.innerHTML = `<div class="empty-state">${
      lang === "zh"
        ? "搵唔到相關路線，請嘗試輸入其他車站名稱或附近地標。"
        : "No matching routes found. Try another stop name or nearby landmark."
    }</div>`;
    return;
  }

  sortBar.classList.remove("hidden");
  // Freshly rendered: keep refresh button hidden until ETA/service actually changes
  if (refreshBtn) refreshBtn.classList.add("hidden");
  navRenderedOrigin = originVal;
  navRenderedDest = destVal;
  navRenderedSig = buildNavPlansSig(plans);
  function formatPlanFare(p) {
    if (p.maxFare !== undefined && p.minFare !== undefined && p.maxFare > p.minFare) {
      return `$${p.minFare.toFixed(1)}–$${p.maxFare.toFixed(1)}`;
    }
    return `$${p.fare.toFixed(1)}`;
  }

  function renderPlanCard(p, idx) {
    const isRec = idx === 0 && p.hasService;
    const badgesHtml = p.legs.map((leg, li) => {
      const opts = (p.legOptions && p.legOptions[li]) || [leg];
      const lead = opts[0];
      const leadBadge = `<span class="route-badge ${getRouteBadgeClass(lead.route)}">${lead.route.route}</span>`;
      const morePill = opts.length > 1
        ? `<span class="nav-more-pill" aria-label="${lang === "zh" ? "尚有其他路線" : "More routes"}">⋯</span>`
        : "";
      return `<span class="nav-leg-badge-group">${leadBadge}${morePill}</span>`;
    }).join(`<span class="nav-route-arrow">→</span>`);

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
            <div class="nav-plan-fare">${formatPlanFare(p)}</div>
          </div>
        </div>
        <div class="nav-plan-routes">${badgesHtml}</div>
        ${trackHtml}
        ${(typeof devMode !== "undefined" && devMode) ? `<div class="nav-dev-meta">DEV · walkO:${p.walkO} xWalk:${Math.max(0, p.walkMins - p.walkO - p.walkD)} walkD:${p.walkD} · tier:${p.nctTier} · ${p.totalMins}m</div>` : ""}
      </div>`;
  }

  const activeHtml = [];
  const offHtml = [];
  plans.forEach((p, idx) => {
    if (p.hasService) activeHtml.push(renderPlanCard(p, idx));
    else offHtml.push(renderPlanCard(p, idx));
  });

  let outHtml = tooCloseHint
    ? `<div class="inline-note journey-banner">${lang === "zh" ? "起點同目的地非常鄰近，步行即可到達；以下為直達路線參考。" : "Origin and destination are very close (walkable); direct buses shown for reference."}</div>`
    : "";
  outHtml += activeHtml.join("");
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

  const fareText = (plan.maxFare !== undefined && plan.minFare !== undefined && plan.maxFare > plan.minFare)
    ? `$${plan.minFare.toFixed(1)}–$${plan.maxFare.toFixed(1)}`
    : `$${plan.fare.toFixed(1)}`;
  const summaryHtml = `
    <div class="nav-detail-summary">
      <span>${plan.hasService
        ? (lang === "zh" ? `總預計 ~${plan.totalMins} 分鐘（${plan.estArrTime} 到達）` : `Total ~${plan.totalMins} min (Arr ${plan.estArrTime})`)
        : (lang === "zh" ? `純行車 ~${plan.totalMins} 分鐘` : `Ride ~${plan.totalMins} min`)}</span>
      <span>${fareText}</span>
    </div>`;

  const bannerHtml = !plan.hasService
    ? `<div class="inline-note journey-banner">${lang === "zh" ? "現時部分或全部路段暫無班次，以下只顯示純行車時間。" : "Some or all legs have no scheduled service right now; showing ride time only."}</div>`
    : "";

  const walkSvg = `<svg class="nav-walk-icon" viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><circle cx="13.5" cy="4" r="2"/><path d="M13.2 7.2c-.9-.2-1.9.2-2.4 1L8.5 11.8l-2.3-.7a1 1 0 0 0-.6 1.9l3 .9c.4.1.9 0 1.1-.4l1.1-1.7-.7 3.6-3.1 4.9a1 1 0 1 0 1.7 1.1l3.2-5 1.8 1.9.7 3.6a1 1 0 0 0 2-.4l-.8-4.1c-.1-.2-.2-.4-.3-.6l-2-2.1.7-3.4 1.6 1.4c.2.2.5.3.8.3h2.1a1 1 0 1 0 0-2h-1.7l-2.5-2.2c-.4-.4-.9-.6-1.4-.7z"/></svg>`;
  const firstBoardName = lang === "zh" ? firstLeg.boardStop.name_zh : (firstLeg.boardStop.name_en || firstLeg.boardStop.name_zh);
  const lastAlightName = lang === "zh" ? lastLeg.alightStop.name_zh : (lastLeg.alightStop.name_en || lastLeg.alightStop.name_zh);
  const walkOriginHtml = (plan.walkO && plan.walkO > 0)
    ? `<div class="nav-walk-bar">${walkSvg}<span>${lang === "zh" ? `步行至 ${firstBoardName}（約 ${plan.walkO} 分鐘）` : `Walk to ${firstBoardName} (~${plan.walkO} min)`}</span></div>`
    : "";
  const walkDestHtml = (plan.walkD && plan.walkD > 0)
    ? `<div class="nav-walk-bar">${walkSvg}<span>${lang === "zh" ? `由 ${lastAlightName} 步行至目的地（約 ${plan.walkD} 分鐘）` : `Walk from ${lastAlightName} to destination (~${plan.walkD} min)`}</span></div>`
    : "";

  let cumMinsFromStart = plan.walkO || 0;
  const legsHtml = plan.legs.map((leg, li) => {
    const r = leg.route;
    const destObj = leg.dirObj.dest || (leg.dirKey === "y" ? r.termini?.z : r.termini?.y) || {};
    const destShort = (lang === "zh" ? destObj.short_zh : destObj.short_en) || "";
    const stops = leg.dirObj.stops;
    const numStops = leg.alightIdx - leg.boardIdx;

    const bName = lang === "zh" ? leg.boardStop.name_zh : (leg.boardStop.name_en || leg.boardStop.name_zh);
    const aName = lang === "zh" ? leg.alightStop.name_zh : (leg.alightStop.name_en || leg.alightStop.name_zh);

    if (li > 0) cumMinsFromStart += (leg.transferWalk || plan.transferWalk || 2);
    const legArriveTransferCum = cumMinsFromStart;
    cumMinsFromStart += (leg.hasService ? leg.waitMins : 0);
    const legStartCum = cumMinsFromStart;
    cumMinsFromStart += leg.rideMins;

    let boardSub = lang === "zh" ? "暫無班次" : "No service";
    if (leg.hasService && leg.firstEta) {
      if (li === 0) {
        boardSub = leg.firstEta.diff <= 1
          ? `${formatEtaNowLabel(leg.boardStop && leg.boardStop.seq === 1)} (${leg.firstEta.arrTime})`
          : (lang === "zh" ? `預計 ${leg.firstEta.diff} 分鐘 (${leg.firstEta.arrTime})` : `Est. ${leg.firstEta.diff} min (${leg.firstEta.arrTime})`);
      } else {
        const boardTimeStr = (leg.boardEta && leg.boardEta.arrTime) || minsToHHMM(Math.round(leg.state.nowMins + legStartCum));
        boardSub = lang === "zh"
          ? `轉乘候車約 ${leg.waitMins} 分鐘 (${boardTimeStr})`
          : `Transfer wait ~${leg.waitMins} min (${boardTimeStr})`;
      }
    }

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

    let transferHtml = "";
    if (li < plan.legs.length - 1) {
      const nextLeg = plan.legs[li + 1];
      const nextBName = lang === "zh" ? nextLeg.boardStop.name_zh : (nextLeg.boardStop.name_en || nextLeg.boardStop.name_zh);
      const xWalk = nextLeg.transferWalk || plan.transferWalk || 2;
      const isCrossStop = nextLeg.boardStop.name_zh !== leg.alightStop.name_zh;
      const xMsg = isCrossStop
        ? (lang === "zh" ? `由 ${aName} 步行至 ${nextBName} 轉乘（約 ${xWalk} 分鐘）` : `Walk from ${aName} to ${nextBName} to transfer (~${xWalk} min)`)
        : (lang === "zh" ? `於 ${aName} 轉乘（步行約 ${xWalk} 分鐘）` : `Transfer at ${aName} (Walk ~${xWalk} min)`);
      transferHtml = `<div class="nav-transfer-bar">${walkSvg}<span>${xMsg}</span></div>`;
    }

    const alightSub = plan.hasService
      ? minsToHHMM(Math.round(leg.state.nowMins + cumMinsFromStart))
      : "";

    const opts = (plan.legOptions && plan.legOptions[li]) || [leg];
    const hasAlts = opts.length > 1;
    const headBadgesHtml = opts.map((o) =>
      `<span class="route-badge ${getRouteBadgeClass(o.route)}">${o.route.route}</span>`
    ).join(`<span class="nav-route-slash">/</span>`);
    const altListHtml = hasAlts
      ? `<div class="nav-leg-alt-list">${opts.map((o) => {
          const oDestObj = o.dirObj.dest || (o.dirKey === "y" ? o.route.termini?.z : o.route.termini?.y) || {};
          const oDestShort = (lang === "zh" ? oDestObj.short_zh : oDestObj.short_en) || "";
          let oEtaTxt = lang === "zh" ? "暫無班次" : "No service";
          if (o.hasService && o.firstEta) {
            if (li === 0) {
              oEtaTxt = o.firstEta.diff <= 1
                ? `${formatEtaNowLabel(o.boardStop && o.boardStop.seq === 1)} (${o.firstEta.arrTime})`
                : (lang === "zh" ? `約 ${o.firstEta.diff} 分鐘 (${o.firstEta.arrTime})` : `~${o.firstEta.diff} min (${o.firstEta.arrTime})`);
            } else {
              const oBoardTime = (o.boardEta && o.boardEta.arrTime) || minsToHHMM(Math.round(o.state.nowMins + legArriveTransferCum + o.waitMins));
              oEtaTxt = lang === "zh"
                ? `候車約 ${o.waitMins} 分鐘 (${oBoardTime})`
                : `Wait ~${o.waitMins} min (${oBoardTime})`;
            }
          }
          return `
            <div class="nav-leg-alt-row">
              <span class="route-badge sm ${getRouteBadgeClass(o.route)}">${o.route.route}</span>
              <span class="nav-leg-alt-info">${(lang === "zh" ? "往 " : "To ") + oDestShort} · $${o.fare.toFixed(1)} · ${oEtaTxt}</span>
              <button class="nav-leg-open-btn" type="button" data-open-route="${routeId(o.route)}" data-open-dir="${o.dirKey}" data-open-seq="${o.boardStop.seq}">${lang === "zh" ? "查看路線" : "View"}</button>
            </div>`;
        }).join("")}</div>`
      : "";

    return `
      <div class="nav-leg-card">
        <div class="nav-leg-head">
          <div class="nav-leg-head-left">
            ${headBadgesHtml}
            ${hasAlts ? "" : `<span class="nav-leg-dest">${(lang === "zh" ? "往 " : "To ") + destShort}</span>`}
          </div>
          ${hasAlts ? "" : `<button class="nav-leg-open-btn" type="button" data-open-route="${routeId(r)}" data-open-dir="${leg.dirKey}" data-open-seq="${leg.boardStop.seq}">${lang === "zh" ? "查看路線" : "View"}</button>`}
        </div>
        ${altListHtml}
        <div class="stops-list journey-timeline ${getRouteBadgeClass(r)}">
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
  body.innerHTML = summaryHtml + bannerHtml + walkOriginHtml + legsHtml + walkDestHtml;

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
      returnToNavPlan = plan;
      $("navDetailModal").classList.add("behind-detail");
      openRoute(btn.dataset.openRoute, null, btn.dataset.openDir, parseInt(btn.dataset.openSeq, 10) || 1);
    });
  });

  $("navDetailModal").classList.remove("hidden");
  $("navDetailBody").scrollTop = 0;
  if ($("navRefreshBtn")) $("navRefreshBtn").classList.add("is-suppressed");
  if (typeof syncBodyScrollLock === "function") syncBodyScrollLock();
  if (typeof syncPwaBarVisibility === "function") syncPwaBarVisibility();
  setupOverflowScroll();
}
