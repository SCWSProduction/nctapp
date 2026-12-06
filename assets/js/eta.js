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

function addDaysGMT8(d, deltaDays) {
  return new Date(d.getTime() + deltaDays * 86400000);
}

function buildCumBaseForStops(stopsArr, isNight) {
  const basePerStop = isNight ? 1.0 : 1.5;
  const cb = new Array(stopsArr.length).fill(0);
  for (let i = 1; i < stopsArr.length; i++) {
    const dt = Number(stopsArr[i].dt) || 0;
    cb[i] = Math.max(cb[i - 1] + 0.3, cb[i - 1] + basePerStop + dt);
  }
  return cb;
}

function getDefaultTimetableDayKey(route, dirObj) {
  const scheduleObj = dirObj && (dirObj.departures || dirObj.headways);
  const keys = Object.keys(scheduleObj || {});
  if (keys.length === 0) return null;
  const now = getNowGMT8();
  const isNight = route && route.route.startsWith("N");

  if (!isNight && now.getHours() < 4) {
    const yesterday = addDaysGMT8(now, -1);
    const yKey = pickDayKey(scheduleObj, yesterday);
    if (yKey && keys.includes(yKey)) {
      let maxDepMins = -Infinity;
      const depGroup = dirObj.departures && dirObj.departures[yKey];
      if (depGroup) {
        Object.keys(depGroup).forEach((op) => {
          (depGroup[op] || []).forEach((tStr) => {
            const clean = String(tStr).replace(/†/g, "");
            const m = parseHHMMToMins(clean, false);
            if (m !== null && m > maxDepMins) maxDepMins = m;
          });
        });
      } else if (dirObj.headways && Array.isArray(dirObj.headways[yKey])) {
        dirObj.headways[yKey].forEach((item) => {
          const idx = item.lastIndexOf(":");
          const range = idx >= 0 ? item.slice(0, idx).trim() : item.trim();
          const mRange = range.match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/);
          const endStr = mRange ? mRange[2] : range;
          const m = parseHHMMToMins(endStr, false);
          if (m !== null && m > maxDepMins) maxDepMins = m;
        });
      }
      if (maxDepMins > -Infinity) {
        const stops = Array.isArray(dirObj.stops) ? dirObj.stops : [];
        const cb = buildCumBaseForStops(stops, false);
        const totalDur = cb[cb.length - 1] || 0;
        const nowMinsYesterday = (now.getHours() + 24) * 60 + now.getMinutes() + now.getSeconds() / 60;
        if (maxDepMins + totalDur >= nowMinsYesterday) {
          return yKey;
        }
      }
    }
  }

  return pickDayKey(scheduleObj, now) || keys[0];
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

