import { getCityOffsetHoursAt, getCityOffsetHoursAtDateTime } from './storage.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
export const norm360 = (x) => ((x % 360) + 360) % 360;

export const MONTHS_KA = [
  'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი',
  'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო',
  'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'
];

export const ZODIAC_KA = [
  'ვერძი', 'კურო', 'ტყუპები', 'კირჩხიბი',
  'ლომი', 'ქალწული', 'სასწორი', 'მორიელი',
  'მშვილდოსანი', 'თხის რქა', 'მერწყული', 'თევზები'
];

export const ZODIAC_SYMBOLS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

export function weekdayKaFromDate(y, m, d) {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'][dow];
}

export function isoDayOfWeek(y, m, d) {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 ? 7 : dow; // 1=Mon..7=Sun
}

export function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function formatLunarDayOrdinal(day) {
  if (day === 1) return '1-ლი დღე';
  if (day >= 2 && day <= 20) return `მე-${day} დღე`;
  return `${day}-ე დღე`;
}

export function formatLunarDayShort(day) {
  if (day === 1) return '1-ლი';
  if (day >= 2 && day <= 20) return `მე-${day}`;
  return `${day}-ე`;
}

export function fmtTime(min) {
  if (min >= 1440) return '23:59';
  const c = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
}

export function pad2(n) { return String(n).padStart(2, '0'); }

// ==================== LUNAR ENGINE (Jean Meeus ELP-2000) ====================
export function julianDay(year, month, day, hourUtc = 0) {
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + hourUtc / 24.0 + b - 1524.5;
}

