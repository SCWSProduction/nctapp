// =========================================================================
// GMT+8 Time & Simulated ETA Engine
// =========================================================================
function getNowGMT8() {
  if (typeof mockTimeMode !== "undefined" && mockTimeMode === "custom" && mockTimeAnchorMs !== null) {
    const elapsed = Math.max(0, Date.now() - mockTimeSetAtMs);
    return new Date(mockTimeAnchorMs + elapsed);
  }
  const now = new Date();
  if (typeof timeZoneMode !== "undefined" && timeZoneMode === "local") {
    return now;
  }
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 8 * 3600000);
}

function formatDateTimeLocalValue(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

function formatEtaNowLabel(isFirstStop) {
  if (isFirstStop) return lang === "zh" ? "即將開出" : "Departing";
  return lang === "zh" ? "即將到達" : "Arriving";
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
    return keys.find((k) => k === "Sun & PH" || k === "Sat, Sun & PH") || null;
  }
  if (day === 6) return keys.find((k) => k === "Sat" || k === "Sat, Sun & PH" || k === "Sat & School Hols" || k === "Mon-Sat") || null;
  return keys.find((k) => k === "Mon-Fri" || k === "Mon-Fri (School Days)" || k === "Mon-Sat") || null;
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

  const pBreakdown = isPeak ? 0.015 : 0.01;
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

function getElapsedForBase(targetBase, cond) {
  if (targetBase <= 0) return 0;
  const firstLegBase = cond.switchAt / cond.speedMult;
  if (targetBase <= firstLegBase) return targetBase * cond.speedMult;
  return cond.switchAt + (targetBase - firstLegBase) * cond.speedMult2;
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

        allTrips.push({ depMins, effectiveDepMins: depMins, depDelay: 0, hasDeparted, op, cond, variant, stopCumMap, partnerCumBase, partnerToMainIdx });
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

  const demandProfile = typeof getRouteDemandProfile === "function"
    ? getRouteDemandProfile(route)
    : { type: "normal", hubs: [] };
  const isWeekendOrPH = now.getDay() === 0 || now.getDay() === 6 || isPublicHolidayGMT8(now);

  allTrips.sort((a, b) => a.depMins - b.depMins);

  // Inbound knock-on delay / ghost / bunching model (headway-scaled, last bus never cancelled)
  const inbDirKey = route.z ? (dirKey === "y" ? "z" : "y") : dirKey;
  const inbDirObj = route[inbDirKey];
  if (inbDirObj && Array.isArray(inbDirObj.stops) && inbDirObj.stops.length > 1) {
    const inbDayKey = pickDayKey(inbDirObj.departures, now);
    const inbDepGroup = inbDayKey && inbDirObj.departures?.[inbDayKey];
    if (inbDepGroup) {
      const inbCumTotal = buildCumBase(inbDirObj.stops)[inbDirObj.stops.length - 1] || 0;
      const inbStopsCount = inbDirObj.stops.length;
      const inbTrips = [];
      Object.keys(inbDepGroup).forEach((op) => {
        (inbDepGroup[op] || []).forEach((tStr) => {
          const clean = String(tStr).replace(/†/g, "");
          const dm = parseHHMMToMins(clean, isNight);
          if (dm === null) return;
          const ic = getTripCondition(routeId(route), inbDirKey, dateStamp, clean, dm, op, inbStopsCount);
          const driveMins = ic.kind === "breakdown" ? 999 : getElapsedForBase(inbCumTotal, ic);
          inbTrips.push({
            depMins: dm,
            op,
            cond: ic,
            schedArr: dm + inbCumTotal,
            actualArr: dm + driveMins,
            lateMins: driveMins - inbCumTotal
          });
        });
      });

      const maxRawDep = allTrips.reduce((mx, t) => Math.max(mx, t.depMins), -Infinity);
      for (let i = 0; i < allTrips.length; i++) {
        const cur = allTrips[i];
        if (cur.stopCumMap || cur.cond.kind === "ghost" || cur.cond.kind === "breakdown") continue;
        const isLast = cur.depMins === maxRawDep;
        const hw = (i + 1 < allTrips.length)
          ? Math.max(4, allTrips[i + 1].depMins - cur.depMins)
          : (i > 0 ? Math.max(4, cur.depMins - allTrips[i - 1].depMins) : 15);
        const minLayover = Math.max(4, Math.min(10, Math.round(hw * 0.35)));
        const maxDelay = Math.min(Math.max(4, Math.round(hw * 0.6)), 20);

        let bestInb = null;
        let bestDist = Infinity;
        for (const inb of inbTrips) {
          if (cur.op !== "ALL" && inb.op !== "ALL" && inb.op !== cur.op) continue;
          const idealArr = cur.depMins - minLayover;
          if (inb.schedArr > cur.depMins - 2 || inb.schedArr < cur.depMins - Math.max(22, hw + 8)) continue;
          const dist = Math.abs(inb.schedArr - idealArr);
          if (dist < bestDist) {
            bestDist = dist;
            bestInb = inb;
          }
        }

        if (bestInb && bestInb.lateMins >= 3) {
          const neededDelay = Math.round(bestInb.actualArr + minLayover - cur.depMins);
          if (neededDelay > 0) {
            if (bestInb.cond.kind === "breakdown" || neededDelay > maxDelay) {
              if (!isLast) {
                cur.cond = { kind: "ghost", speedMult: 1.0, speedMult2: 1.0, switchAt: 999 };
              } else {
                cur.depDelay = Math.min(neededDelay, Math.max(maxDelay, 15));
              }
            } else {
              cur.depDelay = neededDelay;
            }
            cur.effectiveDepMins = cur.depMins + cur.depDelay;
            cur.hasDeparted = nowMins >= cur.effectiveDepMins;
          }
        }
      }
    }
  }

  allTrips.sort((a, b) => a.effectiveDepMins - b.effectiveDepMins);
  // Compute real headway gap from previous non-ghost, non-broken-down trip (includes joint-op partners!)
  for (let i = 0; i < allTrips.length; i++) {
    const cur = allTrips[i];
    let prevReal = null;
    for (let j = i - 1; j >= 0; j--) {
      if (allTrips[j].cond.kind !== "ghost" && allTrips[j].cond.kind !== "breakdown") {
        prevReal = allTrips[j];
        break;
      }
    }
    cur.gapAhead = prevReal ? Math.max(1, cur.effectiveDepMins - prevReal.effectiveDepMins) : 15;

    if (cur.cond.kind === "turtle" || cur.cond.kind === "jam") {
      const rExtra = tripRand(`ss|${dateStamp}|${route.route}|${cur.depMins}`);
      if (cur.gapAhead >= 12 || rExtra < 0.35) {
        cur.cond = {
          kind: cur.cond.kind === "jam" ? "jamHeavy" : "superSlow",
          speedMult: 1.68,
          speedMult2: cur.cond.kind === "jam" ? cur.cond.speedMult2 : 1.68,
          switchAt: cur.cond.switchAt
        };
      }
    }
  }
  // Heavy passenger load (starved / huge gap) slightly slows boarding so trailing lighter bus / partner can overtake
  for (let i = 0; i < allTrips.length; i++) {
    const cur = allTrips[i];
    if (cur.cond.kind === "normal" && (demandProfile.type === "starved" || cur.gapAhead >= 22)) {
      cur.cond = {
        kind: "normal",
        speedMult: 1.1,
        speedMult2: 1.1,
        switchAt: 999
      };
    }
  }
  for (let i = 1; i < allTrips.length; i++) {
    const prev = allTrips[i - 1];
    const cur = allTrips[i];
    const gap = cur.effectiveDepMins - prev.effectiveDepMins;
    if (
      (prev.cond.kind === "turtle" || prev.cond.kind === "superSlow" || prev.cond.kind === "jam" || prev.cond.kind === "jamHeavy") &&
      gap <= 20 &&
      (cur.cond.kind === "normal" || cur.cond.kind === "fast")
    ) {
      cur.cond = { kind: "superFast", speedMult: 0.65, speedMult2: 0.65, switchAt: 999 };
    }
  }

  function computeTripLoad(trip, stopIdx) {
    const hr = Math.floor(trip.depMins / 60) % 24;
    const isPeak = (hr >= 7 && hr < 10) || (hr >= 17 && hr < 20);
    const isEvening = hr >= 20 && hr < 23;
    const isOffNight = hr < 6 || hr >= 23;
    const frac = totalStops > 1 ? stopIdx / (totalStops - 1) : 0.5;
    const dtype = demandProfile.type || "normal";

    // Base load factor by route personality
    let base = 0.72;
    if (dtype === "starved") base = 1.25;
    else if (dtype === "vanity") base = 0.35;
    else if (dtype === "dead") base = 0.28;
    else if (dtype === "holiday") base = isWeekendOrPH ? 1.15 : 0.42;
    else if (dtype === "dispersal") base = 1.35;
    else if (dtype === "hub") base = 0.9;

    // Time-of-day multiplier (20:00-23:00 evening is noticeably lighter than daytime/peak)
    const timeMult = dtype === "holiday"
      ? (isWeekendOrPH ? (hr >= 10 && hr < 20 ? 1.3 : 0.75) : 0.65)
      : (isPeak ? 1.45 : (isOffNight ? 0.48 : (isEvening ? 0.76 : 0.92)));

    // Stop-position curve
    let posMult = 1.0;
    if (dtype === "dispersal") {
      posMult = Math.max(0.25, 1.35 - frac * 1.05);
    } else if (dtype === "hub") {
      const hubs = demandProfile.hubs || [];
      let passedHub = false;
      for (let k = 0; k <= stopIdx && k < dirObj.stops.length; k++) {
        const sn = dirObj.stops[k].name_zh || "";
        if (hubs.length > 0 ? hubs.some((h) => sn.includes(h)) : (sn.includes("轉車站") || sn.includes("機場") || sn.includes("總站"))) {
          if (k > 0 && k < totalStops - 1) passedHub = true;
        }
      }
      posMult = passedHub ? (frac > 0.85 ? 0.6 : 1.25) : (frac < 0.2 ? 0.5 : 0.8);
    } else {
      // Bell curve: low at first/last stops, moderate-high across middle
      posMult = 0.45 + 0.8 * Math.sin(Math.min(1, Math.max(0, frac)) * Math.PI);
    }

    // Sub-linear headway gap factor (prevents 15-20 min off-peak routes from auto-maxing to Lv3)
    const effGap = Math.min(26, Math.max(3, trip.gapAhead || 12));
    const gapFactor = Math.pow(effGap / 12, 0.55);
    let score = base * gapFactor * timeMult * posMult;

    // Couple with speed condition (slow buses scooped passengers; trailing superFast is empty)
    if (trip.cond.kind === "superSlow" || trip.cond.kind === "jamHeavy") score += 0.38;
    else if (trip.cond.kind === "turtle" || trip.cond.kind === "jam") score += 0.2;
    else if (trip.cond.kind === "superFast") score *= 0.5;

    // Deterministic slight per-trip jitter
    const jitter = (tripRand(`ld|${dateStamp}|${route.route}|${dirKey}|${trip.depMins}`) - 0.5) * 0.2;
    score += jitter;

    if (score >= 1.85) return 3;
    if (score >= 0.95) return 2;
    return 1;
  }

  for (const trip of allTrips) {
    if (trip.hasDeparted && trip.cond.kind !== "ghost") {
      const elapsed = nowMins - trip.effectiveDepMins;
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
          trip.curStopIdx = mappedIdx;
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
      const tripCum = trip.partnerCumBase || cumBase;
      const isNctTrip = trip.op === "NCT" || (trip.op === "ALL" && hasOperator(route, "NCT"));
      const scheduledArrMins = trip.depMins + stopCum;
      let arrMins;
      if (!trip.hasDeparted) {
        if (!isNctTrip && trip.depDelay > 0) {
          // Non-NCT keeps original scheduled time / holds at scheduled travel time until it actually departs
          arrMins = nowMins >= trip.depMins ? (nowMins + stopCum) : scheduledArrMins;
        } else {
          arrMins = trip.effectiveDepMins + stopCum;
        }
      } else {
        const elapsed = nowMins - trip.effectiveDepMins;
        const progressBase = getProgressBase(elapsed, trip.cond);
        const remainingBase = stopCum - progressBase;
        arrMins = nowMins + remainingBase;
      }
      if (arrMins > maxArrMins) maxArrMins = arrMins;

      const delayMins = arrMins - scheduledArrMins;
      let diff = Math.round(arrMins - nowMins);
      let status = "live";
      let breakStopZh = "";
      let breakStopEn = "";
      if (trip.cond.kind === "breakdown" && stopCum >= (tripCum[trip.cond.breakIdx] || 0)) {
        const breakTime = trip.effectiveDepMins + (tripCum[trip.cond.breakIdx] || 0);
        if (nowMins > breakTime + 20) continue;
        if (!trip.hasDeparted) {
          if (diff < 0 || diff > 60) continue;
          status = (isNctTrip && trip.depDelay > 0) ? "delayed" : "scheduled";
        } else if (!isNctTrip) {
          // Non-NCT breakdown (including non-NCT operator on joint routes): stalls at break stop for 20 mins then disappears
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
          const mappedBreakIdx = trip.partnerToMainIdx ? trip.partnerToMainIdx.get(trip.cond.breakIdx) : trip.cond.breakIdx;
          const bStop = (mappedBreakIdx !== undefined && dirObj.stops[mappedBreakIdx]) || dirObj.stops[trip.cond.breakIdx];
          if (bStop) {
            breakStopZh = bStop.name_zh || "";
            breakStopEn = bStop.name_en || bStop.name_zh || "";
          }
        }
      } else {
        if (diff < 0 || diff > 180) continue;
        if (diff > 60 && (!trip.hasDeparted || trip.cond.kind === "ghost")) continue;

        if (!trip.hasDeparted) {
          status = (isNctTrip && trip.depDelay > 0) ? "delayed" : "scheduled";
        } else if (trip.cond.kind === "ghost") {
          status = "scheduled";
        } else if (isNctTrip && delayMins >= 5) {
          status = "slow";
        }
      }

      const livePosIdx = (typeof trip.curStopIdx === "number" && trip.curStopIdx >= 0) ? trip.curStopIdx : 0;
      const load = (isNctTrip && trip.hasDeparted && status !== "scheduled" && status !== "delayed" && status !== "interrupted")
        ? computeTripLoad(trip, livePosIdx)
        : 0;

      results.push({
        diff,
        arrMins,
        arrTime: minsToHHMM(Math.round(arrMins)),
        op: trip.op,
        variant: trip.variant,
        isLastBus: trip.depMins === maxDepMins,
        status,
        breakStopZh,
        breakStopEn,
        load
      });
    }
    results.sort((a, b) => a.diff - b.diff);
    const sinceLast = nowMins - maxArrMins;
    const lastBusPassed = maxArrMins > -Infinity && sinceLast > 0 && sinceLast <= 60;
    return { etas: results.slice(0, 3), lastBusPassed };
  }

  const serviceDaysKeys = Object.keys(dirObj.departures || {});
  const noServiceToday = !dayKey && serviceDaysKeys.length > 0;

  return {
    dayKey,
    serviceDaysKeys,
    noServiceToday,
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

function loadBadgeHtml(load) {
  if (!load || load < 1 || load > 3) return "";
  const sitSvg = `<svg class="load-person" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="7.2" cy="3.2" r="1.65"/><path d="M5.4 6.2c0-.7.55-1.2 1.25-1.2h.4c.7 0 1.2.45 1.3 1.1l.3 2.1h2.25c.6 0 1.1.45 1.1 1.05V13a.85.85 0 0 1-1.7 0v-2.75H7.2c-.85 0-1.5-.6-1.65-1.45L5.4 6.2z"/><path d="M4.2 7.2a.7.7 0 0 1 .7.7v3.2h3.1a.7.7 0 1 1 0 1.4H4.2a.7.7 0 0 1-.7-.7V7.9a.7.7 0 0 1 .7-.7z" opacity="0.65"/></svg>`;
  const standSvg = `<svg class="load-person" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="8" cy="2.8" r="1.65"/><path d="M5.6 6.2c0-.75.6-1.35 1.35-1.35h2.1c.75 0 1.35.6 1.35 1.35v3.1a.75.75 0 0 1-1.5 0V6.9h-.25v6.4a.75.75 0 0 1-1.5 0V9.7h-.1v3.6a.75.75 0 0 1-1.5 0V6.2z"/></svg>`;
  const title = load === 1
    ? (lang === "zh" ? "載客量：低（尚餘大量座位）" : "Load: Low (Seats available)")
    : load === 2
      ? (lang === "zh" ? "載客量：中（尚餘少量座位）" : "Load: Moderate (Limited seats)")
      : (lang === "zh" ? "載客量：高（只餘企位）" : "Load: High (Standing only)");
  return `<span class="load-badge lv${load}" title="${title}" aria-label="${title}">${load === 3 ? standSvg : sitSvg}<span class="load-bars"><i class="${load >= 1 ? "on" : ""}"></i><i class="${load >= 2 ? "on" : ""}"></i><i class="${load >= 3 ? "on" : ""}"></i></span></span>`;
}