const _rgScheduleCache = new Map();
function getRgSchedule(dateStamp, dayObjDate) {
  if (_rgScheduleCache.has(dateStamp)) return _rgScheduleCache.get(dateStamp);
  const picked = new Set();
  if (typeof RG_CONFIG === "undefined" || !RG_CONFIG || !Array.isArray(RG_CONFIG.routes)) {
    _rgScheduleCache.set(dateStamp, picked);
    return picked;
  }
  const rWork = tripRand(`rg_day|${dateStamp}`);
  if (rWork < 0.10) {
    _rgScheduleCache.set(dateStamp, picked);
    return picked;
  }

  const hasNight = tripRand(`rg_night|${dateStamp}`) < 0.50;
  const candidates = [];
  if (typeof routes !== "undefined" && Array.isArray(routes)) {
    routes.forEach((r) => {
      if (!RG_CONFIG.routes.includes(r.route)) return;
      const isN = r.route.startsWith("N");
      if (isN && !hasNight) return;
      ["y", "z"].forEach((dk) => {
        const dObj = r[dk];
        if (!dObj || !dObj.departures || !Array.isArray(dObj.stops)) return;
        const dKey = pickDayKey(dObj.departures, dayObjDate);
        const times = dKey && dObj.departures[dKey] ? dObj.departures[dKey][RG_CONFIG.op] : null;
        if (!Array.isArray(times)) return;
        const cb = buildCumBaseForStops(dObj.stops, isN);
        const totalBase = cb[cb.length - 1] || 15;
        const startTerm = dObj.stops[0]?.name_zh || "";
        const endTerm = dObj.stops[dObj.stops.length - 1]?.name_zh || "";
        times.forEach((tStr) => {
          const clean = String(tStr).replace(/†/g, "");
          const dm = parseHHMMToMins(clean, isN);
          if (dm === null) return;
          if (!isN && (dm < 360 || dm > 1320)) return;
          if (isN && dm > 360) return;
          const rgCond = getTripCondition(routeId(r), dk, dateStamp, clean, dm, RG_CONFIG.op, dObj.stops.length, null, true);
          const rgDur = Math.ceil(getElapsedForBase(totalBase, rgCond));
          candidates.push({
            key: `${r.route}|${dk}|${clean}`,
            depMins: dm,
            endMins: dm + rgDur,
            startTerm,
            endTerm
          });
        });
      });
    });
  }

  candidates.sort((a, b) => a.depMins - b.depMins);
  let busyUntil = -Infinity;
  let lastEndTerm = "";
  let streak = 0;
  for (const c of candidates) {
    let reqGap = 0;
    if (lastEndTerm !== "") {
      if (lastEndTerm !== c.startTerm) reqGap = streak >= 3 ? 35 : 25;
      else reqGap = streak >= 3 ? 30 : 12;
    }
    if (c.depMins >= busyUntil + reqGap) {
      if (busyUntil > -Infinity && (c.depMins - busyUntil) >= 30) streak = 0;
      picked.add(c.key);
      busyUntil = c.endMins;
      lastEndTerm = c.endTerm;
      streak += 1;
    }
  }
  _rgScheduleCache.set(dateStamp, picked);
  return picked;
}