// NASA Espenak & Meeus piecewise polynomial for Delta-T = TT - UT1 (seconds, 1800-2050)
export function deltaTSeconds(year) {
  if (year >= 2005) { const t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  if (year >= 1986) { const t = year - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (year >= 1961) { const t = year - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
  if (year >= 1941) { const t = year - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
  if (year >= 1920) { const t = year - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t ** 3; }
  if (year >= 1900) { const t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (year >= 1860) { const t = year - 1860; return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174; }
  const t = year - 1800;
  return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7;
}
export function jdUtToTt(jdUt) {
  return jdUt + deltaTSeconds(2000 + (jdUt - 2451545.0) / 365.25) / 86400;
}

export function sunLongitude(jd) {
  const jdTT = jdUtToTt(jd);
  const t = (jdTT - 2451545.0) / 36525.0;
  const l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = norm360(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
  const mr = m * DEG;
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mr) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mr) +
    0.000289 * Math.sin(3 * mr);
  const omega = (125.04 - 1934.136 * t) * DEG;
  return norm360(l0 + c - 0.00569 - 0.00478 * Math.sin(omega));
}

const LON_TERMS = [
  [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],
  [0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],
  [2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],
  [0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],
  [4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
  [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],
  [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],
  [2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],
  [0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],
  [2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892]
];
const LAT_TERMS = [
  [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],
  [2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],
  [2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
  [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],
  [2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794]
];
const DIST_TERMS = [
  [0,0,1,0,-20905355],[2,0,-1,0,-3699111],[2,0,0,0,-2955968],[0,0,2,0,-569925],
  [0,1,0,0,48888],[0,0,0,2,-3149],[2,0,-2,0,246158],[2,-1,-1,0,-152138],
  [2,0,1,0,-170733],[2,-1,0,0,-204586],[0,1,-1,0,-129620],[1,0,0,0,108743]
];

export function moonPosition(jd) {
  const jdTT = jdUtToTt(jd);
  const t = (jdTT - 2451545.0) / 36525.0;
  const t2 = t * t, t3 = t2 * t, t4 = t3 * t;
  const lp = norm360(218.3164477 + 481267.88123421 * t - 0.0015786 * t2 + t3 / 538841 - t4 / 65194000);
  const d  = norm360(297.8501921 + 445267.1114034 * t - 0.0018819 * t2 + t3 / 545868 - t4 / 113065000);
  const m  = norm360(357.5291092 + 35999.0502909 * t - 0.0001536 * t2 + t3 / 24490000);
  const mp = norm360(134.9633964 + 477198.8675055 * t + 0.0087414 * t2 + t3 / 69699 - t4 / 14712000);
  const f  = norm360(93.2720950  + 483202.0175233 * t - 0.0036539 * t2 - t3 / 3526000 + t4 / 863310000);
  const e = 1 - 0.002516 * t - 0.0000074 * t2, e2 = e * e;
  const dr = d * DEG, mr = m * DEG, mpr = mp * DEG, fr = f * DEG;

  let sl = 0, sb = 0, sr = 0;
  for (const [a, b, c, g, k] of LON_TERMS) {
    const am = Math.abs(b);
    sl += k * (am === 1 ? e : am === 2 ? e2 : 1) * Math.sin(a * dr + b * mr + c * mpr + g * fr);
  }
  for (const [a, b, c, g, k] of LAT_TERMS) {
    const am = Math.abs(b);
    sb += k * (am === 1 ? e : am === 2 ? e2 : 1) * Math.sin(a * dr + b * mr + c * mpr + g * fr);
  }
  for (const [a, b, c, g, k] of DIST_TERMS) {
    const am = Math.abs(b);
    sr += k * (am === 1 ? e : am === 2 ? e2 : 1) * Math.cos(a * dr + b * mr + c * mpr + g * fr);
  }
  const lam = norm360(lp + sl / 1e6);
  const beta = sb / 1e6;
  const distKm = 385000.56 + sr / 1000;
  const omega = (125.04452 - 1934.136261 * t) * DEG;
  const lonApp = norm360(lam - (17.2 / 3600) * Math.sin(omega));
  const eps = (23.439291 - 0.0130042 * t) * DEG;
  const lr = lonApp * DEG, br = beta * DEG;
  const ra = norm360(Math.atan2(Math.sin(lr) * Math.cos(eps) - Math.tan(br) * Math.sin(eps), Math.cos(lr)) * RAD);
  const dec = Math.asin(Math.max(-1, Math.min(1, Math.sin(br) * Math.cos(eps) + Math.cos(br) * Math.sin(eps) * Math.sin(lr)))) * RAD;
  return { lonApp, ra, dec, distKm };
}

function moonAltitudeAboveHorizon(jd, lat, lon) {
  const pos = moonPosition(jd);
  const t = (jd - 2451545.0) / 36525.0;
  const gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t);
  const ha = (norm360(gmst + lon) - pos.ra) * DEG;
  const sinAlt = Math.sin(lat * DEG) * Math.sin(pos.dec * DEG) + Math.cos(lat * DEG) * Math.cos(pos.dec * DEG) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD;
  const parallax = Math.asin(6378.14 / pos.distKm) * RAD;
  const h0 = parallax - (34 / 60) - 0.2725 * parallax;
  return alt - h0;
}

function elongSigned(jd) {
  const d = norm360(moonPosition(jd).lonApp - sunLongitude(jd));
  return d > 180 ? d - 360 : d;
}

export function phaseNameKa(angle) {
  const a = norm360(angle);
  if (a < 7 || a >= 353) return 'ახალი მთვარე';
  if (a < 83) return 'მზარდი ნამგალი';
  if (a < 97) return 'პირველი მეოთხედი';
  if (a < 173) return 'მზარდი მთვარე';
  if (a < 187) return 'სავსე მთვარე';
  if (a < 263) return 'კლებადი მთვარე';
  if (a < 277) return 'ბოლო მეოთხედი';
  return 'კლებადი ნამგალი';
}

const monthCache = new Map();

export function clearAstroCaches() {
  monthCache.clear();
  scheduleCache.clear();
  astroDayCache.clear();
}

export function computeLunarMonth(year, month, city) {
  const key = `${city.id}-${year}-${month}`;
  if (monthCache.has(key)) return monthCache.get(key);

  const tzFirst = getCityOffsetHoursAt(city, year, month, 1);
  const nDays = daysInMonth(year, month);
  const jdMonthStart = julianDay(year, month, 1, -tzFirst);
  const jdStart = jdMonthStart - 34;
  const jdEnd = jdMonthStart + nDays + 2;

  const newMoons = [];
  let jd = jdStart, prevE = elongSigned(jd);
  while (jd < jdEnd) {
    const jn = jd + 0.5, curE = elongSigned(jn);
    if (prevE < 0 && curE >= 0 && (curE - prevE) < 90) {
      let a = jd, b = jn;
      for (let i = 0; i < 22; i++) {
        const mid = 0.5 * (a + b);
        if (elongSigned(mid) < 0) a = mid; else b = mid;
      }
      newMoons.push(0.5 * (a + b));
    }
    prevE = curE; jd = jn;
  }

  const rises = [];
  const step = 1 / 48;
  jd = jdStart;
  let prevA = moonAltitudeAboveHorizon(jd, city.lat, city.lon);
  while (jd < jdEnd) {
    const jn = jd + step, curA = moonAltitudeAboveHorizon(jn, city.lat, city.lon);
    if (prevA < 0 && curA >= 0) {
      let a = jd, b = jn;
      for (let i = 0; i < 16; i++) {
        const mid = 0.5 * (a + b);
        if (moonAltitudeAboveHorizon(mid, city.lat, city.lon) < 0) a = mid; else b = mid;
      }
      rises.push(0.5 * (a + b));
    }
    prevA = curA; jd = jn;
  }

  const combined = [...newMoons.map((t) => [t, true]), ...rises.map((t) => [t, false])].sort((a, b) => a[0] - b[0]);
  const events = [];
  let curDay = 0;
  for (const [t, isNm] of combined) {
    if (isNm) curDay = 1;
    else if (curDay > 0) curDay = Math.min(30, curDay + 1);
    if (curDay > 0) events.push({ jd: t, lunarDay: curDay, isNewMoon: isNm });
  }

  const result = [];
  for (let d = 1; d <= nDays; d++) {
    const jd0 = julianDay(year, month, d, -getCityOffsetHoursAt(city, year, month, d));
    const jd1 = jd0 + 1;
    let startLunarDay = 1;
    for (const ev of events) {
      if (ev.jd < jd0) startLunarDay = ev.lunarDay;
      else break;
    }
    const transitions = events
      .filter((ev) => ev.jd >= jd0 && ev.jd < jd1)
      .map((ev) => ({
        lunarDay: ev.lunarDay,
        minutes: Math.max(0, Math.min(1439, Math.round((ev.jd - jd0) * 1440))),
        isNewMoon: ev.isNewMoon
      }));

    const jdNoon = jd0 + 0.5;
    const moonN = moonPosition(jdNoon);
    const sunN = sunLongitude(jdNoon);
    const phaseAngle = norm360(moonN.lonApp - sunN);
    const illumination = Math.max(0, Math.min(100, Math.round((1 - Math.cos(phaseAngle * DEG)) * 50)));
    const zodiacAtNoon = Math.floor(moonN.lonApp / 30) % 12;

    const signStart = Math.floor(moonPosition(jd0).lonApp / 30) % 12;
    const signEnd = Math.floor(moonPosition(jd1).lonApp / 30) % 12;
    let zodiacTransition = null;
    if (signStart !== signEnd) {
      let a = jd0, b = jd1;
      for (let i = 0; i < 16; i++) {
        const mid = 0.5 * (a + b);
        if (Math.floor(moonPosition(mid).lonApp / 30) % 12 === signStart) a = mid; else b = mid;
      }
      zodiacTransition = { signIndex: signEnd, minutes: Math.max(0, Math.min(1439, Math.round((0.5 * (a + b) - jd0) * 1440))) };
    }

    const allLunarDays = [startLunarDay];
    for (const t of transitions) if (t.lunarDay !== allLunarDays[allLunarDays.length - 1]) allLunarDays.push(t.lunarDay);

    result.push({
      year, month, day: d,
      weekdayKa: weekdayKaFromDate(year, month, d),
      isoDow: isoDayOfWeek(year, month, d),
      startLunarDay,
      transitions,
      allLunarDays,
      zodiacSignIndexAtNoon: zodiacAtNoon,
      zodiacTransition,
      illuminationPercent: illumination,
      phaseAngleDeg: phaseAngle,
      phaseNameKa: phaseNameKa(phaseAngle),
      isNewMoonDay: transitions.some((t) => t.isNewMoon),
      isFullMoonDay: Math.abs(phaseAngle - 180) < 7
    });
  }
  monthCache.set(key, result);
  return result;
}

export function computeLunarDay(y, m, d, city) {
  return computeLunarMonth(y, m, city)[d - 1];
}

// ==================== FAVORABILITY (Haircut & Garden) ====================
const HAIRCUT_GOOD = new Set([5, 8, 11, 13, 14, 19, 21, 22, 23, 26, 27, 28]);
const HAIRCUT_BAD = new Set([1, 2, 4, 9, 15, 18, 20, 24, 29, 30]);
const HAIRCUT_GOOD_S = new Set([1, 4, 5, 6, 9]);
const HAIRCUT_BAD_S = new Set([0, 3, 7, 11]);
const GARDEN_FERTILE = new Set([1, 3, 6, 7, 9, 11]);
const GARDEN_BARREN = new Set([0, 2, 4, 10]);
const GARDEN_BAD_D = new Set([9, 15, 29]);

// Lunar day active at nowMinutes (minutes since midnight, selected-city local time).
// A lunar day starts at its transition time, so the last transition at or before nowMinutes wins.
// When nowMinutes is null/omitted (a past/future day with no "now"), returns the day's starting lunar day.
export function activeLunarDay(info, nowMinutes = null) {
  if (nowMinutes == null) return info.startLunarDay;
  let day = info.startLunarDay;
  for (const t of info.transitions) {
    if (nowMinutes >= t.minutes) day = t.lunarDay;
  }
  return day;
}

export function lunarInfoForSelectedDay(info, selectedLunarDay, city) {
  let startMin = 0;
  let endMin = 1440;
  if (selectedLunarDay === info.startLunarDay) {
    startMin = 0;
    endMin = info.transitions.length ? info.transitions[0].minutes : 1440;
  } else {
    const idx = info.transitions.findIndex((t) => t.lunarDay === selectedLunarDay);
    if (idx < 0) return info;
    startMin = info.transitions[idx].minutes;
    endMin = idx + 1 < info.transitions.length ? info.transitions[idx + 1].minutes : 1440;
  }
  const midHourLocal = ((startMin + endMin) / 2) / 60;
  const off = getCityOffsetHoursAt(city, info.year, info.month, info.day);
  const jdMid = julianDay(info.year, info.month, info.day, midHourLocal - off);
  const moonPos = moonPosition(jdMid);
  const sunLon = sunLongitude(jdMid);
  const phaseAngleDeg = norm360(moonPos.lonApp - sunLon);
  const illuminationPercent = Math.max(0, Math.min(100, Math.round((1 - Math.cos(phaseAngleDeg * DEG)) * 50)));
  const zodiacSignIndexAtNoon = Math.floor(moonPos.lonApp / 30) % 12;
  return {
    ...info,
    zodiacSignIndexAtNoon,
    illuminationPercent,
    phaseAngleDeg,
    phaseNameKa: phaseNameKa(phaseAngleDeg),
    isNewMoonDay: selectedLunarDay === 1 || phaseAngleDeg < 7 || phaseAngleDeg > 353,
    isFullMoonDay: Math.abs(phaseAngleDeg - 180) < 7
  };
}

export function haircutBreakdown(info, nowMinutes = null, overrideLunarDay = null) {
  const ld = overrideLunarDay != null ? overrideLunarDay : activeLunarDay(info, nowMinutes);
  const sign = info.zodiacSignIndexAtNoon;
  const isNew = ld === 1 || info.phaseAngleDeg < 7 || info.phaseAngleDeg > 353;
  const isFull = Math.abs(info.phaseAngleDeg - 180) < 7;
  const waxing = info.phaseAngleDeg >= 5 && info.phaseAngleDeg <= 175;
  const phaseFactor = (isNew || isFull)
    ? { labelKa: 'ფაზა', detailKa: isNew ? 'ახალმთვარეობა' : 'სავსემთვარეობა', status: 'bad' }
    : waxing
      ? { labelKa: 'ფაზა', detailKa: 'მზარდი (სწრაფი ზრდა)', status: 'good' }
      : { labelKa: 'ფაზა', detailKa: 'კლებადი (ნელი ზრდა)', status: 'neutral' };
  const signFactor = HAIRCUT_GOOD_S.has(sign)
    ? { labelKa: 'ნიშანი', detailKa: ZODIAC_KA[sign], status: 'good' }
    : HAIRCUT_BAD_S.has(sign)
      ? { labelKa: 'ნიშანი', detailKa: ZODIAC_KA[sign], status: 'bad' }
      : { labelKa: 'ნიშანი', detailKa: ZODIAC_KA[sign], status: 'neutral' };
  const dayOrd = formatLunarDayOrdinal(ld);
  const lunarDayFactor = HAIRCUT_GOOD.has(ld)
    ? { labelKa: 'მთვ. დღე', detailKa: `${dayOrd} დღე`, status: 'good' }
    : HAIRCUT_BAD.has(ld)
      ? { labelKa: 'მთვ. დღე', detailKa: `${dayOrd} დღე`, status: 'bad' }
      : { labelKa: 'მთვ. დღე', detailKa: `${dayOrd} დღე`, status: 'neutral' };
  let score = 0;
  if (HAIRCUT_GOOD.has(ld)) score += 2;
  if (HAIRCUT_BAD.has(ld)) score -= 2;
  if (HAIRCUT_GOOD_S.has(sign)) score += 1;
  if (HAIRCUT_BAD_S.has(sign)) score -= 1;
  if (isNew || isFull) score -= 1;
  const overall = score >= 1 ? 'good' : score <= -2 ? 'bad' : 'neutral';
  const sts = [phaseFactor.status, signFactor.status, lunarDayFactor.status];
  return { overall, phaseFactor, signFactor, lunarDayFactor, hasConflict: sts.includes('good') && sts.includes('bad') };
}

export function gardenBreakdown(info, nowMinutes = null, overrideLunarDay = null) {
  const ld = overrideLunarDay != null ? overrideLunarDay : activeLunarDay(info, nowMinutes);
  const sign = info.zodiacSignIndexAtNoon;
  const isNew = ld === 1 || info.phaseAngleDeg < 7 || info.phaseAngleDeg > 353;
  const isFull = Math.abs(info.phaseAngleDeg - 180) < 7;
  const waxing = info.phaseAngleDeg >= 5 && info.phaseAngleDeg <= 175;
  const phaseFactor = isNew
    ? { labelKa: 'ფაზა', detailKa: 'ახალმთვარეობა (დასვენება)', status: 'bad' }
    : isFull
      ? { labelKa: 'ფაზა', detailKa: 'სავსემთვარეობა (დასვენება)', status: 'bad' }
      : waxing
        ? { labelKa: 'ფაზა', detailKa: 'მზარდი (მიწისზედა)', status: 'good' }
        : { labelKa: 'ფაზა', detailKa: 'კლებადი (ფესვოვანი)', status: 'neutral' };
  const signFactor = GARDEN_FERTILE.has(sign)
    ? { labelKa: 'ნიშანი', detailKa: `${ZODIAC_KA[sign]} (ნაყოფიერი)`, status: 'good' }
    : GARDEN_BARREN.has(sign)
      ? { labelKa: 'ნიშანი', detailKa: `${ZODIAC_KA[sign]} (მწირი)`, status: 'bad' }
      : { labelKa: 'ნიშანი', detailKa: ZODIAC_KA[sign], status: 'neutral' };
  const dayOrd = formatLunarDayOrdinal(ld);
  const lunarDayFactor = GARDEN_BAD_D.has(ld)
    ? { labelKa: 'მთვ. დღე', detailKa: `${dayOrd} (კრიტიკული)`, status: 'bad' }
    : { labelKa: 'მთვ. დღე', detailKa: `${dayOrd} დღე`, status: 'neutral' };
  const overall = (isNew || isFull || GARDEN_BAD_D.has(ld)) ? 'bad'
    : GARDEN_FERTILE.has(sign) ? 'good'
    : GARDEN_BARREN.has(sign) ? 'bad' : 'neutral';
  const sts = [phaseFactor.status, signFactor.status, lunarDayFactor.status];
  return { overall, phaseFactor, signFactor, lunarDayFactor, hasConflict: sts.includes('good') && sts.includes('bad') };
}

export function haircutRating(info, nowMinutes = null) {
  return haircutBreakdown(info, nowMinutes).overall;
}

export function gardenRating(info, nowMinutes = null) {
  return gardenBreakdown(info, nowMinutes).overall;
}

export const FAV_LABEL = { good: 'ხელსაყრელი', neutral: 'ნეიტრალური', bad: 'არასასურველი' };
export const FAV_COLOR = { good: '#5DD39E', neutral: '#E6C27A', bad: '#E68383' };

// ==================== PLANETARY HOURS ====================
export const CHALDEAN_PLANETS = [
  { id: 'saturn', symbol: '♄', nameKa: 'სატურნი', hourTitleKa: 'სატურნის საათი' },
  { id: 'jupiter', symbol: '♃', nameKa: 'იუპიტერი', hourTitleKa: 'იუპიტერის საათი' },
  { id: 'mars', symbol: '♂', nameKa: 'მარსი', hourTitleKa: 'მარსის საათი' },
  { id: 'sun', symbol: '☉', nameKa: 'მზე', hourTitleKa: 'მზის საათი' },
  { id: 'venus', symbol: '♀', nameKa: 'ვენერა', hourTitleKa: 'ვენერას საათი' },
  { id: 'mercury', symbol: '☿', nameKa: 'მერკური', hourTitleKa: 'მერკურის საათი' },
  { id: 'moon', symbol: '☽', nameKa: 'მთვარე', hourTitleKa: 'მთვარის საათი' }
];

const RULER_BY_ISO_DOW = { 7: 'sun', 1: 'moon', 2: 'mars', 3: 'mercury', 4: 'jupiter', 5: 'venus', 6: 'saturn' };

function sunriseSunsetMin(y, m, d, city) {
  const tz = getCityOffsetHoursAt(city, y, m, d);
  const jdNoon = julianDay(y, m, d, 12);
  const t = (jdNoon - 2451545.0) / 36525.0;
  const l0 = norm360(280.46646 + t * (36000.76983 + t * 0.0003032));
  const mAnom = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const mr = mAnom * DEG;
  const eqCtr = Math.sin(mr) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mr) * (0.019993 - 0.000101 * t) + Math.sin(3 * mr) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const appLon = l0 + eqCtr - 0.00569 - 0.00478 * Math.sin(omega * DEG);
  const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega * DEG);
  const decl = Math.asin(Math.sin(eps * DEG) * Math.sin(appLon * DEG));
  const yv = Math.pow(Math.tan(eps * DEG / 2), 2);
  const l0r = l0 * DEG;
  const eqTime = 4 * RAD * (yv * Math.sin(2 * l0r) - 2 * e * Math.sin(mr) + 4 * e * yv * Math.sin(mr) * Math.cos(2 * l0r) - 0.5 * yv * yv * Math.sin(4 * l0r) - 1.25 * e * e * Math.sin(2 * mr));
  const cosHa = (Math.cos(90.833 * DEG) / (Math.cos(city.lat * DEG) * Math.cos(decl))) - Math.tan(city.lat * DEG) * Math.tan(decl);
  const ha = Math.acos(Math.max(-1, Math.min(1, cosHa))) * RAD;
  const noon = 720 - 4 * city.lon - eqTime + tz * 60;
  return [Math.max(0, Math.min(1439, Math.round(noon - 4 * ha))), Math.max(0, Math.min(1439, Math.round(noon + 4 * ha)))];
}

const scheduleCache = new Map();

export function computePlanetarySchedule(y, m, d, city) {
  const key = `${city.id}-${y}-${m}-${d}`;
  if (scheduleCache.has(key)) return scheduleCache.get(key);
  const [sunrise, sunset] = sunriseSunsetMin(y, m, d, city);
  const nextDt = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = nextDt.getUTCFullYear(), nm = nextDt.getUTCMonth() + 1, nd = nextDt.getUTCDate();
  const [nextRise] = sunriseSunsetMin(ny, nm, nd, city);
  const todayOff = getCityOffsetHoursAt(city, y, m, d);
  const nextOff = getCityOffsetHoursAt(city, ny, nm, nd);
  const dstAdjMin = Math.round((todayOff - nextOff) * 60);
  const dayH = Math.max(12, sunset - sunrise) / 12;
  const nightH = Math.max(12, nextRise + 1440 + dstAdjMin - sunset) / 12;
  const rulerId = RULER_BY_ISO_DOW[isoDayOfWeek(y, m, d)];
  const startIdx = CHALDEAN_PLANETS.findIndex((p) => p.id === rulerId);
  const slots = [];
  for (let i = 0; i < 12; i++) {
    slots.push({ index: i + 1, isDayHour: true, planet: CHALDEAN_PLANETS[(startIdx + i) % 7], startMin: Math.round(sunrise + i * dayH), endMin: Math.round(sunrise + (i + 1) * dayH) });
  }
  for (let i = 0; i < 12; i++) {
    slots.push({ index: 13 + i, isDayHour: false, planet: CHALDEAN_PLANETS[(startIdx + 12 + i) % 7], startMin: Math.round(sunset + i * nightH), endMin: Math.round(sunset + (i + 1) * nightH) });
  }
  const out = { sunrise, sunset, dayRuler: CHALDEAN_PLANETS[startIdx], slots };
  scheduleCache.set(key, out);
  return out;
}

export function getCurrentPlanetarySlot(nowCity, city) {
  const sched = computePlanetarySchedule(nowCity.year, nowCity.month, nowCity.day, city);
  const nowMin = nowCity.hour * 60 + nowCity.minute;
  if (nowMin < sched.sunrise) {
    const prev = new Date(Date.UTC(nowCity.year, nowCity.month - 1, nowCity.day - 1));
    const ySched = computePlanetarySchedule(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate(), city);
    const sh = nowMin + 1440;
    const slot = ySched.slots.find((s) => sh >= s.startMin && sh < s.endMin) || ySched.slots[23];
    return { slot, remainingMin: Math.max(1, slot.endMin - sh) };
  }
  const slot = sched.slots.find((s) => nowMin >= s.startMin && nowMin < s.endMin) || sched.slots[23];
  return { slot, remainingMin: Math.max(1, slot.endMin - nowMin) };
}

// ==================== ASTRO EVENTS (Void of Course + 8 Retrograde Planets) ====================
const ELEMENTS = {
  mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus:   [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  earth:   [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  mars:    [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.20248019, -0.00002864, 0.04853590, 0.00018026, 1.29861416, -0.00322699, 34.33479152, 3034.90371757, 14.27495244, 0.18199196, 100.29282654, 0.13024619],
  saturn:  [9.54149883, -0.00003065, 0.05550825, -0.00032044, 2.49424102, 0.00451969, 50.07571329, 1222.11494724, 92.86136063, 0.54179478, 113.63998702, -0.25015002],
  uranus:  [19.18797948, -0.00020455, 0.04685740, -0.00001550, 0.77298127, -0.00180155, 314.20276625, 428.49512595, 172.43404441, 0.09266985, 73.96250215, 0.05739699],
  neptune: [30.06952752, 0.00006447, 0.00895439, 0.00000818, 1.77005520, 0.00022400, 304.22289287, 218.46515314, 46.68158724, 0.01009938, 131.78635853, -0.00606302],
  pluto:   [39.48211675, -0.00031596, 0.24882730, 0.00005170, 17.14001206, 0.00004818, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482]
};

const ASTRO_PLANETS = [
  { id: 'sun', symbol: '☉', nameKa: 'მზე' },
  { id: 'mercury', symbol: '☿', nameKa: 'მერკური' },
  { id: 'venus', symbol: '♀', nameKa: 'ვენერა' },
  { id: 'mars', symbol: '♂', nameKa: 'მარსი' },
  { id: 'jupiter', symbol: '♃', nameKa: 'იუპიტერი' },
  { id: 'saturn', symbol: '♄', nameKa: 'სატურნი' },
  { id: 'uranus', symbol: '♅', nameKa: 'ურანი' },
  { id: 'neptune', symbol: '♆', nameKa: 'ნეპტუნი' },
  { id: 'pluto', symbol: '♇', nameKa: 'პლუტონი' }
];

const ASPECTS = [
  [0, 'შეერთება'], [60, 'სექსტილი'], [90, 'კვადრატი'], [120, 'ტრინი'],
  [180, 'ოპოზიცია'], [240, 'ტრინი'], [270, 'კვადრატი'], [300, 'სექსტილი']
];

const TABLE_2B = {
  jupiter: [-0.00012452, 0.06064060, -0.35635438, 38.35125000],
  saturn:  [ 0.00025899, -0.13434469, 0.87320147, 38.35125000],
  uranus:  [ 0.00058331, -0.97731848, 0.17689245,  7.67025000],
  neptune: [-0.00041348,  0.68346318, -0.10162547, 7.67025000]
};

let vocTraditional7 = false;
export function setVocTraditional7(enabled) {
  const b = Boolean(enabled);
  if (vocTraditional7 !== b) {
    vocTraditional7 = b;
    astroDayCache.clear();
  }
}
export function isVocTraditional7() { return vocTraditional7; }

export function helioXYZ(key, jdTT) {
  const t = (jdTT - 2451545.0) / 36525.0;
  const el = ELEMENTS[key];
  const a = el[0] + el[1] * t, e = el[2] + el[3] * t, inc = (el[4] + el[5] * t) * DEG;
  const l = norm360(el[6] + el[7] * t), wbar = norm360(el[8] + el[9] * t), om = norm360(el[10] + el[11] * t);
  const w = (wbar - om) * DEG;
  let mDeg = norm360(l - wbar);
  const p2b = TABLE_2B[key];
  if (p2b) mDeg = norm360(mDeg + p2b[0] * t * t + p2b[1] * Math.cos(p2b[3] * t * DEG) + p2b[2] * Math.sin(p2b[3] * t * DEG));
  let m = mDeg * DEG;
  if (m > Math.PI) m -= 2 * Math.PI;
  let E = m;
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cO = Math.cos(om * DEG), sO = Math.sin(om * DEG), cw = Math.cos(w), sw = Math.sin(w), cI = Math.cos(inc), sI = Math.sin(inc);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    (sw * sI) * xp + (cw * sI) * yp
  ];
}

export function geoLon(id, jd) {
  if (id === 'sun') return sunLongitude(jd);
  const jdTT = jdUtToTt(jd);
  const earth = helioXYZ('earth', jdTT);
  const p0 = helioXYZ(id, jdTT);
  const distAU = Math.hypot(p0[0] - earth[0], p0[1] - earth[1], p0[2] - earth[2]);
  const p = helioXYZ(id, jdTT - distAU * 0.0057755183);
  const lonJ2000 = Math.atan2(p[1] - earth[1], p[0] - earth[0]) * RAD;
  const t = (jdTT - 2451545.0) / 36525.0;
  const pA = 1.396971278 * t + 0.000308889 * t * t + 0.000000021 * t * t * t;
  const nut = -0.00478 * Math.sin((125.04 - 1934.136 * t) * DEG);
  return norm360(lonJ2000 + pA + nut);
}

export function signedDiff(a, b) {
  let d = ((a - b + 180) % 360 + 360) % 360 - 180;
  return d;
}

const astroDayCache = new Map();

export function computeAstroEvents(y, m, d, city) {
  const key = `${city.id}-${vocTraditional7 ? '7' : '10'}-${y}-${m}-${d}`;
  if (astroDayCache.has(key)) return astroDayCache.get(key);
  const nextDt = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = nextDt.getUTCFullYear(), nm = nextDt.getUTCMonth() + 1, nd = nextDt.getUTCDate();
  const tz0 = getCityOffsetHoursAtDateTime(city, y, m, d, 0, 0);
  const tzNext = getCityOffsetHoursAtDateTime(city, ny, nm, nd, 0, 0);
  const tzNoon = getCityOffsetHoursAtDateTime(city, y, m, d, 12, 0);
  const jd0 = julianDay(y, m, d, -tz0), jd1 = julianDay(ny, nm, nd, -tzNext), jdNoon = julianDay(y, m, d, 12 - tzNoon);

  const retrogradePlanets = [];
  for (const p of ASTRO_PLANETS.slice(1)) {
    const l1 = geoLon(p.id, jdNoon - 0.5), l2 = geoLon(p.id, jdNoon + 0.5);
    if (signedDiff(l2, l1) < 0) {
      retrogradePlanets.push({ planet: p, zodiacSignIndex: Math.floor(geoLon(p.id, jdNoon) / 30) % 12 });
    }
  }

  const findExit = (startJd) => {
    const s0 = Math.floor(moonPosition(startJd).lonApp / 30) % 12;
    let j = startJd;
    while (j < startJd + 3.5) {
      const jn = j + 1 / 24;
      if (Math.floor(moonPosition(jn).lonApp / 30) % 12 !== s0) {
        let a = j, b = jn;
        for (let i = 0; i < 14; i++) {
          const mid = 0.5 * (a + b);
          if (Math.floor(moonPosition(mid).lonApp / 30) % 12 === s0) a = mid; else b = mid;
        }
        return [0.5 * (a + b), s0];
      }
      j = jn;
    }
    return [startJd + 2.5, s0];
  };
  const findEnter = (startJd) => {
    const s0 = Math.floor(moonPosition(startJd).lonApp / 30) % 12;
    let j = startJd;
    while (j > startJd - 3.5) {
      const jp = j - 1 / 24;
      if (Math.floor(moonPosition(jp).lonApp / 30) % 12 !== s0) {
        let a = jp, b = j;
        for (let i = 0; i < 14; i++) {
          const mid = 0.5 * (a + b);
          if (Math.floor(moonPosition(mid).lonApp / 30) % 12 !== s0) a = mid; else b = mid;
        }
        return 0.5 * (a + b);
      }
      j = jp;
    }
    return startJd - 2.5;
  };
  const vocForPassage = (enterJd, exitJd, signIdx) => {
    let lastJd = -1, lastP = ASTRO_PLANETS[0], lastAsp = '';
    const vocList = vocTraditional7 ? ASTRO_PLANETS.slice(0, 6) : ASTRO_PLANETS;
    for (const p of vocList) {
      let j = enterJd;
      let prev = norm360(moonPosition(j).lonApp - geoLon(p.id, j));
      while (j < exitJd) {
        const jn = Math.min(j + 1 / 24, exitJd);
        const cur = norm360(moonPosition(jn).lonApp - geoLon(p.id, jn));
        for (const [target, name] of ASPECTS) {
          const d1 = signedDiff(prev, target), d2 = signedDiff(cur, target);
          if (((d1 <= 0 && d2 >= 0) || (d1 >= 0 && d2 <= 0)) && Math.abs(d2 - d1) < 30) {
            let a = j, b = jn, fa = d1;
            for (let i = 0; i < 12; i++) {
              const mid = 0.5 * (a + b);
              const fm = signedDiff(norm360(moonPosition(mid).lonApp - geoLon(p.id, mid)), target);
              if ((fa <= 0 && fm <= 0) || (fa >= 0 && fm >= 0)) { a = mid; fa = fm; } else b = mid;
            }
            const ex = 0.5 * (a + b);
            if (ex > lastJd && ex < exitJd - 1 / 1440) { lastJd = ex; lastP = p; lastAsp = name; }
          }
        }
        prev = cur; j = jn;
      }
    }
    return lastJd > 0 ? { startJd: lastJd, endJd: exitJd, signIdx, planet: lastP, aspectNameKa: lastAsp } : null;
  };

  const windows = [];
  const enter1 = findEnter(jd0);
  const [exit1, sign1] = findExit(jd0);
  const w1 = vocForPassage(enter1, exit1, sign1);
  if (w1) windows.push(w1);
  if (exit1 < jd1) {
    const [exit2, sign2] = findExit(exit1 + 0.01);
    const w2 = vocForPassage(exit1, exit2, sign2);
    if (w2) windows.push(w2);
  }

  const voidOfCourseIntervals = [];
  for (const w of windows) {
    const cs = Math.max(w.startJd, jd0), ce = Math.min(w.endJd, jd1);
    if (ce > cs + 1 / 1440) {
      voidOfCourseIntervals.push({
        startMin: Math.max(0, Math.min(1439, Math.round((cs - jd0) * 1440))),
        endMin: Math.max(1, Math.min(1440, Math.round((ce - jd0) * 1440))),
        zodiacSignIndex: w.signIdx,
        lastAspectPlanet: w.planet,
        lastAspectNameKa: w.aspectNameKa
      });
    }
  }
  const out = { retrogradePlanets, voidOfCourseIntervals };
  astroDayCache.set(key, out);
  return out;
}

// ==================== NUMEROLOGY ====================
export const CELL_TITLES_KA = {
  1: 'ხასიათი და ნებისყოფა', 2: 'ენერგია', 3: 'ინტერესი და მეცნიერება',
  4: 'ჯანმრთელობა', 5: 'ლოგიკა და ინტუიცია', 6: 'შრომისმოყვარეობა',
  7: 'იღბალი', 8: 'მოვალეობის გრძნობა', 9: 'გონება და მეხსიერება'
};
export const CELL_SHORT_KA = {
  1: 'ხასიათი', 2: 'ენერგია', 3: 'ინტერესი', 4: 'ჯანმრთ.', 5: 'ლოგიკა',
  6: 'შრომა', 7: 'იღბალი', 8: 'მოვალეობა', 9: 'გონება'
};

const digitSum = (n) => String(Math.abs(n)).split('').reduce((s, c) => s + (+c), 0);
const lineLevel = (c) => c <= 1 ? 'სუსტი' : c === 2 ? 'საშუალო' : c === 3 ? 'კარგი' : c === 4 ? 'ძლიერი' : 'ძალიან ძლიერი';

export function calcNumerology(y, m, d) {
  const s = `${d}${m}${y}`;
  const n1 = digitSum(s), n2 = digitSum(n1);
  const n3 = Math.abs(n1 - 2 * (+String(d)[0])), n4 = digitSum(n3);
  const all = `${s}${n1}${n2}${n3}${n4}`;
  const counts = {};
  for (let k = 1; k <= 9; k++) counts[k] = [...all].filter((ch) => ch === String(k)).length;
  let lp = n1;
  while (lp > 9 && lp !== 11 && lp !== 22 && lp !== 33) lp = digitSum(lp);
  const lpDisplay = lp === 11 ? '11/2' : lp === 22 ? '22/4' : lp === 33 ? '33/6' : String(lp);
  // Exact tragos.ru/numerology/psychoenergetics formula: single-digit digital root (1..9) of birth date digits
  let energyRoot = n1;
  while (energyRoot > 9) energyRoot = digitSum(energyRoot);
  const psychoTypeId = (energyRoot === 1 || energyRoot === 2) ? 'vampir'
    : (energyRoot === 3 || energyRoot === 6 || energyRoot === 8) ? 'neutral'
    : (energyRoot === 5 || energyRoot === 7) ? 'donor'
    : energyRoot === 9 ? 'light-magician' : 'dark-magician';
  const lines = [
    ['მიზანდასახულობა', '1–4–7', counts[1] + counts[4] + counts[7]],
    ['ოჯახისუნარიანობა', '2–5–8', counts[2] + counts[5] + counts[8]],
    ['სტაბილურობა', '3–6–9', counts[3] + counts[6] + counts[9]],
    ['თვითშეფასება', '1–2–3', counts[1] + counts[2] + counts[3]],
    ['მატერიალური დამოუკიდებლობა', '4–5–6', counts[4] + counts[5] + counts[6]],
    ['ნიჭი', '7–8–9', counts[7] + counts[8] + counts[9]],
    ['ტემპერამენტი', '3–5–7', counts[3] + counts[5] + counts[7]],
    ['სულიერება', '1–5–9', counts[1] + counts[5] + counts[9]]
  ].map(([titleKa, digitsLabel, strength]) => ({ titleKa, digitsLabel, strength, levelKa: lineLevel(strength) }));

  return { n1, n2, n3, n4, counts, lifePathKey: String(lp), lifePathDisplay: lpDisplay, psychoTypeId, lines };
}

export function calcCompatibility(d1, d2) {
  const p1 = calcNumerology(d1.y, d1.m, d1.d), p2 = calcNumerology(d2.y, d2.m, d2.d);
  const cDiff = Math.abs(p1.counts[1] - p2.counts[1]);
  const charScore = (p1.counts[1] === 3 || p2.counts[1] === 3) ? 90 : cDiff === 1 ? 88 : (cDiff === 0 && p1.counts[1] <= 2) ? 82 : (cDiff === 0 && p1.counts[1] >= 4) ? 58 : cDiff === 2 ? 75 : 65;
  const e1 = p1.counts[2], e2 = p2.counts[2];
  const energyScore = ((e1 >= 2 && e2 <= 1) || (e2 >= 2 && e1 <= 1)) ? 92 : (e1 >= 2 && e2 >= 2) ? 84 : (e1 + e2 === 2) ? 76 : 60;
  const f1 = p1.lines[1].strength, f2 = p2.lines[1].strength, fDiff = Math.abs(f1 - f2);
  const famScore = (f1 >= 3 && f2 >= 3) ? 94 : (fDiff <= 1 && f1 + f2 >= 4) ? 84 : fDiff <= 2 ? 74 : 62;
  const tDiff = Math.abs(p1.lines[6].strength - p2.lines[6].strength);
  const tempScore = tDiff === 0 ? 92 : tDiff === 1 ? 84 : tDiff === 2 ? 72 : 58;
  const lp1 = p1.n2 > 9 ? digitSum(p1.n2) : p1.n2, lp2 = p2.n2 > 9 ? digitSum(p2.n2) : p2.n2;
  const sameG = [[1,5,7],[2,4,8],[3,6,9]].some((g) => g.includes(lp1) && g.includes(lp2));
  const lpScore = lp1 === lp2 ? 86 : sameG ? 92 : [2,4].includes(Math.abs(lp1 - lp2)) ? 78 : 68;
  const lpSummary = lpScore >= 88
    ? `ბედის რიცხვები (${p1.lifePathDisplay} და ${p2.lifePathDisplay}) ერთ ჰარმონიულ ჯგუფშია — საერთო ცხოვრებისეული მიზნები.`
    : lpScore >= 76
      ? `კარგი ურთიერთგაგება (${p1.lifePathDisplay} და ${p2.lifePathDisplay}) — ერთმანეთისგან ბევრს სწავლობთ.`
      : `განსხვავებული ცხოვრებისეული გზები (${p1.lifePathDisplay} და ${p2.lifePathDisplay}), რაც ზრდისა და განვითარების საინტერესო გამოცდილებას იძლევა.`;
  const dims = [
    { titleKa: 'ბედის რიცხვების თანხვედრა', score: lpScore, summaryKa: lpSummary },
    { titleKa: 'ხასიათი და ნებისყოფა', score: charScore, summaryKa: charScore >= 85 ? 'ხასიათები ჰარმონიულად ავსებს ერთმანეთს.' : charScore >= 70 ? 'კარგი ბალანსია, შეთანხმებით ძლიერდება.' : 'ორივეს ძლიერი ნებისყოფა აქვს — მნიშვნელოვანია საზღვრების პატივისცემა.' },
    { titleKa: 'ენერგეტიკული ბალანსი', score: energyScore, summaryKa: energyScore >= 88 ? 'შესანიშნავი ენერგეტიკული გაცვლა.' : energyScore >= 75 ? 'სტაბილური და კომფორტული ენერგეტიკული ფონი.' : 'ორივეს სჭირდება პირადი სივრცე ძალების აღსადგენად.' },
    { titleKa: 'ოჯახისუნარიანობა', score: famScore, summaryKa: famScore >= 85 ? 'ოჯახური ღირებულებები და პასუხისმგებლობის გრძნობა მაღალ დონეზეა თანხვედრაში.' : famScore >= 72 ? 'კარგი საფუძველია სტაბილური ურთიერთობისთვის, საერთო წესებზე შეთანხმებით.' : 'ოჯახური ყოფის მიმართ განსხვავებული მოლოდინებია — საჭიროა ღია კომუნიკაცია.' },
    { titleKa: 'ტემპერამენტი', score: tempScore, summaryKa: tempScore >= 84 ? 'ემოციური ტემპერამენტი და რიტმი ახლოსაა — ადვილად უგებთ ერთმანეთს.' : tempScore >= 70 ? 'ტემპერამენტში მცირე სხვაობაა, რაც ურთიერთობას მრავალფეროვნებას მატებს.' : 'განსხვავებული ემოციური ტემპია — მნიშვნელოვანია ერთმანეთის რიტმის გათვალისწინება.' }
  ];
  const overall = Math.round(dims.reduce((s, x) => s + x.score, 0) / dims.length);
  const verdict = overall >= 85 ? 'ძალიან მაღალი შეთავსებადობა' : overall >= 75 ? 'კარგი და ჰარმონიული შეთავსებადობა' : overall >= 65 ? 'საშუალო შეთავსებადობა — მუშაობით ძლიერდება' : 'კონტრასტული წყვილი — საჭიროებს მოთმინებას';
  return { overall, verdict, dims };
}

function addYearsUtc(y, m, d, years) {
  const ny = y + years;
  const maxD = daysInMonth(ny, m);
  return { y: ny, m, d: Math.min(d, maxD) };
}

function addDaysUtc(y, m, d, days) {
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function calcDestinyWillGraph(y, m, d, nowObj) {
  const destinyDdmm = d * 100 + m;
  const destinyCode = String(destinyDdmm * y).padStart(7, '0');
  const destinyPoints = Array.from({ length: 9 }, (_, i) => +destinyCode[i % 7]);

  const willDdmm = +`${pad2(d)}${pad2(m)}`.replace(/0/g, '1');
  const willYear = +String(y).padStart(4, '0').replace(/0/g, '1');
  const willCode = String(willDdmm * willYear).padStart(7, '0');
  const willPoints = Array.from({ length: 9 }, (_, i) => +willCode[i % 7]);

  const allCoincide = destinyCode === willCode;
  const importantDates = [];

  if (!allCoincide) {
    for (let i = 0; i < 8; i++) {
      const dA = destinyPoints[i], wA = willPoints[i];
      const dB = destinyPoints[i + 1], wB = willPoints[i + 1];

      if (dA === wA && (i === 0 || destinyPoints[i - 1] !== willPoints[i - 1] || dB !== wB)) {
        const age = i * 12;
        importantDates.push({ ageYears: age, value: dA, date: addYearsUtc(y, m, d, age), roundedAge: age });
      }

      const diffA = dA - wA, diffB = dB - wB;
      if ((diffA > 0 && diffB < 0) || (diffA < 0 && diffB > 0)) {
        const t = diffA / (diffA - diffB);
        const age = i * 12 + t * 12;
        const val = dA + t * (dB - dA);
        importantDates.push({
          ageYears: age,
          value: val,
          date: addDaysUtc(y, m, d, Math.round(age * 365.2425)),
          roundedAge: Math.round(age)
        });
      }
    }
    if (destinyPoints[8] === willPoints[8] && destinyPoints[7] !== willPoints[7]) {
      importantDates.push({ ageYears: 96, value: destinyPoints[8], date: addYearsUtc(y, m, d, 96), roundedAge: 96 });
    }
  }

  let currentAgeYears = null, currentDestiny = null, currentWill = null;
  if (nowObj) {
    const diffDays = Math.round((Date.UTC(nowObj.year, nowObj.month - 1, nowObj.day) - Date.UTC(y, m - 1, d)) / 86400000);
    const rawAge = diffDays / 365.2425;
    if (rawAge >= 0 && rawAge <= 96) {
      currentAgeYears = rawAge;
      const seg = Math.max(0, Math.min(7, Math.floor(rawAge / 12)));
      const t = Math.max(0, Math.min(1, (rawAge - seg * 12) / 12));
      currentDestiny = destinyPoints[seg] + t * (destinyPoints[seg + 1] - destinyPoints[seg]);
      currentWill = willPoints[seg] + t * (willPoints[seg + 1] - willPoints[seg]);
    }
  }

  let currentSummaryKa = '';
  if (allCoincide) {
    currentSummaryKa = 'დაბადების თარიღში ნული არ ფიგურირებს — ბედისწერისა და ნების ხაზები მთელი ცხოვრების განმავლობაში ერთმანეთს ემთხვევა.';
  } else if (currentAgeYears === null) {
    currentSummaryKa = 'მიმდინარე პერიოდი: აირჩიე თარიღი 0–96 წლის დიაპაზონში მიმდინარე ეტაპის სანახავად.';
  } else if (Math.abs(currentDestiny - currentWill) < 0.35) {
    currentSummaryKa = `ახლა (${Math.floor(currentAgeYears)} წ.) ბედისწერა და ნება თანხვედრაშია — გარდამტეხი, მნიშვნელოვანი ეტაპია.`;
  } else if (currentWill > currentDestiny) {
    currentSummaryKa = `ახლა (${Math.floor(currentAgeYears)} წ.) ნების ხაზი სჭარბობს (${currentWill.toFixed(1)} vs ${currentDestiny.toFixed(1)}) — წარმატება პირად ინიციატივასა და აქტიურ მოქმედებაზეა დამოკიდებული.`;
  } else {
    currentSummaryKa = `ახლა (${Math.floor(currentAgeYears)} წ.) ბედისწერის ხაზი სჭარბობს (${currentDestiny.toFixed(1)} vs ${currentWill.toFixed(1)}) — გარე გარემოებები და ცხოვრებისეული ნაკადი უფრო ძლიერად მოქმედებს.`;
  }

  return {
    birthYear: y, destinyCode, willCode, destinyPoints, willPoints,
    allCoincide, importantDates, currentAgeYears, currentDestiny, currentWill, currentSummaryKa
  };
}

// ==================== 5-IN-1 HOROSCOPES ====================
export const RUNE_SYMBOLS = ['ᚠ','ᚢ','ᚦ','ᚨ','ᚱ','ᚲ','ᚷ','ᚹ','ᚺ','ᚾ','ᛁ','ᛃ','ᛇ','ᛈ','ᛉ','ᛊ','ᛏ','ᛒ','ᛖ','ᛗ','ᛚ','ᛜ','ᛟ','ᛞ'];
export const EASTERN_SYMBOLS = ['🐀','🐂','🐅','🐇','🐉','🐍','🐎','🐐','🐒','🐓','🐕','🐖'];
const ELEMENTS_KA = ['ხე', 'ცეცხლი', 'მიწა', 'მეტალი', 'წყალი'];

// Exact Chinese New Year transition MMDD dates (1900..2046) verified directly against tragos.ru/horoscopes/eastern
const CNY_MMDD_1900_2046 = [
  131, 219, 208, 129, 216, 204, 125, 213, 202, 122,
  210, 130, 218, 206, 126, 214, 203, 123, 211, 201,
  220, 208, 128, 216, 205, 224, 213, 202, 123, 210,
  130, 217, 206, 126, 214, 204, 124, 211, 131, 219,
  208, 127, 215, 205, 125, 213, 202, 122, 210, 129,
  217, 206, 127, 214, 203, 124, 212, 131, 218, 208,
  128, 215, 205, 125, 213, 202, 121, 209, 130, 217,
  206, 127, 215, 203, 123, 211, 131, 218, 207, 210,
  216, 205, 125, 213, 202, 220, 209, 129, 217, 206,
  127, 215, 204, 123, 210, 131, 219, 207, 128, 216,
  205, 124, 212, 201, 122, 209, 129, 218, 207, 126,
  214, 203, 123, 210, 131, 219, 208, 128, 216, 205,
  125, 212, 201, 122, 210, 129, 217, 206, 126, 213,
  203, 123, 211, 131, 219, 208, 128, 215, 204, 124,
  212, 201, 122, 210, 130, 217, 206
];

const RUNES_404_ERROR = 'წყაროზე (tragos.ru/horoscopes/runes) ამ თარიღისთვის ჩანაწერი არ არსებობს — საიტი აბრუნებს შეცდომას: 404. Страница не найдена (სასაზღვრო თარიღის ხარვეზი საიტზე).';
const DRUID_404_ERROR = 'წყაროზე (tragos.ru/horoscopes/druid) ამ თარიღისთვის ჩანაწერი არ არსებობს — საიტი აბრუნებს შეცდომას: 404. Страница не найдена (სასაზღვრო თარიღის ხარვეზი საიტზე).';
const EASTERN_LIMIT_ERROR = 'წყაროზე (tragos.ru/horoscopes/eastern) 1900 წლის 31 იანვრამდე თარიღებისთვის ჩანაწერი არ არსებობს — საიტი ცარიელ შედეგს აბრუნებს.';
const MAYAN_LIMIT_ERROR = 'წყაროზე (tragos.ru/horoscopes/mayan) მაიას ჰოროსკოპი ხელმისაწვდომია 1930 წლიდან — 1930-მდე თარიღებისთვის საიტი შედეგს არ აბრუნებს.';

export function calcHoroscopes(y, m, d) {
  const md = m * 100 + d;
  const inR = (a, b) => md >= a && md <= b;

  let ey = null;
  if (y >= 1900 && y <= 2046 && !(y === 1900 && md < CNY_MMDD_1900_2046[0])) {
    ey = md < CNY_MMDD_1900_2046[y - 1900] ? y - 1 : y;
  }
  const easternIndex = ey !== null ? (((ey - 1984) % 12) + 12) % 12 : null;
  const easternElementKa = ey !== null ? ELEMENTS_KA[Math.floor(((((ey - 1984) % 10) + 10) % 10) / 2)] : null;
  const easternErrorKa = ey === null ? EASTERN_LIMIT_ERROR : null;

  const druidSlug =
    (inR(102,110) || inR(705,713)) ? 'pixta' :
    (inR(112,123) || inR(715,724)) ? 'vyaz' :
    (inR(125,202) || inR(726,803)) ? 'kiparis' :
    (inR(204,207) || inR(805,812)) ? 'topol' :
    (inR(209,217) || inR(814,822)) ? 'kartas' :
    (inR(219,228) || inR(824,901)) ? 'sosna' :
    (inR(301,309) || inR(903,912)) ? 'iva' :
    (inR(311,319) || inR(913,922)) ? 'lipa' :
    (inR(322,330) || inR(924,1002)) ? 'oreshnik' :
    (inR(401,409) || inR(1004,1012)) ? 'ryabina' :
    (inR(411,419) || inR(1014,1022)) ? 'klyon' :
    (inR(421,429) || inR(1024,1101)) ? 'orex' :
    (inR(501,513) || inR(1103,1110)) ? 'zhasmin' :
    (inR(515,523) || inR(1112,1120)) ? 'kashtan' :
    (inR(525,602) || inR(1122,1130)) ? 'yasen' :
    (inR(604,612) || inR(1202,1210)) ? 'grab' :
    (inR(614,622) || inR(1212,1219)) ? 'inzhir' :
    md === 1221 ? 'buk' :
    (inR(625,703) || inR(1223,1230)) ? 'yablonya' : null;
  const druidErrorKa = druidSlug === null ? DRUID_404_ERROR : null;

  let mayanOffset = null;
  if (y >= 1930) {
    const daysDiff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2000, 0, 1)) / 86400000);
    mayanOffset = ((daysDiff % 20) + 20) % 20;
  }
  const mayanErrorKa = mayanOffset === null ? MAYAN_LIMIT_ERROR : null;

  const runeRanges = [
    [323,404,0],[406,420,1],[422,505,2],[507,520,3],[522,605,4],[607,621,5],[623,706,6],[708,722,7],
    [724,807,8],[809,822,9],[824,907,10],[909,922,11],[924,1007,12],[1009,1022,13],[1024,1106,14],[1108,1121,15],
    [1123,1206,16],[1208,1221,17],[1223,1231,18],[101,106,18],[107,120,19],[122,204,20],[206,219,21],[221,304,22],[306,321,23]
  ];
  let runeIndex = null;
  for (const [a, b, idx] of runeRanges) {
    if (inR(a, b)) { runeIndex = idx; break; }
  }
  const runeSymbol = runeIndex !== null ? RUNE_SYMBOLS[runeIndex] : null;
  const runeErrorKa = runeIndex === null ? RUNES_404_ERROR : null;

  const taroRanges = [
    [321,330],[331,410],[411,420],[421,430],[501,510],[511,521],[522,531],[601,610],[611,621],
    [622,701],[702,711],[712,722],[723,801],[802,812],[813,823],[824,902],[903,912],[913,923],
    [924,1002],[1003,1012],[1013,1023],[1024,1101],[1102,1112],[1113,1122],[1123,1202],[1203,1212],[1213,1221],
    [1222,1231],[101,110],[111,120],[121,130],[131,209],[210,219],[220,229],[301,310],[311,320]
  ];
  let taroIndex = 35;
  for (let i = 0; i < taroRanges.length; i++) {
    if (inR(taroRanges[i][0], taroRanges[i][1])) { taroIndex = i; break; }
  }

  return {
    easternIndex, easternElementKa, easternErrorKa,
    druidSlug, druidErrorKa,
    mayanOffset, mayanErrorKa,
    runeIndex, runeSymbol, runeErrorKa,
    taroIndex
  };
}

// ==================== LOVE / DESTINY CARDS ====================
const YEAR_PLANETS = [
  ['☿', 'მერკური', 'კომუნიკაცია, სწავლა, სწრაფი სიახლეები'],
  ['♀', 'ვენერა', 'სიყვარული, სილამაზე, სახლი და ფინანსები'],
  ['♂', 'მარსი', 'აქტივობა, ენერგია, ამბიცია და ქმედება'],
  ['♃', 'იუპიტერი', 'წარმატება, გაფართოება, ბარაქა და იღბალი'],
  ['♄', 'სატურნი', 'პასუხისმგებლობა, შრომა, გამოცდა და დისციპლინა'],
  ['♅', 'ურანი', 'მოულოდნელი ცვლილებები, თავისუფლება, იდეები'],
  ['♆', 'ნეპტუნი', 'ოცნებები, ინტუიცია, მოგზაურობა და სულიერება']
];

export const solarValue = (m, d) => Math.max(0, Math.min(52, 55 - (2 * m + d)));
export const isRedSuit = (sv) => (sv >= 1 && sv <= 13) || (sv >= 27 && sv <= 39);

function quadrate(deck) {
  const p1 = [[], [], [], []];
  let idx = 0;
  while (idx < 48) {
    for (let p = 0; p < 4; p++) { p1[p].push(deck[idx++], deck[idx++], deck[idx++]); }
  }
  for (let p = 0; p < 4; p++) p1[p].push(deck[idx++]);
  const mid = [...p1[3], ...p1[2], ...p1[1], ...p1[0]];
  const p2 = [[], [], [], []];
  for (let i = 0; i < 52; i++) p2[i % 4].push(mid[i]);
  return [...p2[3], ...p2[2], ...p2[1], ...p2[0]];
}

let spreadsCache = null;
function getSpreads() {
  if (spreadsCache) return spreadsCache;
  let cur = Array.from({ length: 52 }, (_, i) => i + 1);
  spreadsCache = [cur];
  for (let i = 0; i < 91; i++) { cur = quadrate(cur); spreadsCache.push(cur); }
  return spreadsCache;
}

export function calcLoveYearly(birth, today) {
  const birthSv = solarValue(birth.m, birth.d);
  const dailySv = solarValue(today.month, today.day);
  const bDateThisYear = new Date(Date.UTC(today.year, birth.m - 1, Math.min(birth.d, daysInMonth(today.year, birth.m))));
  const todayUtc = new Date(Date.UTC(today.year, today.month - 1, today.day));
  const lastB = bDateThisYear > todayUtc
    ? new Date(Date.UTC(today.year - 1, birth.m - 1, Math.min(birth.d, daysInMonth(today.year - 1, birth.m))))
    : bDateThisYear;
  const age = Math.max(0, Math.min(90, lastB.getUTCFullYear() - birth.y));
  const spread = getSpreads()[Math.max(1, Math.min(91, age + 1))];
  const pos = Math.max(0, spread.indexOf(birthSv === 0 ? 1 : birthSv));
  const periods = [];
  for (let i = 0; i < 7; i++) {
    const s = new Date(lastB.getTime() + i * 52 * 86400000);
    const e = i < 6 ? new Date(lastB.getTime() + ((i + 1) * 52 - 1) * 86400000) : new Date(Date.UTC(lastB.getUTCFullYear() + 1, lastB.getUTCMonth(), lastB.getUTCDate() - 1));
    periods.push({
      symbol: YEAR_PLANETS[i][0], nameKa: YEAR_PLANETS[i][1], themeKa: YEAR_PLANETS[i][2],
      cardSv: spread[(pos + i + 1) % 52],
      startStr: `${pad2(s.getUTCDate())}.${pad2(s.getUTCMonth() + 1)}`,
      endStr: `${pad2(e.getUTCDate())}.${pad2(e.getUTCMonth() + 1)}`,
      isCurrent: todayUtc >= s && todayUtc <= e
    });
  }
  return { birthSv, dailySv, age, periods };
}

function gridSeatLabel(pos) {
  if (pos >= 0 && pos <= 2) return `გვირგვინის ხაზი (#${pos + 1})`;
  const g = pos - 3;
  return `${YEAR_PLANETS[Math.floor(g / 7)][1]}ს რიგი • ${YEAR_PLANETS[g % 7][1]}ს სვეტი`;
}

export function calcLoveRelationship(b1, b2) {
  const sv1 = solarValue(b1.m, b1.d), sv2 = solarValue(b2.m, b2.d);
  if (sv1 === sv2) return { sv1, sv2, symbol: '✦', score: 88, titleKa: 'ტყუპი ბარათები (სარკისებური კავშირი)', text: 'თქვენ ერთი და იგივე დაბადების ბარათი გაქვთ — ღრმა ურთიერთგაგება და მსგავსი ხედვა გაქვთ.' };
  const defs = [
    ['☿', 84, 'მერკურის კავშირი', 'პირდაპირი მერკურის კავშირი (1 ბიჯი): საუბარი, იუმორის გრძნობა და გონებრივი სიახლოვე მთავარი ძალაა.'],
    ['♀', 94, 'ვენერას კავშირი', 'პირდაპირი ვენერას კავშირი (2 ბიჯი): ბუნებრივი სიმპათია, სითბო, ურთიერთზრუნვა და ესთეტიკური თანხვედრა.'],
    ['♂', 78, 'მარსის კავშირი', 'პირდაპირი მარსის კავშირი (3 ბიჯი): ძლიერი მიზიდულობა და ვნება; ენერგია საერთო მიზნებისკენ მიმართეთ.'],
    ['♃', 92, 'იუპიტერის კავშირი', 'პირდაპირი იუპიტერის კავშირი (4 ბიჯი): კეთილგანწყობა, მხარდაჭერა და ორივეს განვითარება.'],
    ['♄', 68, 'სატურნის კავშირი', 'პირდაპირი სატურნის კავშირი (5 ბიჯი): სერიოზული და კარმული კავშირი, რომელიც მოთმინებასა და პასუხისმგებლობას ასწავლის.'],
    ['♅', 80, 'ურანის კავშირი', 'პირდაპირი ურანის კავშირი (6 ბიჯი): მეგობრული და თავისუფლებაზე დაფუძნებული კავშირი.'],
    ['♆', 86, 'ნეპტუნის კავშირი', 'პირდაპირი ნეპტუნის კავშირი (7 ბიჯი): ღრმა ინტუიციური და რომანტიკული ბმა.']
  ];
  const make = (idx, spreadLbl, dirLbl) => {
    const [symbol, score, t, text] = defs[idx];
    return { sv1, sv2, symbol, score, titleKa: `${t} (${spreadLbl}, ${dirLbl})`, text };
  };
  const c1 = sv1 === 0 ? 1 : sv1, c2 = sv2 === 0 ? 1 : sv2;
  const spreads = getSpreads();
  const life = spreads[1];
  const lp1 = Math.max(0, life.indexOf(c1)), lp2 = Math.max(0, life.indexOf(c2));
  const lFwd = (((lp2 - lp1) % 52) + 52) % 52, lBwd = (((lp1 - lp2) % 52) + 52) % 52;
  if (lFwd >= 1 && lFwd <= 7) return make(lFwd - 1, 'ცხოვრების მატრიცა', 'A → B');
  if (lBwd >= 1 && lBwd <= 7) return make(lBwd - 1, 'ცხოვრების მატრიცა', 'B → A');

  const spirit = spreads[0];
  const sp1 = Math.max(0, spirit.indexOf(c1)), sp2 = Math.max(0, spirit.indexOf(c2));
  const sFwd = (((sp2 - sp1) % 52) + 52) % 52, sBwd = (((sp1 - sp2) % 52) + 52) % 52;
  if (sFwd >= 1 && sFwd <= 7) return make(sFwd - 1, 'სულიერი მატრიცა', 'A → B');
  if (sBwd >= 1 && sBwd <= 7) return make(sBwd - 1, 'სულიერი მატრიცა', 'B → A');

  const seat1 = gridSeatLabel(lp1), seat2 = gridSeatLabel(lp2);
  if (lp1 >= 3 && lp2 >= 3 && Math.floor((lp1 - 3) / 7) === Math.floor((lp2 - 3) / 7)) {
    const p = YEAR_PLANETS[Math.floor((lp1 - 3) / 7)];
    return { sv1, sv2, symbol: p[0], score: 76, titleKa: `საერთო პლანეტარული რიგი (${p[1]})`, text: `პირდაპირი 1–7 ბიჯიანი კავშირი არ ფიქსირდება, თუმცა ორივე ბარათი ცხოვრების მატრიცაში ${p[1]}ს რიგშია (A: ${seat1}; B: ${seat2}).` };
  }
  if (lp1 >= 3 && lp2 >= 3 && ((lp1 - 3) % 7) === ((lp2 - 3) % 7)) {
    const p = YEAR_PLANETS[(lp1 - 3) % 7];
    return { sv1, sv2, symbol: p[0], score: 74, titleKa: `საერთო პლანეტარული სვეტი (${p[1]})`, text: `პირდაპირი 1–7 ბიჯიანი კავშირი არ ფიქსირდება, თუმცა ორივე ბარათი ცხოვრების მატრიცაში ${p[1]}ს სვეტშია (A: ${seat1}; B: ${seat2}).` };
  }
  return { sv1, sv2, symbol: '◈', score: 65, titleKa: 'პირდაპირი 1–7 კავშირი არ არის (კარტოლოგიის მატრიცა)', text: `რობერტ კემპის ცხოვრებისა და სულიერ 7×7 მატრიცებში პირდაპირი 1–7 პლანეტარული ბიჯი არ ფიქსირდება. A: ${seat1} • B: ${seat2}.` };
}

// ==================== MOON PHASE SVG ====================
export function moonPhaseSvg(phaseAngleDeg, size = 44) {
  const a = norm360(phaseAngleDeg);
  const r = size / 2 - 2, cx = size / 2, cy = size / 2;
  const rx = Math.abs(Math.cos(a * DEG)) * r;
  const waxing = a <= 180;
  let path = '';
  if (a > 2 && a < 358) {
    if (waxing) {
      const sweepInner = a < 90 ? 0 : 1;
      path = `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
    } else {
      const sweepInner = a < 270 ? 1 : 0;
      path = `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
    }
  }
  const rim = (a > 165 && a < 195) ? '#F2CE82' : '#263459';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1A233E" stroke="${rim}" stroke-width="1.5"/>${path ? `<path d="${path}" fill="#F2CE82"/>` : ''}</svg>`;
}

// ==================== MATRIX OF DESTINY (22 ARCANA — LADINI METHOD) ====================
export function reduce22(n) {
  let x = Math.abs(Math.trunc(n));
  while (x > 22) {
    let s = 0;
    while (x > 0) {
      s += x % 10;
      x = Math.floor(x / 10);
    }
    x = s;
  }
  return x === 0 ? 22 : x;
}

function dmBaseCorners(y, m, d) {
  const A = reduce22(d);
  const B = m;
  let ys = 0, yy = Math.abs(y);
  while (yy > 0) { ys += yy % 10; yy = Math.floor(yy / 10); }
  const C = reduce22(ys);
  const D = reduce22(A + B + C);
  const E = reduce22(A + B + C + D);
  const F = reduce22(A + B);
  const G = reduce22(B + C);
  const H = reduce22(C + D);
  const I = reduce22(D + A);
  return { A, B, C, D, E, F, G, H, I };
}

function dmBuildDecade(startAge, s, e) {
  const m5 = reduce22(s + e);
  const q25 = reduce22(s + m5);
  const q75 = reduce22(m5 + e);
  const e125 = reduce22(s + q25);
  const e375 = reduce22(q25 + m5);
  const e625 = reduce22(m5 + q75);
  const e875 = reduce22(q75 + e);
  const offsets = [0, 1.25, 2.5, 3.75, 5, 6.25, 7.5, 8.75];
  const vals = [s, e125, q25, e375, m5, e625, q75, e875];
  const points = offsets.map((off, idx) => {
    const age = startAge + off;
    const ageLabel = Number.isInteger(age) ? `${age} წ.` : `${age} წ.`;
    return { age, ageLabel, arcana: vals[idx], isMajorDecade: idx === 0 || idx === 4 };
  });
  return { startAge, endAge: startAge + 10, startArcana: s, midArcana: m5, endArcana: e, points };
}

function dmBuildMatrix(isCompat, base, meta) {
  const { A, B, C, D, E, F, G, H, I } = base;
  const A2 = reduce22(A + E), A1 = reduce22(A + A2), A3 = reduce22(A2 + E);
  const B2 = reduce22(B + E), B1 = reduce22(B + B2), B3 = reduce22(B2 + E);
  const C2 = reduce22(C + E), C1 = reduce22(C + C2);
  const D2 = reduce22(D + E), D1 = reduce22(D + D2);

  const junction = reduce22(D2 + C2);
  const lovePoint = reduce22(D2 + junction);
  const moneyPoint = reduce22(C2 + junction);

  const F2 = reduce22(F + E), F1 = reduce22(F + F2);
  const G2 = reduce22(G + E), G1 = reduce22(G + G2);
  const H2 = reduce22(H + E), H1 = reduce22(H + H2);
  const I2 = reduce22(I + E), I1 = reduce22(I + I2);

  const powerOfLineage = reduce22(F + G + H + I);
  const innerPowerCode = [E, powerOfLineage, reduce22(E + powerOfLineage)];
  const maleLineTriad = [F, H, reduce22(F + H)];
  const femaleLineTriad = [G, I, reduce22(G + I)];

  const chakras = [
    { id: 7, physics: A, energy: B, emotion: reduce22(A + B) },
    { id: 6, physics: A1, energy: B1, emotion: reduce22(A1 + B1) },
    { id: 5, physics: A2, energy: B2, emotion: reduce22(A2 + B2) },
    { id: 4, physics: A3, energy: B3, emotion: reduce22(A3 + B3) },
    { id: 3, physics: E, energy: E, emotion: reduce22(E + E) },
    { id: 2, physics: C2, energy: D2, emotion: reduce22(C2 + D2) },
    { id: 1, physics: C, energy: D, emotion: reduce22(C + D) }
  ];
  const physTotal = reduce22(chakras.reduce((s, r) => s + r.physics, 0));
  const energyTotal = reduce22(chakras.reduce((s, r) => s + r.energy, 0));
  const emotionTotal = reduce22(chakras.reduce((s, r) => s + r.emotion, 0));

  const skyPurpose = reduce22(B + D);
  const earthPurpose = reduce22(A + C);
  const personalPurpose = reduce22(skyPurpose + earthPurpose);
  const malePurpose = reduce22(F + H);
  const femalePurpose = reduce22(G + I);
  const socialPurpose = reduce22(malePurpose + femalePurpose);
  const spiritualPurpose = reduce22(personalPurpose + socialPurpose);
  const planetaryPurpose = reduce22(socialPurpose + spiritualPurpose);

  const decades = [
    dmBuildDecade(0, A, F),
    dmBuildDecade(10, F, B),
    dmBuildDecade(20, B, G),
    dmBuildDecade(30, G, C),
    dmBuildDecade(40, C, H),
    dmBuildDecade(50, H, D),
    dmBuildDecade(60, D, I),
    dmBuildDecade(70, I, A)
  ];

  let currentAgeYears = null, currentAgePoint = null;
  if (!isCompat && meta.today) {
    const bUtc = Date.UTC(meta.y1, meta.m1 - 1, meta.d1);
    const tUtc = Date.UTC(meta.today.year, meta.today.month - 1, meta.today.day);
    if (tUtc >= bUtc) {
      currentAgeYears = (tUtc - bUtc) / (86400000 * 365.2425);
      const allPts = [...decades.flatMap((dc) => dc.points), { age: 80, ageLabel: '80 წ.', arcana: A, isMajorDecade: true }];
      const modAge = currentAgeYears % 80;
      currentAgePoint = allPts.reduce((best, pt) =>
        Math.abs(modAge - pt.age) < Math.abs(modAge - best.age) ? pt : best
      );
    }
  }

  return {
    isCompat,
    A, B, C, D, E, F, G, H, I,
    A1, A2, A3, B1, B2, B3, C1, C2, D1, D2,
    junction, lovePoint, moneyPoint,
    F1, F2, G1, G2, H1, H2, I1, I2,
    powerOfLineage, innerPowerCode, maleLineTriad, femaleLineTriad,
    karmicTailCode: `${D2}-${D1}-${D}`,
    chakras, physTotal, energyTotal, emotionTotal,
    skyPurpose, earthPurpose, personalPurpose,
    malePurpose, femalePurpose, socialPurpose,
    spiritualPurpose, planetaryPurpose,
    decades, currentAgeYears, currentAgePoint,
    nodes: { A, B, C, D, E, F, G, H, I, A1, A2, A3, B1, B2, B3, C1, C2, D1, D2, F1, F2, G1, G2, H1, H2, I1, I2, junction, lovePoint, moneyPoint }
  };
}

export function calcDestinyMatrix(y, m, d, today = null) {
  return dmBuildMatrix(false, dmBaseCorners(y, m, d), { y1: y, m1: m, d1: d, today });
}

export function calcDestinyMatrixCompat(y1, m1, d1, y2, m2, d2) {
  const p1 = dmBaseCorners(y1, m1, d1);
  const p2 = dmBaseCorners(y2, m2, d2);
  const comb = {};
  for (const k of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
    comb[k] = reduce22(p1[k] + p2[k]);
  }
  return dmBuildMatrix(true, comb, { y1, m1, d1, y2, m2, d2 });
}

// ==================== NATAL CHART ENGINE (Placidus + JPL J2000 + Meeus) ====================
const NATAL_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const SIGN_ELEMENT = ['fire', 'earth', 'air', 'water', 'fire', 'earth', 'air', 'water', 'fire', 'earth', 'air', 'water'];
const SIGN_MODALITY = ['cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable'];
const NATAL_ASPECT_DEFS = [
  { id: 'CONJUNCTION', keySlug: 'conjunction', labelKa: 'შეერთება', symbol: '☌', angle: 0, orb: 8, nature: 'conjunction' },
  { id: 'SEXTILE', keySlug: 'sextile', labelKa: 'სექსტილი', symbol: '⚹', angle: 60, orb: 6, nature: 'harmonious' },
  { id: 'SQUARE', keySlug: 'square', labelKa: 'კვადრატი', symbol: '□', angle: 90, orb: 7, nature: 'tense' },
  { id: 'TRINE', keySlug: 'trine', labelKa: 'ტრინი', symbol: '△', angle: 120, orb: 7, nature: 'harmonious' },
  { id: 'OPPOSITION', keySlug: 'opposition', labelKa: 'ოპოზიცია', symbol: '☍', angle: 180, orb: 8, nature: 'tense' }
];

function fmtDegInSign(lonDeg) {
  const degInSign = norm360(lonDeg) % 30;
  let d = Math.floor(degInSign);
  const mFrac = (degInSign - d) * 60;
  let m = Math.floor(mFrac);
  let s = Math.round((mFrac - m) * 60);
  if (s >= 60) { s -= 60; m += 1; }
  if (m >= 60) {
    if (d >= 29) { d = 29; m = 59; } else { m -= 60; d += 1; }
  }
  return `${d}°${String(m).padStart(2, '0')}′`;
}

export function trueNorthNodeLon(jd) {
  const jdTT = jdUtToTt(jd);
  const t = (jdTT - 2451545.0) / 36525.0;
  const t2 = t * t, t3 = t2 * t, t4 = t3 * t;
  const om = norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t2 + t3 / 467441.0 - t4 / 60616000.0);
  const d = (297.8501921 + 445267.1114034 * t - 0.0018819 * t2) * DEG;
  const m = (357.5291092 + 35999.0502909 * t) * DEG;
  const mp = (134.9633964 + 477198.8675055 * t) * DEG;
  const f = (93.2720950 + 483202.0175233 * t) * DEG;
  return norm360(
    om - 1.4979 * Math.sin(2 * (d - f)) - 0.1500 * Math.sin(m) - 0.1226 * Math.sin(2 * d) +
    0.1176 * Math.sin(2 * f) - 0.0801 * Math.sin(2 * (mp - f))
  );
}

function placidusCusp(ramcDeg, eps, latRad, house) {
  const cfg = { 11: [1 / 3, 30, true], 12: [2 / 3, 60, true], 2: [2 / 3, 120, false], 3: [1 / 3, 150, false] }[house];
  if (!cfg) return null;
  const [f, off, isUpper] = cfg;
  let ra = norm360(ramcDeg + off);
  for (let i = 0; i < 32; i++) {
    const lon = Math.atan2(Math.sin(ra * DEG), Math.cos(ra * DEG) * Math.cos(eps));
    const dec = Math.asin(Math.max(-1, Math.min(1, Math.sin(eps) * Math.sin(lon))));
    const x = -Math.tan(latRad) * Math.tan(dec);
    if (Math.abs(x) >= 1) return null;
    const ad = Math.asin(x) * RAD;
    const sa = isUpper ? 90 - ad : 90 + ad;
    const raNew = isUpper ? norm360(ramcDeg + f * sa) : norm360(ramcDeg + 180 - f * sa);
    const delta = Math.abs((((raNew - ra + 180) % 360) + 360) % 360 - 180);
    ra = raNew;
    if (delta < 1e-6) break;
  }
  return norm360(Math.atan2(Math.sin(ra * DEG), Math.cos(ra * DEG) * Math.cos(eps)) * RAD);
}

function natalHouseOfLon(lon, cusps) {
  for (let h = 0; h < 12; h++) {
    const start = cusps[h], end = cusps[(h + 1) % 12];
    const span = norm360(end - start);
    const offset = norm360(lon - start);
    if (offset < span) {
      const dist = norm360(end - lon);
      return { house: h + 1, nearNext: dist < 5.0 ? ((h + 1) % 12) + 1 : null, dist };
    }
  }
  return { house: 1, nearNext: null, dist: null };
}

function natalDomTempId(list) {
  const counts = { fire: 0, air: 0, water: 0, earth: 0 };
  for (const p of list) {
    if (counts[p.element] !== undefined) counts[p.element]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function jdToLocalDateTime(jd, offsetHours) {
  const zPlusF = jd + offsetHours / 24 + 0.5;
  const z = Math.floor(zPlusF);
  const f = zPlusF - z;
  const a = z < 2299161 ? z : (() => {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    return z + 1 + alpha - Math.floor(alpha / 4);
  })();
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const totalMin = Math.max(0, Math.min(1439, Math.round(f * 1440)));
  return { y: year, m: month, d: day, h: Math.floor(totalMin / 60), min: totalMin % 60 };
}

export function meanLilithLon(jd) {
  const jdTT = jdUtToTt(jd);
  const t = (jdTT - 2451545.0) / 36525.0;
  const perigee = norm360(83.3532465 + 4069.0137287 * t - 0.0103200 * t * t - (t ** 3) / 80053 + (t ** 4) / 18999000);
  return norm360(perigee + 180);
}

// NASA JPL DE441 heliocentric J2000 (X, Y) for 2060 Chiron (1900-01-01..2051-04-19, 180d step, 308 pts)
const CHIRON_JD0 = 2415020.5, CHIRON_STEP = 180.0;
const CHIRON_XS = [-2.0882,-1.147,-0.196,0.7569,1.7052,2.6435,3.5672,4.4728,5.3574,6.2187,7.0548,7.8644,8.6464,9.4001,10.1249,10.8203,11.4863,12.1226,12.7292,13.3059,13.853,14.3703,14.8581,15.3163,15.7452,16.1447,16.515,16.8561,17.1683,17.4515,17.7058,17.9314,18.1284,18.2969,18.4372,18.5493,18.6336,18.6902,18.7195,18.7216,18.6968,18.6452,18.5671,18.4626,18.3318,18.1748,17.9917,17.7826,17.5475,17.2866,16.9997,16.6869,16.3482,15.9837,15.5933,15.1771,14.7351,14.2675,13.7743,13.2559,12.7124,12.1441,11.5515,10.9348,10.2947,9.6315,8.9459,8.2385,7.51,6.7612,5.9932,5.2072,4.4044,3.5865,2.7553,1.9133,1.063,0.2077,-0.6488,-1.502,-2.3465,-3.176,-3.9829,-4.7588,-5.4938,-6.1767,-6.7955,-7.3371,-7.788,-8.1353,-8.367,-8.4735,-8.4484,-8.2893,-7.9983,-7.5819,-7.0504,-6.4168,-5.6958,-4.9026,-4.0521,-3.1582,-2.2336,-1.2892,-0.3345,0.6224,1.5749,2.5176,3.4459,4.3564,5.246,6.1127,6.9545,7.7702,8.5586,9.3189,10.0504,10.7527,11.4255,12.0684,12.6815,13.2644,13.8173,14.3401,14.8327,15.2952,15.7278,16.1304,16.5031,16.8462,17.1598,17.4441,17.6994,17.926,18.1241,18.294,18.4359,18.5502,18.637,18.6966,18.7292,18.7349,18.7138,18.666,18.5918,18.491,18.3639,18.2105,18.0307,17.8247,17.5924,17.3338,17.049,16.7381,16.4012,16.0384,15.6499,15.2358,14.7964,14.332,13.8427,13.3289,12.7908,12.2287,11.6429,11.0337,10.4015,9.7466,9.0695,8.3708,7.651,6.911,6.1515,5.3736,4.5786,3.7679,2.9434,2.1072,1.262,0.4109,-0.4425,-1.2936,-2.1372,-2.9674,-3.777,-4.5579,-5.3008,-5.9951,-6.6293,-7.1908,-7.6664,-8.043,-8.3084,-8.4522,-8.4669,-8.3488,-8.0984,-7.7211,-7.2256,-6.6244,-5.9315,-5.162,-4.3309,-3.4524,-2.5393,-1.603,-0.6534,0.3013,1.2541,2.1992,3.1318,4.0482,4.9451,5.8201,6.6711,7.4966,8.2952,9.066,9.8082,10.5212,11.2045,11.8578,12.4809,13.0735,13.6356,14.1672,14.6684,15.1394,15.5803,15.9914,16.3729,16.7251,17.0482,17.3426,17.6085,17.8462,18.0557,18.2374,18.3914,18.5179,18.617,18.6889,18.7335,18.7511,18.7416,18.7052,18.6417,18.5514,18.4342,18.2903,18.1196,17.9223,17.6986,17.4487,17.1727,16.8708,16.5433,16.1902,15.8119,15.4083,14.9798,14.5264,14.0483,13.5456,13.0186,12.4673,11.8919,11.2928,10.6702,10.0243,9.3555,8.6644,7.9515,7.2175,6.4634,5.6901,4.899,4.0916,3.2698,2.4357,1.5919,0.7413,-0.1126,-0.9655,-1.8128,-2.6488,-3.4668,-4.2593,-5.0176,-5.7315,-6.3902,-6.9813,-7.4922,-7.9096,-8.2212,-8.4156,-8.4842,-8.4218,-8.227,-7.903,-7.4572,-6.9004,-6.2458,-5.508,-4.702,-3.8422,-2.942,-2.0135];
const CHIRON_YS = [-10.0959,-10.5712,-10.9627,-11.2749,-11.5126,-11.6809,-11.7847,-11.8287,-11.8174,-11.7551,-11.6458,-11.4933,-11.301,-11.0722,-10.8096,-10.5161,-10.1941,-9.8458,-9.4734,-9.0787,-8.6637,-8.2299,-7.7789,-7.3122,-6.8312,-6.3371,-5.8313,-5.3149,-4.7891,-4.255,-3.7136,-3.1661,-2.6135,-2.0569,-1.4973,-0.9356,-0.3728,0.1903,0.7527,1.3136,1.8723,2.428,2.98,3.5276,4.07,4.6065,5.1363,5.6588,6.1732,6.6786,7.1742,7.6592,8.1327,8.5937,9.0412,9.4741,9.8912,10.2914,10.6733,11.0358,11.3773,11.6966,11.9921,12.2625,12.506,12.7211,12.9061,13.0591,13.1781,13.2611,13.3058,13.31,13.2709,13.186,13.0523,12.8669,12.6264,12.3277,11.967,11.5411,11.0464,10.4796,9.8377,9.1185,8.3205,7.4434,6.4889,5.4607,4.3652,3.2118,2.013,0.7844,-0.4562,-1.6893,-2.8956,-4.0568,-5.1566,-6.1822,-7.124,-7.9759,-8.7349,-9.4004,-9.9743,-10.4594,-10.8598,-11.1803,-11.4258,-11.6014,-11.7119,-11.7622,-11.7569,-11.7002,-11.596,-11.4481,-11.2597,-11.0342,-10.7742,-10.4826,-10.1619,-9.8142,-9.4417,-9.0465,-8.6304,-8.1951,-7.7422,-7.2734,-6.7901,-6.2938,-5.7858,-5.2674,-4.74,-4.2048,-3.6629,-3.1153,-2.5631,-2.0073,-1.4488,-0.8883,-0.3267,0.2351,0.7966,1.3568,1.9152,2.4708,3.0231,3.5713,4.1147,4.6524,5.1837,5.7077,6.2237,6.7307,7.2277,7.7138,8.1881,8.6493,9.0966,9.5288,9.9449,10.3438,10.7244,11.0855,11.426,11.7445,12.0399,12.3107,12.5555,12.7727,12.9606,13.1175,13.2414,13.3303,13.382,13.3942,13.3643,13.2896,13.1672,12.9941,12.767,12.4826,12.1375,11.7281,11.2511,10.7033,10.0815,9.3835,8.6075,7.7531,6.8212,5.8149,4.7395,3.6033,2.4176,1.1969,-0.0417,-1.2793,-2.4965,-3.6742,-4.7955,-5.8463,-6.8161,-7.6977,-8.4873,-9.1837,-9.7881,-10.3031,-10.7325,-11.0808,-11.3528,-11.5534,-11.6875,-11.7597,-11.7747,-11.7367,-11.6496,-11.5173,-11.3431,-11.1303,-10.882,-10.6008,-10.2893,-9.95,-9.5851,-9.1968,-8.7871,-8.3577,-7.9107,-7.4476,-6.9701,-6.4795,-5.9773,-5.4647,-4.9429,-4.413,-3.876,-3.3329,-2.7845,-2.2319,-1.6757,-1.1169,-0.5563,0.0054,0.5674,1.129,1.6892,2.2473,2.8026,3.3541,3.901,4.4424,4.9774,5.5051,6.0246,6.535,7.0353,7.5247,8.0023,8.4672,8.9186,9.3554,9.7767,10.1815,10.5688,10.9376,11.2865,11.6145,11.9203,12.2023,12.4592,12.6894,12.8911,13.0626,13.2018,13.3066,13.3747,13.4038,13.3913,13.3344,13.2305,13.0766,12.8696,12.6063,12.2836,11.8982,11.4467,10.9259,10.3328,9.665,8.9203,8.0979,7.1981,6.2229,5.1768,4.0666,2.9024,1.6972,0.467,-0.7704,-1.9955,-3.1894,-4.3343,-5.4149,-6.4192,-7.3386,-8.1677,-8.9042,-9.5483,-10.1018];
function chironCatmull(arr, jd) {
  const u = (jd - CHIRON_JD0) / CHIRON_STEP;
  const i = Math.floor(u), t = u - i, n = arr.length;
  const cl = (k) => arr[Math.max(0, Math.min(n - 1, k))];
  const p0 = cl(i - 1), p1 = cl(i), p2 = cl(i + 1), p3 = cl(i + 2);
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

export function chironLon(jd) {
  const jdTT = jdUtToTt(jd);
  const earth = helioXYZ('earth', jdTT);
  let px, py;
  if (jdTT >= CHIRON_JD0 && jdTT <= CHIRON_JD0 + CHIRON_STEP * (CHIRON_XS.length - 1)) {
    const cx0 = chironCatmull(CHIRON_XS, jdTT), cy0 = chironCatmull(CHIRON_YS, jdTT);
    const dist = Math.hypot(cx0 - earth[0], cy0 - earth[1]);
    const jdLT = jdTT - dist * 0.0057755183;
    px = chironCatmull(CHIRON_XS, jdLT);
    py = chironCatmull(CHIRON_YS, jdLT);
  } else {
    const a = 13.68426761, e = 0.37976563, inc = 6.93057447 * DEG;
    const om = 209.29612586 * DEG, w = 339.28783266 * DEG;
    const nDegDay = 0.9856076686 / Math.pow(a, 1.5);
    let m = norm360(216.71989660 + nDegDay * (jdTT - 2461200.5)) * DEG;
    if (m > Math.PI) m -= 2 * Math.PI;
    let E = m;
    for (let i = 0; i < 10; i++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cO = Math.cos(om), sO = Math.sin(om), cw = Math.cos(w), sw = Math.sin(w), cI = Math.cos(inc);
    px = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    py = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  }
  const lonJ2000 = Math.atan2(py - earth[1], px - earth[0]) * RAD;
  const t = (jdTT - 2451545.0) / 36525.0;
  const pA = 1.396971278 * t + 0.000308889 * t * t + 0.000000021 * t * t * t;
  const nut = -0.00478 * Math.sin((125.04 - 1934.136 * t) * DEG);
  return norm360(lonJ2000 + pA + nut);
}

export function natalBodyLonAt(id, atJd) {
  if (id === 'sun') return sunLongitude(atJd);
  if (id === 'moon') return moonPosition(atJd).lonApp;
  if (id === 'northNode') return trueNorthNodeLon(atJd);
  if (id === 'southNode') return norm360(trueNorthNodeLon(atJd) + 180);
  if (id === 'lilith') return meanLilithLon(atJd);
  if (id === 'chiron') return chironLon(atJd);
  return geoLon(id, atJd);
}

const natalAspectLookupKey = (p1, slug, p2) => {
  const [a, b] = [p1, p2].sort();
  return `${a}_${slug}_${b}`;
};

export function calcNatalChart(y, m, d, hour, minute, city, tzOverride = null, houseSystemPref = 'Placidus', unknownTime = false) {
  const hh = unknownTime ? 12 : Math.max(0, Math.min(23, Math.trunc(hour)));
  const mm = unknownTime ? 0 : Math.max(0, Math.min(59, Math.trunc(minute)));
  const offsetHours = tzOverride !== null ? tzOverride : getCityOffsetHoursAtDateTime(city, y, m, d, hh, mm);
  const utHours = hh + mm / 60 - offsetHours;
  const jd = julianDay(y, m, d, utHours);

  const t = (jd - 2451545.0) / 36525.0;
  const eps = (23.4392911 - 0.013004167 * t - 1.638889e-7 * t * t + 5.036111e-7 * t * t * t) * DEG;
  const gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - t * t * t / 38710000.0);
  const ramc = norm360(gmst + city.lon);
  const latRad = city.lat * DEG;

  const mc = norm360(Math.atan2(Math.sin(ramc * DEG), Math.cos(ramc * DEG) * Math.cos(eps)) * RAD);
  const asc = norm360(Math.atan2(Math.cos(ramc * DEG), -(Math.sin(ramc * DEG) * Math.cos(eps) + Math.tan(latRad) * Math.sin(eps))) * RAD);

  let houseSystem = 'Equal';
  let cuspDegs = Array.from({ length: 12 }, (_, idx) => norm360(asc + idx * 30));
  if (houseSystemPref === 'Whole Sign') {
    houseSystem = 'Whole Sign';
    const startSign = Math.floor(asc / 30) * 30;
    cuspDegs = Array.from({ length: 12 }, (_, idx) => norm360(startSign + idx * 30));
  } else if (houseSystemPref !== 'Equal House') {
    const c11 = placidusCusp(ramc, eps, latRad, 11);
    const c12 = placidusCusp(ramc, eps, latRad, 12);
    const c2 = placidusCusp(ramc, eps, latRad, 2);
    const c3 = placidusCusp(ramc, eps, latRad, 3);
    if (c11 !== null && c12 !== null && c2 !== null && c3 !== null) {
      houseSystem = 'Placidus';
      cuspDegs = [asc, c2, c3, norm360(mc + 180), norm360(c11 + 180), norm360(c12 + 180), norm360(asc + 180), norm360(c2 + 180), norm360(c3 + 180), mc, c11, c12];
    }
  }

  const houses = cuspDegs.map((lon, idx) => ({
    house: idx + 1, roman: NATAL_ROMAN[idx], lonDeg: lon, signIndex: Math.floor(lon / 30) % 12, formattedDeg: fmtDegInSign(lon)
  }));

  const sunLon = sunLongitude(jd);
  const moonLon = moonPosition(jd).lonApp;
  const isDayChart = norm360(sunLon - asc) >= 180;
  const fortuneLon = isDayChart ? norm360(asc + moonLon - sunLon) : norm360(asc + sunLon - moonLon);

  const bodyDefs = [
    ['sun', '☉', 'მზე'], ['moon', '☽', 'მთვარე'], ['mercury', '☿', 'მერკური'], ['venus', '♀', 'ვენერა'],
    ['mars', '♂', 'მარსი'], ['jupiter', '♃', 'იუპიტერი'], ['saturn', '♄', 'სატურნი'], ['uranus', '♅', 'ურანი'],
    ['neptune', '♆', 'ნეპტუნი'], ['pluto', '♇', 'პლუტონი'], ['northNode', '☊', 'ჩრდ. კვანძი (ჭეშმ.)'], ['southNode', '☋', 'სამხრ. კვანძი (ჭეშმ.)'],
    ['lilith', '⚸', 'ლილითი (საშ.)'], ['chiron', '⚷', 'ქირონი'], ['fortune', '⊗', 'ფორტუნა']
  ];

  const planets = bodyDefs.map(([id, symbol, nameKa]) => {
    const lonDeg = id === 'fortune' ? fortuneLon : natalBodyLonAt(id, jd);
    const retro = id === 'northNode' || id === 'southNode' ? signedDiff(trueNorthNodeLon(jd + 0.25), trueNorthNodeLon(jd - 0.25)) < 0
      : id === 'sun' || id === 'moon' || id === 'lilith' || id === 'fortune' ? false
      : id === 'chiron' ? signedDiff(chironLon(jd + 0.5), chironLon(jd - 0.5)) < 0
      : signedDiff(geoLon(id, jd + 0.5), geoLon(id, jd - 0.5)) < 0;
    const signIndex = Math.floor(lonDeg / 30) % 12;
    const hInfo = natalHouseOfLon(lonDeg, cuspDegs);
    return {
      id, symbol, nameKa, lonDeg, signIndex, degInSign: lonDeg % 30, formattedDeg: fmtDegInSign(lonDeg),
      house: hInfo.house, nearNextHouse: hInfo.nearNext, distToNextCuspDeg: hInfo.dist,
      isRetrograde: retro, element: SIGN_ELEMENT[signIndex], modality: SIGN_MODALITY[signIndex]
    };
  });

  const aspects = [];
  const jdNext = jd + 0.05;
  const aspectable = planets.filter((p) => p.id !== 'fortune');
  for (let i = 0; i < aspectable.length; i++) {
    for (let j = i + 1; j < aspectable.length; j++) {
      const p1 = aspectable[i], p2 = aspectable[j];
      if ((p1.id === 'northNode' && p2.id === 'southNode') || (p1.id === 'southNode' && p2.id === 'northNode')) continue;
      const diff = Math.abs(signedDiff(p1.lonDeg, p2.lonDeg));
      for (const aDef of NATAL_ASPECT_DEFS) {
        const orb = Math.abs(diff - aDef.angle);
        if (orb <= aDef.orb) {
          const orbNext = Math.abs(Math.abs(signedDiff(natalBodyLonAt(p1.id, jdNext), natalBodyLonAt(p2.id, jdNext))) - aDef.angle);
          const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
          aspects.push({
            planet1Id: p1.id, planet1Symbol: p1.symbol, planet1NameKa: p1.nameKa,
            planet2Id: p2.id, planet2Symbol: p2.symbol, planet2NameKa: p2.nameKa,
            type: aDef, orbDeg: orb, formattedOrb: `${om}°${String(oMin).padStart(2, '0')}′`, isApplying: orbNext < orb,
            lookupKey: natalAspectLookupKey(p1.id, aDef.keySlug, p2.id)
          });
          break;
        }
      }
    }
  }
  const main10 = planets.slice(0, 10);
  if (!unknownTime) {
    for (const p of main10) {
      const diff = Math.abs(signedDiff(asc, p.lonDeg));
      for (const aDef of NATAL_ASPECT_DEFS) {
        const orb = Math.abs(diff - aDef.angle);
        if (orb <= Math.min(aDef.orb, 6.0)) {
          const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
          aspects.push({
            planet1Id: 'ascendant', planet1Symbol: 'ASC', planet1NameKa: 'ასცენდენტი',
            planet2Id: p.id, planet2Symbol: p.symbol, planet2NameKa: p.nameKa,
            type: aDef, orbDeg: orb, formattedOrb: `${om}°${String(oMin).padStart(2, '0')}′`, isApplying: false,
            lookupKey: natalAspectLookupKey('ascendant', aDef.keySlug, p.id)
          });
          break;
        }
      }
    }
  }
  aspects.sort((a, b) => a.orbDeg - b.orbDeg);

  const elementsList = ['fire', 'air', 'water', 'earth'];
  const crossesList = ['cardinal', 'fixed', 'mutable'];
  const grid = {};
  for (const cr of crossesList) {
    grid[cr] = {};
    for (const el of elementsList) grid[cr][el] = main10.filter((p) => p.modality === cr && p.element === el).length;
  }
  const elementTotals = Object.fromEntries(elementsList.map((el) => [el, main10.filter((p) => p.element === el).length]));
  const crossTotals = Object.fromEntries(crossesList.map((cr) => [cr, main10.filter((p) => p.modality === cr).length]));

  const sunP = main10[0];
  const domEl = elementsList.reduce((best, el) => (elementTotals[el] * 10 + (el === sunP.element ? 1 : 0) > elementTotals[best] * 10 + (best === sunP.element ? 1 : 0) ? el : best), elementsList[0]);
  const domCr = crossesList.reduce((best, cr) => (crossTotals[cr] * 10 + (cr === sunP.modality ? 1 : 0) > crossTotals[best] * 10 + (best === sunP.modality ? 1 : 0) ? cr : best), crossesList[0]);
  const synIdx = SIGN_ELEMENT.findIndex((el, i) => el === domEl && SIGN_MODALITY[i] === domCr);
  const synthesisSignIndex = synIdx >= 0 ? synIdx : sunP.signIndex;

  const stageSpecs = [
    ['0–3 წ.', '☉ ☽', 2], ['3–7 წ.', '☉ ☽ ☿ ♀ ♂', 5],
    ['7–37 წ.', '☉ ☽ ☿ ♀ ♂ ♃ ♄', 7], ['37+ წ.', 'ყველა 10 პლანეტა', 10]
  ];
  const ageTemperaments = stageSpecs.map(([periodKa, planetsLabel, count]) => {
    const sub = main10.slice(0, count);
    return {
      periodKa, planetsLabel,
      fire: sub.filter((p) => p.element === 'fire').length,
      air: sub.filter((p) => p.element === 'air').length,
      water: sub.filter((p) => p.element === 'water').length,
      earth: sub.filter((p) => p.element === 'earth').length,
      dominantId: natalDomTempId(sub)
    };
  });

  return {
    birth: { y, m, d }, hour: hh, minute: mm, city, offsetHours, houseSystem,
    ascLonDeg: asc, mcLonDeg: mc, sunLonDeg: sunLon,
    planets, houses, aspects,
    ascSignIndex: Math.floor(asc / 30) % 12, ascFormatted: fmtDegInSign(asc),
    mcSignIndex: Math.floor(mc / 30) % 12, mcFormatted: fmtDegInSign(mc),
    sunSignIndex: main10[0].signIndex, moonSignIndex: main10[1].signIndex,
    grid, elementTotals, crossTotals, synthesisSignIndex, ageTemperaments,
    unknownTime
  };
}

export function calcTransits(natal, ty, tm, td, hour, minute, city) {
  const hh = Math.max(0, Math.min(23, Math.trunc(hour)));
  const mm = Math.max(0, Math.min(59, Math.trunc(minute)));
  const off = getCityOffsetHoursAtDateTime(city, ty, tm, td, hh, mm);
  const jd = julianDay(ty, tm, td, hh + mm / 60 - off);
  const jdNext = jd + 0.05;
  const cuspDegs = natal.houses.map((h) => h.lonDeg);
  const bodyDefs = [
    ['sun', '☉', 'მზე'], ['moon', '☽', 'მთვარე'], ['mercury', '☿', 'მერკური'],
    ['venus', '♀', 'ვენერა'], ['mars', '♂', 'მარსი'], ['jupiter', '♃', 'იუპიტერი'],
    ['saturn', '♄', 'სატურნი'], ['uranus', '♅', 'ურანი'], ['neptune', '♆', 'ნეპტუნი'],
    ['pluto', '♇', 'პლუტონი']
  ];
  const transitingPlanets = bodyDefs.map(([id, symbol, nameKa]) => {
    const lonDeg = natalBodyLonAt(id, jd);
    const retro = id === 'sun' || id === 'moon' ? false : signedDiff(geoLon(id, jd + 0.5), geoLon(id, jd - 0.5)) < 0;
    const signIndex = Math.floor(lonDeg / 30) % 12;
    const hInfo = natalHouseOfLon(lonDeg, cuspDegs);
    return { id, symbol, nameKa, lonDeg, signIndex, formattedDeg: fmtDegInSign(lonDeg), natalHouse: hInfo.house, isRetrograde: retro };
  });

  const natalTargets = natal.planets.slice(0, 10);
  const aspects = [];
  for (const tp of transitingPlanets) {
    const maxOrb = ['sun', 'moon', 'mercury', 'venus', 'mars'].includes(tp.id) ? 3.0 : 2.5;
    for (const np of natalTargets) {
      const diff = Math.abs(signedDiff(tp.lonDeg, np.lonDeg));
      for (const aDef of NATAL_ASPECT_DEFS) {
        const orb = Math.abs(diff - aDef.angle);
        if (orb <= maxOrb) {
          const orbNext = Math.abs(Math.abs(signedDiff(natalBodyLonAt(tp.id, jdNext), np.lonDeg)) - aDef.angle);
          const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
          aspects.push({
            planet1Id: tp.id, planet1Symbol: tp.symbol, planet1NameKa: `ტრ. ${tp.nameKa}`,
            planet2Id: np.id, planet2Symbol: np.symbol, planet2NameKa: np.nameKa,
            type: aDef, orbDeg: orb, formattedOrb: `${om}°${String(oMin).padStart(2, '0')}′`, isApplying: orbNext < orb,
            lookupKey: natalAspectLookupKey(tp.id, aDef.keySlug, np.id)
          });
          break;
        }
      }
    }
  }
  aspects.sort((a, b) => a.orbDeg - b.orbDeg);
  return { targetDate: { y: ty, m: tm, d: td }, hour: hh, minute: mm, city, transitingPlanets, aspects };
}

export function calcSolarReturn(natal, targetYear, city) {
  const { m, d } = natal.birth;
  const maxD = daysInMonth(targetYear, m);
  const approxD = Math.min(d, maxD);
  const baseOff = getCityOffsetHoursAtDateTime(city, targetYear, m, approxD, 12, 0);
  const jdCenter = julianDay(targetYear, m, approxD, 12 - baseOff);
  let lo = jdCenter - 2.5, hi = jdCenter + 2.5;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    if (signedDiff(sunLongitude(mid), natal.sunLonDeg) < 0) lo = mid; else hi = mid;
  }
  const exactJd = 0.5 * (lo + hi);
  let dt = jdToLocalDateTime(exactJd, baseOff);
  const srOff = getCityOffsetHoursAtDateTime(city, dt.y, dt.m, dt.d, dt.h, dt.min);
  if (srOff !== baseOff) dt = jdToLocalDateTime(exactJd, srOff);
  const chart = calcNatalChart(dt.y, dt.m, dt.d, dt.h, dt.min, city, srOff);
  return { targetYear, exactDate: { y: dt.y, m: dt.m, d: dt.d }, exactHour: dt.h, exactMinute: dt.min, city, chart };
}

export function calcSynastry(p1, p2) {
  const s1 = p1.planets.slice(0, 7).slice(), s2 = p2.planets.slice(0, 7).slice();
  if (!p1.unknownTime) s1.push({ id: 'ascendant', symbol: 'ASC', nameKa: 'ასცენდენტი', lonDeg: p1.ascLonDeg });
  if (!p2.unknownTime) s2.push({ id: 'ascendant', symbol: 'ASC', nameKa: 'ასცენდენტი', lonDeg: p2.ascLonDeg });
  const aspects = [];
  for (const a of s1) {
    for (const b of s2) {
      const diff = Math.abs(signedDiff(a.lonDeg, b.lonDeg));
      for (const aDef of NATAL_ASPECT_DEFS) {
        const orb = Math.abs(diff - aDef.angle);
        if (orb <= Math.min(aDef.orb, 5.5)) {
          const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
          aspects.push({
            planet1Id: a.id, planet1Symbol: a.symbol, planet1NameKa: a.nameKa,
            planet2Id: b.id, planet2Symbol: b.symbol, planet2NameKa: b.nameKa,
            type: aDef, orbDeg: orb, formattedOrb: `${om}°${String(oMin).padStart(2, '0')}′`, isApplying: false,
            lookupKey: `${a.id}_${aDef.keySlug}_${b.id}`
          });
          break;
        }
      }
    }
  }
  aspects.sort((a, b) => a.orbDeg - b.orbDeg);
  const cusp1 = p1.houses.map((h) => h.lonDeg);
  const overlays = p2.planets.slice(0, 5).map((bp) => ({
    partner2PlanetId: bp.id, partner2Symbol: bp.symbol, partner2NameKa: bp.nameKa,
    signIndex: bp.signIndex, formattedDeg: bp.formattedDeg, inPartner1House: natalHouseOfLon(bp.lonDeg, cusp1).house
  }));
  return {
    person1: p1, person2: p2, aspects, overlays,
    harmoniousCount: aspects.filter((x) => x.type.nature === 'harmonious').length,
    tenseCount: aspects.filter((x) => x.type.nature === 'tense').length,
    conjunctionCount: aspects.filter((x) => x.type.nature === 'conjunction').length
  };
}

// ==================== PERSONAL CYCLES & BIORHYTHMS ====================
const CYCLE_THEMES_KA = {
  1: 'ახალი საწყისი, ინიციატივა და თამამი ნაბიჯები',
  2: 'თანამშრომლობა, მოთმინება, ურთიერთობები და ბალანსი',
  3: 'კომუნიკაცია, შემოქმედება, სიხარული და თვითგამოხატვა',
  4: 'შრომა, წესრიგი, სისტემურობა და საძირკვლის გამყარება',
  5: 'ცვლილებები, მოგზაურობა, თავისუფლება და სიახლე',
  6: 'ოჯახი, ზრუნვა, პასუხისმგებლობა და ჰარმონია',
  7: 'შინაგანი ძიება, ანალიზი, სწავლა და სიბრძნე',
  8: 'ფინანსები, კარიერა, შედეგი და მართვის ძალა',
  9: 'დასრულება, შეჯამება, განწმენდა და გათავისუფლება'
};

function reduceCycle1to9(n) {
  let x = Math.abs(Math.trunc(n));
  while (x > 9) {
    let s = 0;
    while (x > 0) { s += x % 10; x = Math.floor(x / 10); }
    x = s;
  }
  return x === 0 ? 9 : x;
}

export function calcPersonalCycles(b, today) {
  const ds = (n) => { let x = Math.abs(n), s = 0; while (x > 0) { s += x % 10; x = Math.floor(x / 10); } return s; };
  const personalYear = reduceCycle1to9(ds(b.d) + ds(b.m) + ds(today.year));
  const personalMonth = reduceCycle1to9(personalYear + today.month);
  const personalDay = reduceCycle1to9(personalMonth + today.day);
  return {
    personalYear,
    personalMonth,
    personalDay,
    yearThemeKa: CYCLE_THEMES_KA[personalYear] || '',
    dayThemeKa: CYCLE_THEMES_KA[personalDay] || ''
  };
}

export function calcBiorhythms(b, today) {
  const tUtc = Date.UTC(today.year, today.month - 1, today.day);
  const bUtc = Date.UTC(b.y, b.m - 1, b.d);
  const daysLived = Math.round((tUtc - bUtc) / 86400000);
  const wave = (days, per) => Math.round(Math.sin(2 * Math.PI * days / per) * 100);
  const window = [];
  for (let off = -3; off <= 11; off++) {
    const dt = new Date(tUtc + off * 86400000);
    const t = daysLived + off;
    const p = wave(t, 23), e = wave(t, 28), i = wave(t, 33);
    window.push({
      y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(),
      physical: p, emotional: e, intellectual: i,
      isCriticalPhys: Math.abs(p) <= 8,
      isCriticalEmo: Math.abs(e) <= 8,
      isCriticalInt: Math.abs(i) <= 8
    });
  }
  const cur = window[3];
  const crits = [];
  if (cur.isCriticalPhys) crits.push('ფიზიკური');
  if (cur.isCriticalEmo) crits.push('ემოციური');
  if (cur.isCriticalInt) crits.push('ინტელექტუალური');
  const avg = Math.round((cur.physical + cur.emotional + cur.intellectual) / 3);
  const summaryKa = crits.length
    ? `⚠ დღეს კრიტიკული გადაკვეთის დღეა (${crits.join(', ')}) — სჯობს სიფრთხილე და დატვირთვის დაზოგვა.`
    : avg >= 35
      ? 'ენერგიული, აღმავალი ტონუსი — კარგი დღეა აქტიური მოქმედებებისთვის.'
      : avg <= -35
        ? 'აღდგენის ფაზა — ენერგიის დაზოგვა და მშვიდი რუტინაა სასურველი.'
        : 'დაბალანსებული რიტმი — სტაბილური დღეა ყოველდღიური საქმეებისთვის.';
  return { daysLived, today: cur, window, summaryKa };
}

// ==================== ELECTIONAL BEST-DAY FINDER ====================
export const ELECTIONAL_GOALS = [
  { id: 'haircut', labelKa: 'თმის შეჭრა', icon: '✂' },
  { id: 'garden', labelKa: 'მებაღეობა', icon: '🌱' },
  { id: 'new_start', labelKa: 'ახალი საქმე', icon: '🚀' },
  { id: 'travel', labelKa: 'მოგზაურობა', icon: '✈' },
  { id: 'finance', labelKa: 'ფინანსები', icon: '💰' }
];

export function findBestDays(startY, startM, startD, daysCount, goalId, avoidVoc, avoidRetroMercury, city) {
  const startUtc = Date.UTC(startY, startM - 1, startD);
  const CRIT_DAYS = new Set([9, 15, 19, 23, 29]);
  const HC_GOOD_DAYS = new Set([5, 8, 11, 13, 14, 19, 21, 22, 23, 26, 27, 28]);
  const HC_GOOD_SIGNS = new Set([1, 4, 5, 6, 9]);
  const GD_FERTILE = new Set([1, 3, 6, 7, 9, 11]);
  const START_DAYS = new Set([3, 6, 7, 10, 11, 14, 21, 24, 27, 28]);
  const TRAVEL_SIGNS = new Set([2, 6, 8, 10]);
  const FIN_SIGNS = new Set([1, 5, 9, 4]);
  const matches = [];

  for (let i = 0; i < daysCount; i++) {
    const dt = new Date(startUtc + i * 86400000);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    if (y > MAX_YEAR) break;
    const info = computeLunarDay(y, m, d, city);
    const astro = computeAstroEvents(y, m, d, city);
    const hasDaytimeVoc = astro.voidOfCourseIntervals.some((v) => v.startMin < 22 * 60 && v.endMin > 7 * 60);
    const isMercuryRetro = astro.retrogradePlanets.some((rp) => rp.planet.id === 'mercury');
    if (avoidVoc && hasDaytimeVoc) continue;
    if (avoidRetroMercury && isMercuryRetro) continue;

    const ld = activeLunarDay(info);
    const ldOrd = formatLunarDayOrdinal(ld);
    const sign = info.zodiacSignIndexAtNoon;
    const signName = ZODIAC_KA[sign];
    const waxing = info.phaseAngleDeg >= 5 && info.phaseAngleDeg <= 175;
    const reasons = [];
    let score = 0;

    if (goalId === 'haircut') {
      const hr = haircutRating(info);
      if (hr === 'bad') continue;
      score += hr === 'good' ? 4 : 1;
      if (waxing) { score += 1; reasons.push('მზარდი მთვარე'); }
      if (HC_GOOD_DAYS.has(ld)) reasons.push(`ხელსაყრელი ${ldOrd} დღე`);
      if (HC_GOOD_SIGNS.has(sign)) reasons.push(`მთვარე ${signName}-ში`);
    } else if (goalId === 'garden') {
      const gr = gardenRating(info);
      if (gr === 'bad') continue;
      score += gr === 'good' ? 4 : 1;
      if (GD_FERTILE.has(sign)) reasons.push(`ნაყოფიერი ნიშანი (${signName})`);
      if (waxing) { score += 1; reasons.push('მზარდი ფაზა'); }
    } else if (goalId === 'new_start') {
      if (CRIT_DAYS.has(ld) || info.isNewMoonDay) continue;
      if (START_DAYS.has(ld)) { score += 3; reasons.push(`ძლიერი ${ldOrd} მთვარის დღე`); }
      if (waxing) { score += 2; reasons.push('მზარდი მთვარე'); }
      if ([0, 1, 4, 9, 10].includes(sign)) { score += 1; reasons.push(signName); }
    } else if (goalId === 'travel') {
      if (CRIT_DAYS.has(ld) || info.isNewMoonDay || info.isFullMoonDay) continue;
      if (TRAVEL_SIGNS.has(sign)) { score += 3; reasons.push(`მოძრავი ნიშანი (${signName})`); }
      if ([6, 7, 10, 12, 21, 27].includes(ld)) { score += 2; reasons.push(`${ldOrd} მთვარის დღე`); }
    } else if (goalId === 'finance') {
      if (CRIT_DAYS.has(ld) || info.isNewMoonDay) continue;
      if (FIN_SIGNS.has(sign)) { score += 3; reasons.push(`მატერიალური ნიშანი (${signName})`); }
      if (waxing) { score += 2; reasons.push('მზარდი ფაზა'); }
      if ([3, 8, 10, 14, 21, 24].includes(ld)) { score += 2; reasons.push(`${ldOrd} დღე`); }
    }
    if (isMercuryRetro) score -= 2;
    if (hasDaytimeVoc) score -= 1;
    if (score >= 3) {
      matches.push({
        y, m, d, dayInfo: info, score,
        reasonKa: reasons.length ? [...new Set(reasons)].join(' • ') : `მთვარის ${ldOrd} დღე • ${signName}`,
        hasDaytimeVoc, isMercuryRetro
      });
    }
  }
  matches.sort((a, b) => (b.score - a.score) || ((a.y - b.y) || (a.m - b.m) || (a.d - b.d)));
  return matches.slice(0, 18);
}

// ==================== ECLIPSES & MONTHLY TRANSITS ====================
export function calcEclipses(year, city, natal = null) {
  const events = [];
  const jdStart = julianDay(year, 1, 1, 0) - 1;
  const jdEnd = julianDay(year + 1, 1, 1, 0) + 1;
  const cuspDegs = natal ? natal.houses.map((h) => h.lonDeg) : null;
  const step = 0.5;
  let j = jdStart;
  let prev0 = signedDiff(moonPosition(j).lonApp, sunLongitude(j));
  let prev180 = signedDiff(moonPosition(j).lonApp - 180, sunLongitude(j));

  while (j < jdEnd) {
    const jn = j + step;
    const cur0 = signedDiff(moonPosition(jn).lonApp, sunLongitude(jn));
    const cur180 = signedDiff(moonPosition(jn).lonApp - 180, sunLongitude(jn));
    for (const [isSolar, pa, pb, off] of [[true, prev0, cur0, 0], [false, prev180, cur180, 180]]) {
      if (pa <= 0 && pb > 0 && Math.abs(pb - pa) < 30) {
        let lo = j, hi = jn;
        for (let k = 0; k < 18; k++) {
          const mid = 0.5 * (lo + hi);
          if (signedDiff(moonPosition(mid).lonApp - off, sunLongitude(mid)) < 0) lo = mid; else hi = mid;
        }
        const jm = 0.5 * (lo + hi);
        const sl = sunLongitude(jm);
        const ml = moonPosition(jm).lonApp;
        const nl = trueNorthNodeLon(jm);
        const dNode = Math.min(Math.abs(signedDiff(sl, nl)), Math.abs(signedDiff(sl, norm360(nl + 180))));
        if ((isSolar && dNode <= 16.5) || (!isSolar && dNode <= 11.8)) {
          const baseOff = getCityOffsetHoursAtDateTime(city, year, 6, 1, 12, 0);
          let dt = jdToLocalDateTime(jm, baseOff);
          const realOff = getCityOffsetHoursAtDateTime(city, dt.y, dt.m, dt.d, dt.h, dt.min);
          if (realOff !== baseOff) dt = jdToLocalDateTime(jm, realOff);
          if (dt.y === year) {
            const eclLon = isSolar ? sl : ml;
            const signIndex = Math.floor(eclLon / 30) % 12;
            const subtypeKa = isSolar
              ? (dNode <= 11.2 ? 'სრული / რგოლური' : 'ნაწილობრივი')
              : (dNode <= 4.6 ? 'სრული' : dNode <= 9.5 ? 'ნაწილობრივი' : 'ნახევარჩრდილიანი');
            const natalHouse = (natal && !natal.unknownTime && cuspDegs) ? natalHouseOfLon(eclLon, cuspDegs).house : null;
            const natalContactsKa = [];
            if (natal) {
              for (const np of natal.planets.slice(0, 7)) {
                const diff = Math.abs(signedDiff(eclLon, np.lonDeg));
                const lbl = diff <= 5 ? '☌ შეერთება' : Math.abs(diff - 180) <= 5 ? '☍ ოპოზიცია' : Math.abs(diff - 90) <= 4 ? '□ კვადრატი' : null;
                if (lbl) natalContactsKa.push(`${lbl} ${np.symbol} ${np.nameKa}`);
              }
            }
            events.push({
              y: dt.y, m: dt.m, d: dt.d, hour: dt.h, minute: dt.min,
              isSolar, subtypeKa, lonDeg: eclLon, signIndex, formattedDeg: fmtDegInSign(eclLon),
              natalHouse, natalContactsKa
            });
          }
        }
      }
    }
    prev0 = cur0; prev180 = cur180; j = jn;
  }
  return events.sort((a, b) => (a.m - b.m) || (a.d - b.d));
}

export function calcMonthlyTransits(natal, year, month, city) {
  const days = daysInMonth(year, month);
  const byPair = new Map();
  const natalTargets = natal.planets.slice(0, 10);
  const slowBodies = [
    ['sun', '☉', 'მზე'], ['mercury', '☿', 'მერკური'], ['venus', '♀', 'ვენერა'],
    ['mars', '♂', 'მარსი'], ['jupiter', '♃', 'იუპიტერი'], ['saturn', '♄', 'სატურნი'],
    ['uranus', '♅', 'ურანი'], ['neptune', '♆', 'ნეპტუნი'], ['pluto', '♇', 'პლუტონი']
  ];
  for (let dNum = 1; dNum <= days; dNum++) {
    const off = getCityOffsetHoursAtDateTime(city, year, month, dNum, 12, 0);
    const jd = julianDay(year, month, dNum, 12 - off);
    for (const [tid, tsym, tname] of slowBodies) {
      const tlon = natalBodyLonAt(tid, jd);
      for (const np of natalTargets) {
        const diff = Math.abs(signedDiff(tlon, np.lonDeg));
        for (const aDef of NATAL_ASPECT_DEFS) {
          const orb = Math.abs(diff - aDef.angle);
          if (orb <= 1.25) {
            const key = `${tid}_${aDef.keySlug}_${np.id}`;
            const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
            const hit = {
              y: year, m: month, d: dNum,
              aspect: {
                planet1Id: tid, planet1Symbol: tsym, planet1NameKa: `ტრ. ${tname}`,
                planet2Id: np.id, planet2Symbol: np.symbol, planet2NameKa: np.nameKa,
                type: aDef, orbDeg: orb, formattedOrb: `${om}°${String(oMin).padStart(2, '0')}′`,
                isApplying: false, lookupKey: natalAspectLookupKey(tid, aDef.keySlug, np.id)
              }
            };
            if (!byPair.has(key)) byPair.set(key, []);
            byPair.get(key).push(hit);
            break;
          }
        }
      }
    }
  }
  const merged = [];
  for (const list of byPair.values()) {
    list.sort((a, b) => a.d - b.d);
    let bestHit = list[0], lastD = list[0].d;
    for (let i = 1; i < list.length; i++) {
      const cur = list[i];
      if (cur.d - lastD <= 5) {
        if (cur.aspect.orbDeg < bestHit.aspect.orbDeg) bestHit = cur;
        lastD = cur.d;
      } else {
        merged.push(bestHit); bestHit = cur; lastD = cur.d;
      }
    }
    merged.push(bestHit);
  }
  return merged.sort((a, b) => (a.d - b.d) || (a.aspect.orbDeg - b.aspect.orbDeg));
}