function getTripCondition(routeNum, dirKey, dateStamp, depTimeStr, depMins, op, totalStops, traits, isRg) {
  const r = tripRand(`${dateStamp}|${routeNum}|${dirKey}|${op}|${depTimeStr}`);
  const hour = Math.floor(depMins / 60) % 24;
  const isPeak = (hour >= 7 && hour < 10) || (hour >= 17 && hour < 20);

  if (isRg) {
    if (isPeak && r < 0.08) {
      return { kind: "rg", speedMult: 1.15, speedMult2: 0.68, switchAt: 10 };
    }
    const sm = isPeak ? 0.76 : 0.64;
    return { kind: "rg", speedMult: sm, speedMult2: sm, switchAt: 999 };
  }

  let pBreakdown = isPeak ? 0.015 : 0.01;
  let pGhost = isPeak ? 0.06 : 0.05;
  const pJam = isPeak ? 0.13 : 0.04;
  let pTurtle = isPeak ? 0.05 : 0.04;
  let pFast = isPeak ? 0.06 : 0.12;

  if (traits && traits.size > 0) {
    if (traits.has("vintage")) {
      pBreakdown = isPeak ? 0.045 : 0.035;
      pTurtle += 0.025;
    }
    if (traits.has("flaky")) {
      pGhost *= 2.5;
      pBreakdown += 0.01;
    }
    if (traits.has("reliable")) {
      pGhost *= 0.15;
      pBreakdown *= 0.3;
    }
    if (traits.has("speedster")) {
      pFast *= 2.6;
      pTurtle *= 0.25;
    }
    if (traits.has("turtle")) {
      pTurtle *= 2.8;
      pFast *= 0.25;
    }
  }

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

function computeRouteState(route, dirKey, dirObj, includePartners = true) {
  const now = getNowGMT8();
  const isNight = route.route.startsWith("N");
  let nowMins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  let primaryDate = now;
  if (!isNight && now.getHours() < 4) {
    nowMins += 1440;
    primaryDate = addDaysGMT8(now, -1);
  }

  const primaryStamp = getDateStampGMT8(primaryDate);
  const dayKey = pickDayKey(dirObj.departures, primaryDate);
  const totalStops = dirObj.stops.length;

  function buildCumBase(stopsArr) {
    return buildCumBaseForStops(stopsArr, isNight);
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
  const busDetailsAtStop = {};
  const ownTrips = [];
  const cutDeps = [];

  function pushOwnTripsForDay(depGroup, routeSeed, variantMode, tripDateStamp, dayOffsetMins = 0, maxRawFilterMins = Infinity, dayObjDate = primaryDate) {
    if (!depGroup) return;
    let dayBatch = [];
    const rgSet = getRgSchedule(tripDateStamp, dayObjDate);
    const opTraitsMap = new Map();
    Object.keys(depGroup).forEach((op) => {
      const traits = typeof getTripTraits === "function" ? getTripTraits(route, op) : new Set();
      opTraitsMap.set(op, traits);
      (depGroup[op] || []).forEach((tStr) => {
        const hasDagger = tStr.includes("†");
        if (variantMode === "11K" && hasDagger && includePartners) return;
        const cleanStr = tStr.replace(/†/g, "");
        const rawDepMins = parseHHMMToMins(cleanStr, isNight);
        if (rawDepMins === null || rawDepMins > maxRawFilterMins) return;
        const depMins = rawDepMins + dayOffsetMins;
        const isRg = (typeof RG_CONFIG !== "undefined" && RG_CONFIG && op === RG_CONFIG.op && rgSet.has(`${route.route}|${dirKey}|${cleanStr}`));
        const cond = getTripCondition(routeSeed, dirKey, tripDateStamp, cleanStr, rawDepMins, op, totalStops, traits, isRg);
        const hasDeparted = nowMins >= depMins;

        let variant = "";
        if (variantMode === "11K" && hasDagger) variant = "cph";
        const isOwn = variant !== "cph";

        dayBatch.push({
          depMins,
          rawDepMins,
          effectiveDepMins: depMins,
          depDelay: 0,
          hasDeparted,
          op,
          cond,
          variant,
          isOwn,
          isPartner: false,
          isOwnLastBus: false,
          tripDateStamp,
          stopCumMap: null,
          partnerCumBase: null,
          partnerToMainIdx: null,
          partnerRoute: null
        });
      });
    });

    const ownMaxDep = dayBatch.reduce((mx, t) => (t.isOwn ? Math.max(mx, t.depMins) : mx), -Infinity);
    if (ownMaxDep > -Infinity) {
      dayBatch.forEach((t) => {
        if (t.isOwn && t.depMins === ownMaxDep) t.isOwnLastBus = true;
      });
    }

    // "cut" trait (消失法術): drop ~15% non-last trips completely (no scheduled ETA shown)
    dayBatch = dayBatch.filter((t) => {
      if (t.isOwnLastBus) return true;
      const tr = opTraitsMap.get(t.op);
      if (tr && tr.has("cut") && tripRand(`cut|${tripDateStamp}|${routeSeed}|${dirKey}|${t.op}|${t.rawDepMins}`) < 0.15) {
        cutDeps.push(`${minsToHHMM(t.rawDepMins)}(${t.op})`);
        return false;
      }
      return true;
    });

    ownTrips.push(...dayBatch);
  }

  const selfMode = route.route === "11K" ? "11K" : "self";
  if (dayKey && dirObj.departures[dayKey]) {
    pushOwnTripsForDay(dirObj.departures[dayKey], routeId(route), selfMode, primaryStamp, 0, Infinity, primaryDate);
  }

  // Cross-midnight lookahead:
  // 1) Night routes (N*) at 20:00-23:59 look ahead to tomorrow's 00:xx+ departures (+1440 mins)
  // 2) Daytime routes at 02:00-03:59 look ahead to today's early morning departures (<06:00, +1440 mins)
  let nextDayKey = null;
  if (isNight && now.getHours() >= 20) {
    const tomorrow = addDaysGMT8(now, 1);
    nextDayKey = pickDayKey(dirObj.departures, tomorrow);
    if (nextDayKey && dirObj.departures[nextDayKey]) {
      pushOwnTripsForDay(dirObj.departures[nextDayKey], routeId(route), selfMode, getDateStampGMT8(tomorrow), 1440, Infinity, tomorrow);
    }
  } else if (!isNight && now.getHours() >= 2 && now.getHours() < 4) {
    nextDayKey = pickDayKey(dirObj.departures, now);
    if (nextDayKey && dirObj.departures[nextDayKey]) {
      pushOwnTripsForDay(dirObj.departures[nextDayKey], routeId(route), selfMode, getDateStampGMT8(now), 1440, 360, now);
    }
  }

  const demandProfile = typeof getRouteDemandProfile === "function"
    ? getRouteDemandProfile(route)
    : { type: "normal", hubs: [] };
  const isWeekendOrPH = primaryDate.getDay() === 0 || primaryDate.getDay() === 6 || isPublicHolidayGMT8(primaryDate);

  ownTrips.sort((a, b) => a.depMins - b.depMins);

  // Inbound knock-on delay / ghost / bunching model (applied ONLY to ownTrips so partner trips stay 100% identical to their source route)
  const inbDirKey = route.z ? (dirKey === "y" ? "z" : "y") : dirKey;
  const inbDirObj = route[inbDirKey];
  if (ownTrips.length > 0 && inbDirObj && Array.isArray(inbDirObj.stops) && inbDirObj.stops.length > 1) {
    const inbDayKey = pickDayKey(inbDirObj.departures, primaryDate);
    const inbDepGroup = inbDayKey && inbDirObj.departures?.[inbDayKey];
    if (inbDepGroup) {
      const inbCumTotal = buildCumBase(inbDirObj.stops)[inbDirObj.stops.length - 1] || 0;
      const inbStopsCount = inbDirObj.stops.length;
      const inbRgSet = getRgSchedule(primaryStamp, primaryDate);
      const inbTrips = [];
      Object.keys(inbDepGroup).forEach((op) => {
        const inbTraits = typeof getTripTraits === "function" ? getTripTraits(route, op) : new Set();
        (inbDepGroup[op] || []).forEach((tStr) => {
          const clean = String(tStr).replace(/†/g, "");
          const dm = parseHHMMToMins(clean, isNight);
          if (dm === null) return;
          const inbIsRg = (typeof RG_CONFIG !== "undefined" && RG_CONFIG && op === RG_CONFIG.op && inbRgSet.has(`${route.route}|${inbDirKey}|${clean}`));
          const ic = getTripCondition(routeId(route), inbDirKey, primaryStamp, clean, dm, op, inbStopsCount, inbTraits, inbIsRg);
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

      const maxRawDep = ownTrips.reduce((mx, t) => Math.max(mx, t.depMins), -Infinity);
      for (let i = 0; i < ownTrips.length; i++) {
        const cur = ownTrips[i];
        if (cur.cond.kind === "ghost" || cur.cond.kind === "breakdown" || cur.cond.kind === "rg") continue;
        const isLast = cur.depMins === maxRawDep || cur.isOwnLastBus;
        const hw = (i + 1 < ownTrips.length)
          ? Math.max(4, ownTrips[i + 1].depMins - cur.depMins)
          : (i > 0 ? Math.max(4, cur.depMins - ownTrips[i - 1].depMins) : 15);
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

  // "spam" trait: insert live-only extra trips AFTER inbound knock-on so regular trips are unaffected
  const spamGroups = new Map();
  ownTrips.forEach((t) => {
    if (t.isPartner || t.isSpam) return;
    const key = `${t.tripDateStamp}|${t.op}`;
    if (!spamGroups.has(key)) spamGroups.set(key, { tripDateStamp: t.tripDateStamp, op: t.op, list: [] });
    spamGroups.get(key).list.push(t);
  });
  const spamExtras = [];
  spamGroups.forEach(({ tripDateStamp, op, list }) => {
    const tr = typeof getTripTraits === "function" ? getTripTraits(route, op) : null;
    if (!tr || !tr.has("spam")) return;
    list.sort((a, b) => a.depMins - b.depMins);
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      const gap = b.depMins - a.depMins;
      if (gap < 8) continue;
      const hr = Math.floor(a.rawDepMins / 60) % 24;
      if (hr < 7 || hr >= 22) continue;
      const isPeak = (hr >= 7 && hr < 10) || (hr >= 17 && hr < 20);
      const pSpam = isPeak ? 0.35 : 0.18;
      if (tripRand(`spam|${tripDateStamp}|${routeId(route)}|${dirKey}|${op}|${a.rawDepMins}`) < pSpam) {
        const midDep = a.depMins + Math.round(gap / 2);
        if (nowMins >= midDep) {
          spamExtras.push({
            depMins: midDep,
            rawDepMins: a.rawDepMins + Math.round(gap / 2),
            effectiveDepMins: midDep,
            depDelay: 0,
            hasDeparted: true,
            op,
            cond: { kind: "normal", speedMult: 1.0, speedMult2: 1.0, switchAt: 999 },
            variant: "",
            isOwn: true,
            isPartner: false,
            isOwnLastBus: false,
            isSpam: true,
            tripDateStamp,
            stopCumMap: null,
            partnerCumBase: null,
            partnerToMainIdx: null,
            partnerRoute: null
          });
        }
      }
    }
  });
  if (spamExtras.length > 0) ownTrips.push(...spamExtras);

  ownTrips.sort((a, b) => a.effectiveDepMins - b.effectiveDepMins);
  // Compute real headway gap from previous non-ghost, non-broken-down trip (includes joint-op partners!)
  for (let i = 0; i < ownTrips.length; i++) {
    const cur = ownTrips[i];
    let prevReal = null;
    for (let j = i - 1; j >= 0; j--) {
      if (ownTrips[j].cond.kind !== "ghost" && ownTrips[j].cond.kind !== "breakdown") {
        prevReal = ownTrips[j];
        break;
      }
    }
    cur.gapAhead = prevReal ? Math.max(1, cur.effectiveDepMins - prevReal.effectiveDepMins) : 15;
    if (prevReal && prevReal.cond.kind === "rg") {
      cur.gapAhead += Math.round((cumBase[totalStops - 1] || 20) * 0.35);
    }

    if (cur.cond.kind === "turtle" || cur.cond.kind === "jam") {
      const rExtra = tripRand(`ss|${cur.tripDateStamp}|${route.route}|${cur.rawDepMins}`);
      if ((cur.gapAhead >= 18 && rExtra < 0.45) || rExtra < 0.20) {
        cur.cond = {
          kind: cur.cond.kind === "jam" ? "jamHeavy" : "superSlow",
          speedMult: 1.45,
          speedMult2: cur.cond.kind === "jam" ? cur.cond.speedMult2 : 1.45,
          switchAt: cur.cond.switchAt
        };
      }
    }
  }
  // Heavy passenger load (starved / huge gap) slightly slows boarding so trailing lighter bus / partner can overtake
  for (let i = 0; i < ownTrips.length; i++) {
    const cur = ownTrips[i];
    if (cur.cond.kind === "normal" && (demandProfile.type === "starved" || cur.gapAhead >= 22)) {
      cur.cond = {
        kind: "normal",
        speedMult: 1.1,
        speedMult2: 1.1,
        switchAt: 999
      };
    }
  }
  for (let i = 1; i < ownTrips.length; i++) {
    const prev = ownTrips[i - 1];
    const cur = ownTrips[i];
    const gap = cur.effectiveDepMins - prev.effectiveDepMins;
    if (
      (prev.cond.kind === "turtle" || prev.cond.kind === "superSlow" || prev.cond.kind === "jam" || prev.cond.kind === "jamHeavy") &&
      gap <= 15 &&
      (cur.cond.kind === "normal" || cur.cond.kind === "fast")
    ) {
      cur.cond = { kind: "superFast", speedMult: 0.80, speedMult2: 0.80, switchAt: 999 };
    }
  }

  // Borrow partner/sibling trips directly from their own computed state so ETAs & random seeds match 100%
  const partnerTrips = [];
  if (includePartners) {
    if (route.route === "11K") {
      const spec11K = routes.find((r) => r.route === "11K*");
      if (spec11K && spec11K[dirKey]) {
        const specState = computeRouteState(spec11K, dirKey, spec11K[dirKey], false);
        const matchedPairs = matchPartnerStops(dirObj.stops, spec11K[dirKey].stops);
        if (matchedPairs.length >= 2) {
          const stopCumMap = new Map();
          const partnerToMainIdx = new Map();
          matchedPairs.forEach(([mIdx, pIdx]) => {
            stopCumMap.set(mIdx, specState.cumBase[pIdx]);
            partnerToMainIdx.set(pIdx, mIdx);
          });
          specState._ownTrips.forEach((t) => {
            partnerTrips.push({
              ...t,
              variant: "cph",
              isOwn: true,
              isPartner: true,
              isOwnLastBus: false,
              partnerRoute: spec11K,
              partnerCumBase: specState.cumBase,
              stopCumMap,
              partnerToMainIdx
            });
          });
        }
      }
    }
    if (route.route === "11K*") {
      const main11K = routes.find((r) => r.route === "11K");
      if (main11K && main11K[dirKey]) {
        const mainState = computeRouteState(main11K, dirKey, main11K[dirKey], false);
        const matchedPairs = matchPartnerStops(dirObj.stops, main11K[dirKey].stops);
        if (matchedPairs.length >= 2) {
          const stopCumMap = new Map();
          const partnerToMainIdx = new Map();
          matchedPairs.forEach(([mIdx, pIdx]) => {
            stopCumMap.set(mIdx, mainState.cumBase[pIdx]);
            partnerToMainIdx.set(pIdx, mIdx);
          });
          mainState._ownTrips.forEach((t) => {
            if (t.variant === "cph") return;
            partnerTrips.push({
              ...t,
              variant: "reg",
              isOwn: false,
              isPartner: true,
              isOwnLastBus: false,
              partnerRoute: main11K,
              partnerCumBase: mainState.cumBase,
              stopCumMap,
              partnerToMainIdx
            });
          });
        }
      }
    }

    // Non-NCT * special routes mix silently with their main route (and sibling * variants) at shared stops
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
          const partnerState = computeRouteState(partner, pDirKey, partnerDir, false);
          if (!partnerState._ownTrips || partnerState._ownTrips.length === 0) break;
          const stopCumMap = new Map();
          const partnerToMainIdx = new Map();
          matchedPairs.forEach(([mIdx, pIdx]) => {
            stopCumMap.set(mIdx, partnerState.cumBase[pIdx]);
            partnerToMainIdx.set(pIdx, mIdx);
          });
          const pVariant = partner.route.endsWith("*") ? "special" : "";
          partnerState._ownTrips.forEach((t) => {
            partnerTrips.push({
              ...t,
              variant: pVariant,
              isOwn: false,
              isPartner: true,
              isOwnLastBus: false,
              partnerRoute: partner,
              partnerCumBase: partnerState.cumBase,
              stopCumMap,
              partnerToMainIdx
            });
          });
          break;
        }
      });
    }
  }

  const allTrips = [...ownTrips, ...partnerTrips];
  allTrips.sort((a, b) => a.effectiveDepMins - b.effectiveDepMins);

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
    else if (dtype === "commuter") {
      const outDir = demandProfile.outDir || "y";
      const isAm = hr >= 7 && hr < 10;
      const isPm = hr >= 17 && hr < 21;
      if ((isAm && dirKey === outDir) || (isPm && dirKey !== outDir)) base = 1.22;
      else if ((isAm && dirKey !== outDir) || (isPm && dirKey === outDir)) base = 0.32;
      else base = 0.68;
    }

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
      if (demandProfile.fillDir) {
        posMult = (dirKey === demandProfile.fillDir)
          ? (passedHub ? 1.35 : 0.55)
          : (passedHub ? 0.45 : 1.25);
      } else {
        posMult = passedHub ? (frac > 0.85 ? 0.6 : 1.25) : (frac < 0.2 ? 0.5 : 0.8);
      }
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
    const jitter = (tripRand(`ld|${trip.tripDateStamp || primaryStamp}|${route.route}|${dirKey}|${trip.rawDepMins ?? trip.depMins}`) - 0.5) * 0.2;
    score += jitter;

    if (score >= 1.85) return 3;
    if (score >= 0.95) return 2;
    return 1;
  }

  function recordBusAtStop(mappedIdx, trip, progressBase, isBroken) {
    if (mappedIdx === undefined || mappedIdx < 0) return;
    busAtStop[mappedIdx] = (busAtStop[mappedIdx] || 0) + 1;
    if (!busDetailsAtStop[mappedIdx]) busDetailsAtStop[mappedIdx] = [];
    const isNct = trip.op === "NCT" || (trip.op === "ALL" && hasOperator(route, "NCT"));
    const showAll = isNct || (typeof devMode !== "undefined" && devMode);
    const delayMins = (nowMins - trip.depMins) - progressBase;
    let colorState = "normal";
    if (isBroken && showAll) colorState = "interrupted";
    else if (!isNct && !(typeof devMode !== "undefined" && devMode)) colorState = "non-nct";
    else if (delayMins >= 5) colorState = "slow";

    busDetailsAtStop[mappedIdx].push({
      colorState,
      isRg: trip.cond.kind === "rg",
      isLastBus: Boolean(trip.isOwnLastBus),
      isNct,
      op: trip.op,
      variant: trip.variant || "",
      partnerRoute: trip.partnerRoute || null
    });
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
          recordBusAtStop(mappedIdx, trip, progressBase, curIdx >= trip.cond.breakIdx);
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
          recordBusAtStop(mappedIdx, trip, progressBase, false);
        }
      }
    }
  }

  function getStopETAs(stopIdx, opts) {
    const maxSchedDiff = (opts && opts.maxDiff) ? opts.maxDiff : 60;
    const stopObj = dirObj.stops[stopIdx];
    const isCphStop = stopObj && stopObj.name_zh === "青山醫院";
    const results = [];
    let ownMaxArrMins = -Infinity;
    for (const trip of allTrips) {
      if (isCphStop && trip.variant === "reg") continue;
      let stopCum = cumBase[stopIdx];
      if (trip.stopCumMap) {
        if (!trip.stopCumMap.has(stopIdx)) continue;
        stopCum = trip.stopCumMap.get(stopIdx);
      }
      const tripCum = trip.partnerCumBase || cumBase;
      const isNctTrip = trip.op === "NCT" || (trip.op === "ALL" && hasOperator(route, "NCT"));
      const showAll = isNctTrip || (typeof devMode !== "undefined" && devMode);
      const scheduledArrMins = trip.depMins + stopCum;
      let arrMins;
      if (!trip.hasDeparted) {
        if (!showAll && trip.depDelay > 0) {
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
      if (trip.isOwn && arrMins > ownMaxArrMins) ownMaxArrMins = arrMins;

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
          status = (showAll && trip.depDelay > 0) ? "delayed" : "scheduled";
        } else if (!showAll) {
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
        if (diff > maxSchedDiff && (!trip.hasDeparted || trip.cond.kind === "ghost")) continue;

        if (!trip.hasDeparted) {
          status = (showAll && trip.depDelay > 0) ? "delayed" : "scheduled";
        } else if (trip.cond.kind === "ghost") {
          status = "scheduled";
        } else if (showAll && delayMins >= 5) {
          status = "slow";
        }
      }

      const livePosIdx = (typeof trip.curStopIdx === "number" && trip.curStopIdx >= 0) ? trip.curStopIdx : 0;
      const load = (showAll && trip.hasDeparted && status !== "scheduled" && status !== "delayed" && status !== "interrupted")
        ? computeTripLoad(trip, livePosIdx)
        : 0;

      results.push({
        diff,
        arrMins,
        arrTime: minsToHHMM(Math.round(arrMins)),
        op: trip.op,
        variant: trip.variant,
        isOwn: Boolean(trip.isOwn),
        isLastBus: Boolean(trip.isOwnLastBus),
        status,
        breakStopZh,
        breakStopEn,
        load,
        debugKind: trip.cond.kind,
        isSpam: Boolean(trip.isSpam)
      });
    }
    results.sort((a, b) => a.diff - b.diff);
    const sinceLast = nowMins - ownMaxArrMins;
    const lastBusPassed = ownMaxArrMins > -Infinity && sinceLast > 0 && sinceLast <= 60;
    const hasOwnEta = results.some((e) => e.isOwn);
    const ownFirstEta = results.find((e) => e.isOwn && e.status !== "interrupted") || null;
    return {
      etas: results.slice(0, 3),
      allEtas: opts && opts.includeAll ? results : undefined,
      lastBusPassed,
      hasOwnEta,
      ownFirstEta
    };
  }

  const serviceDaysKeys = Object.keys(dirObj.departures || {});
  const noServiceToday = !dayKey && !nextDayKey && serviceDaysKeys.length > 0;
  const totalDur = cumBase[totalStops - 1] || 0;
  const hasOwnServiceNow = ownTrips.some((t) =>
    t.isOwn && nowMins >= t.depMins - 60 && nowMins <= t.depMins + totalDur + 5
  );

  return {
    dayKey,
    serviceDaysKeys,
    noServiceToday,
    busAtStop,
    busDetailsAtStop,
    cumBase,
    nowMins,
    cutDeps,
    getStopETAs,
    _ownTrips: ownTrips,
    hasOwnServiceNow,
    hasServiceNow: hasOwnServiceNow || Object.keys(busAtStop).length > 0 || allTrips.some((t) => {
      return nowMins >= t.depMins - 15 && nowMins <= t.depMins + totalDur + 5;
    })
  };
}

function isRouteInService(r) {
  return ["y", "z"].some((dk) => r[dk] && computeRouteState(r, dk, r[dk]).hasOwnServiceNow);
}

function getActiveRgStatus() {
  if (typeof RG_CONFIG === "undefined" || !RG_CONFIG || !Array.isArray(RG_CONFIG.routes) || typeof routes === "undefined") {
    return null;
  }
  for (const r of routes) {
    if (!RG_CONFIG.routes.includes(r.route)) continue;
    for (const dk of ["y", "z"]) {
      if (!r[dk]) continue;
      const st = computeRouteState(r, dk, r[dk], false);
      const hasRg = Object.values(st.busDetailsAtStop || {}).some((arr) => arr.some((b) => b.isRg));
      if (hasRg) {
        const destObj = r[dk].dest || (dk === "y" ? r.termini?.z : r.termini?.y) || {};
        return {
          route: r.route,
          dirKey: dk,
          destShort: (typeof lang !== "undefined" && lang === "zh" ? destObj.short_zh : destObj.short_en) || ""
        };
      }
    }
  }
  return null;
}

function renderOpTags(ops) {
  return normalizeOps(ops)
    .map((op) => `<span class="op-tag ${op === "NCT" ? "nct" : "pib"}">${op}</span>`)
    .join("");
}

function loadBadgeHtml(load) {
  if (!load || load < 1 || load > 3) return "";
  const sitSvg = `<svg class="load-person" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="7.2" cy="3.2" r="1.65"/><path d="M5.4 6.2c0-.7.55-1.2 1.25-1.2h.4c.7 0 1.2.45 1.3 1.1l.3 2.1h2.25c.6 0 1.1.45 1.1 1.05V13a.85.85 0 0 1-1.7 0v-2.75H7.2c-.85 0-1.5-.6-1.65-1.45L5.4 6.2z"/><path d="M4.2 7.2a.7.7 0 0 1 .7.7v3.2h3.1a.7.7 0 1 1 0 1.4H4.2a.7.7 0 0 1-.7-.7V7.9a.7.7 0 0 1 .7-.7z" opacity="0.65"/></svg>`;
  const standSvg = `<svg class="load-person" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="8" cy="2.7" r="1.6"/><path d="M5.8 5.0h4.4c.8 0 1.4.6 1.4 1.4v3.0a.65.65 0 0 1-1.3 0V6.8h-.4v7.0a.75.75 0 0 1-1.5 0V10.0h-.8v3.8a.75.75 0 0 1-1.5 0V6.8h-.4v2.6a.65.65 0 0 1-1.3 0V6.4c0-.8.6-1.4 1.4-1.4z"/></svg>`;
  const title = load === 1
    ? (lang === "zh" ? "載客量：低（尚餘大量座位）" : "Load: Low (Seats available)")
    : load === 2
      ? (lang === "zh" ? "載客量：中（尚餘少量座位）" : "Load: Moderate (Limited seats)")
      : (lang === "zh" ? "載客量：高（只餘企位）" : "Load: High (Standing only)");
  return `<span class="load-badge lv${load}" title="${title}" aria-label="${title}">${load === 3 ? standSvg : sitSvg}<span class="load-bars"><i class="${load >= 1 ? "on" : ""}"></i><i class="${load >= 2 ? "on" : ""}"></i><i class="${load >= 3 ? "on" : ""}"></i></span></span>`;
}
