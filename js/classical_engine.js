import { getCityOffsetHoursAtDateTime } from './storage.js';
import {
  ZODIAC_KA, ZODIAC_SYMBOLS, norm360, signedDiff, julianDay,
  sunLongitude, moonPosition, natalBodyLonAt, calcNatalChart, calcEclipses,
  daysInMonth
} from './engines.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const SIGN_ELEMENT = ['fire', 'earth', 'air', 'water', 'fire', 'earth', 'air', 'water', 'fire', 'earth', 'air', 'water'];
const SIGN_MODALITY = ['cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable', 'cardinal', 'fixed', 'mutable'];
const ELEMENT_KA = { fire: 'ცეცხლი', earth: 'მიწა', air: 'ჰაერი', water: 'წყალი' };

const PLANET_META = {
  sun: ['☉', 'მზე'], moon: ['☽', 'მთვარე'], mercury: ['☿', 'მერკური'], venus: ['♀', 'ვენერა'],
  mars: ['♂', 'მარსი'], jupiter: ['♃', 'იუპიტერი'], saturn: ['♄', 'სატურნი'],
  uranus: ['♅', 'ურანი'], neptune: ['♆', 'ნეპტუნი'], pluto: ['♇', 'პლუტონი']
};

export const TRAD_RULERS = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'];
export const MOD_RULERS = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'pluto', 'jupiter', 'saturn', 'uranus', 'neptune'];

const EXALTATION_MAP = { 0: ['sun', 19], 1: ['moon', 3], 3: ['jupiter', 15], 5: ['mercury', 15], 6: ['saturn', 21], 9: ['mars', 28], 11: ['venus', 27] };
const DETRIMENT_SIGNS = { sun: [10], moon: [9], mercury: [8, 11], venus: [0, 7], mars: [1, 6], jupiter: [2, 5], saturn: [3, 4] };
const FALL_SIGNS = { sun: 6, moon: 7, mercury: 11, venus: 5, mars: 3, jupiter: 9, saturn: 0 };
const DOROTHEAN_TRIPLICITY = {
  fire: ['sun', 'jupiter', 'saturn'],
  earth: ['venus', 'moon', 'mars'],
  air: ['saturn', 'mercury', 'jupiter'],
  water: ['venus', 'mars', 'moon']
};
const EGYPTIAN_BOUNDS = [
  [[6,'jupiter'],[12,'venus'],[20,'mercury'],[25,'mars'],[30,'saturn']],
  [[8,'venus'],[14,'mercury'],[22,'jupiter'],[27,'saturn'],[30,'mars']],
  [[6,'mercury'],[12,'jupiter'],[17,'venus'],[24,'mars'],[30,'saturn']],
  [[7,'mars'],[13,'venus'],[19,'mercury'],[26,'jupiter'],[30,'saturn']],
  [[6,'jupiter'],[11,'venus'],[18,'saturn'],[24,'mercury'],[30,'mars']],
  [[7,'mercury'],[17,'venus'],[21,'jupiter'],[28,'mars'],[30,'saturn']],
  [[6,'saturn'],[14,'mercury'],[21,'jupiter'],[28,'venus'],[30,'mars']],
  [[7,'mars'],[11,'venus'],[19,'mercury'],[24,'jupiter'],[30,'saturn']],
  [[12,'jupiter'],[17,'venus'],[21,'mercury'],[26,'saturn'],[30,'mars']],
  [[7,'mercury'],[14,'jupiter'],[22,'venus'],[26,'saturn'],[30,'mars']],
  [[7,'mercury'],[13,'venus'],[20,'jupiter'],[25,'mars'],[30,'saturn']],
  [[12,'venus'],[16,'jupiter'],[19,'mercury'],[28,'mars'],[30,'saturn']]
];
const CHALDEAN_ORDER = ['mars', 'sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter'];

const ASPECT_DEFS = [
  { keySlug: 'conjunction', labelKa: 'შეერთება', symbol: '☌', angle: 0, orb: 8, nature: 'conjunction' },
  { keySlug: 'sextile', labelKa: 'სექსტილი', symbol: '⚹', angle: 60, orb: 6, nature: 'harmonious' },
  { keySlug: 'square', labelKa: 'კვადრატი', symbol: '□', angle: 90, orb: 7, nature: 'tense' },
  { keySlug: 'trine', labelKa: 'ტრინი', symbol: '△', angle: 120, orb: 7, nature: 'harmonious' },
  { keySlug: 'opposition', labelKa: 'ოპოზიცია', symbol: '☍', angle: 180, orb: 8, nature: 'tense' }
];

function fmtDeg(lon) {
  const dIn = norm360(lon) % 30;
  let d = Math.floor(dIn), mFrac = (dIn - d) * 60, m = Math.floor(mFrac), s = Math.round((mFrac - m) * 60);
  if (s >= 60) { s -= 60; m++; }
  if (m >= 60) {
    if (d >= 29) { d = 29; m = 59; } else { m -= 60; d++; }
  }
  return `${d}°${String(m).padStart(2, '0')}′`;
}
function fmtOrb(orb) {
  const om = Math.floor(orb), oMin = Math.min(59, Math.round((orb - om) * 60));
  return `${om}°${String(oMin).padStart(2, '0')}′`;
}
function circMid(a, b) { return norm360(a + signedDiff(b, a) * 0.5); }

function houseOfLon(lon, cusps) {
  for (let h = 0; h < 12; h++) {
    const start = cusps[h], end = cusps[(h + 1) % 12];
    const span = norm360(end - start), off = norm360(lon - start);
    if (off < span) {
      const dist = norm360(end - lon);
      return { house: h + 1, nearNext: dist < 5 ? ((h + 1) % 12) + 1 : null, dist };
    }
  }
  return { house: 1, nearNext: null, dist: null };
}

function jdToLocal(jd, offHours) {
  const zPlusF = jd + offHours / 24 + 0.5;
  const z = Math.floor(zPlusF), f = zPlusF - z;
  let a = z;
  if (z >= 2299161) { const al = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + al - Math.floor(al / 4); }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const tot = Math.max(0, Math.min(1439, Math.round(f * 1440)));
  return { y: year, m: month, d: day, h: Math.floor(tot / 60), min: tot % 60 };
}

function birthJdUtc(natal) {
  const bd = natal.birth || natal.birthDate;
  return julianDay(bd.y, bd.m, bd.d, natal.hour + natal.minute / 60 - natal.offsetHours);
}

function safeBirthday(bd, year) {
  return { y: year, m: bd.m, d: Math.min(bd.d, daysInMonth(year, bd.m)) };
}
function dateToMs(dt) { return Date.UTC(dt.y, dt.m - 1, dt.d); }
function addDaysDate(dt, n) {
  const d = new Date(Date.UTC(dt.y, dt.m - 1, dt.d + n));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

// ==================== 1. ANNUAL PROFECTIONS ====================
export function calcAnnualProfection(natal, targetDate, city) {
  const bd = natal.birth || natal.birthDate;
  let age = targetDate.y - bd.y;
  const bThis = safeBirthday(bd, targetDate.y);
  if (dateToMs(targetDate) < dateToMs(bThis)) age--;
  age = Math.max(0, age);
  const startDate = safeBirthday(bd, bd.y + age);
  const endDate = addDaysDate(safeBirthday(bd, bd.y + age + 1), -1);
  if (natal.unknownTime) return { requiresBirthTime: true, age, startDate, endDate, timeline: [], lordTransits: [], planetsInHouse: [] };

  const house = (age % 12) + 1;
  const signIndex = (natal.ascSignIndex + age) % 12;
  const lordId = TRAD_RULERS[signIndex];
  const lordNatal = natal.planets.find((p) => p.id === lordId);
  const [lordSymbol, lordNameKa] = PLANET_META[lordId];
  const planetsInHouse = natal.planets.slice(0, 10).filter((p) => p.signIndex === signIndex);

  const timeline = [];
  for (let a = Math.max(0, age - 1); a <= age + 10; a++) {
    const s = (natal.ascSignIndex + a) % 12, lId = TRAD_RULERS[s];
    timeline.push({ age: a, year: bd.y + a, house: (a % 12) + 1, signIndex: s, lordId: lId, lordSymbol: PLANET_META[lId][0], lordNameKa: PLANET_META[lId][1], isCurrent: a === age });
  }

  const transitors = ['mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
  const rawHits = [];
  let cur = startDate;
  const endMs = dateToMs(endDate);
  while (dateToMs(cur) <= endMs) {
    const off = getCityOffsetHoursAtDateTime(city, cur.y, cur.m, cur.d, 12, 0);
    const jd = julianDay(cur.y, cur.m, cur.d, 12 - off);
    for (const tid of transitors) {
      if (tid === lordId) continue;
      const diff = Math.abs(signedDiff(natalBodyLonAt(tid, jd), lordNatal.lonDeg));
      for (const asp of ASPECT_DEFS) {
        const orb = Math.abs(diff - asp.angle);
        if (orb <= 1.25) {
          rawHits.push({ date: cur, transitId: tid, transitSymbol: PLANET_META[tid][0], transitNameKa: PLANET_META[tid][1], aspect: asp, orb, formattedOrb: fmtOrb(orb) });
          break;
        }
      }
    }
    cur = addDaysDate(cur, 3);
  }
  const grp = new Map();
  for (const h of rawHits) {
    const k = `${h.transitId}_${h.aspect.keySlug}`;
    if (!grp.has(k)) grp.set(k, []);
    grp.get(k).push(h);
  }
  const lordTransits = [];
  for (const list of grp.values()) {
    let best = list[0], lastMs = dateToMs(list[0].date);
    for (let i = 1; i < list.length; i++) {
      const m = dateToMs(list[i].date);
      if ((m - lastMs) / 86400000 <= 18) { if (list[i].orb < best.orb) best = list[i]; lastMs = m; }
      else { lordTransits.push(best); best = list[i]; lastMs = m; }
    }
    lordTransits.push(best);
  }
  lordTransits.sort((a, b) => dateToMs(a.date) - dateToMs(b.date));

  return {
    requiresBirthTime: false, age, startDate, endDate, house, signIndex,
    lordId, lordSymbol, lordNameKa, lordNatalSignIndex: lordNatal.signIndex,
    lordNatalHouse: lordNatal.house, lordIsRetro: lordNatal.isRetrograde,
    planetsInHouse, timeline, lordTransits: lordTransits.slice(0, 18)
  };
}

// ==================== 2. SECT, ESSENTIAL DIGNITIES & DISPOSITORS ====================
export function calcClassicalAnalysis(natal) {
  const sunLon = natal.sunLonDeg;
  const isDayChart = natal.unknownTime ? null : norm360(sunLon - natal.ascLonDeg) >= 180;
  const sectDay = isDayChart ?? true;
  const sectLabelKa = isDayChart === true ? 'დღის რუკა (Diurnal)' : isDayChart === false ? 'ღამის რუკა (Nocturnal)' : 'დაბადების დრო უცნობია (სექტი ვერ დგინდება)';
  const sectLightKa = isDayChart === true ? '☉ მზე' : isDayChart === false ? '☽ მთვარე' : '—';
  const beneficOfSectKa = isDayChart === true ? '♃ იუპიტერი' : isDayChart === false ? '♀ ვენერა' : '—';
  const maleficOfSectKa = isDayChart === true ? '♄ სატურნი' : isDayChart === false ? '♂ მარსი' : '—';

  const classical = natal.planets.slice(0, 7);
  const rows = classical.map((p) => {
    const tagsKa = [];
    let score = 0;
    const sign = p.signIndex, deg = p.degInSign;
    const dom = TRAD_RULERS[sign];
    if (dom === p.id) { score += 5; tagsKa.push('სამფლობელო (+5)'); }
    const ex = EXALTATION_MAP[sign];
    if (ex && ex[0] === p.id) { score += 4; tagsKa.push('ეგზალტაცია (+4)'); }
    const trip = DOROTHEAN_TRIPLICITY[SIGN_ELEMENT[sign]];
    const tripLord = sectDay ? trip[0] : trip[1];
    if (isDayChart !== null && (tripLord === p.id || trip[2] === p.id)) { score += 3; tagsKa.push('ტრიპლიციტეტი (+3)'); }
    const term = (EGYPTIAN_BOUNDS[sign].find(([lim]) => deg < lim) || EGYPTIAN_BOUNDS[sign][4])[1];
    if (term === p.id) { score += 2; tagsKa.push('თერმი (+2)'); }
    const face = CHALDEAN_ORDER[(sign * 3 + Math.min(2, Math.floor(deg / 10))) % 7];
    if (face === p.id) { score += 1; tagsKa.push('ფასი/დეკანი (+1)'); }
    const hasPos = score > 0;
    if ((DETRIMENT_SIGNS[p.id] || []).includes(sign)) { score -= 5; tagsKa.push('გაძევება (−5)'); }
    if (FALL_SIGNS[p.id] === sign) { score -= 4; tagsKa.push('დაცემა (−4)'); }
    if (!hasPos) tagsKa.push('პერეგრინი');
    let solarConditionKa = null;
    if (p.id !== 'sun') {
      const ds = Math.abs(signedDiff(p.lonDeg, sunLon));
      solarConditionKa = ds <= 0.283 ? 'კაზიმი (☉ გულში)' : ds <= 8.5 ? 'დამწვარი (Combust)' : ds <= 15 ? 'მზის სხივებქვეშ' : null;
    }
    return {
      planetId: p.id, symbol: p.symbol, nameKa: p.nameKa, signIndex: sign, formattedDeg: p.formattedDeg,
      score, tagsKa, isPeregrine: !hasPos, solarConditionKa,
      dispositorId: dom, dispositorSymbol: PLANET_META[dom][0], dispositorNameKa: PLANET_META[dom][1]
    };
  });

  const analyzeTree = (planets, rulers) => {
    const ids = new Set(planets.map((x) => x.id));
    const self = planets.filter((p) => rulers[p.signIndex] === p.id);
    const finalDisp = self.length === 1 ? `${PLANET_META[self[0].id][0]} ${PLANET_META[self[0].id][1]}` : null;
    const edges = planets.map((p) => {
      const target = rulers[p.signIndex];
      const tm = PLANET_META[target] || ['', target];
      if (target === p.id) return `${p.symbol} ${p.nameKa} ↺ (საკუთარი)`;
      if (ids.has(target)) return `${p.symbol} ${p.nameKa} → ${tm[0]} ${tm[1]}`;
      return `${p.symbol} ${p.nameKa} → ${tm[1]}`;
    });
    return [finalDisp, edges];
  };
  const [tradFinalDispositorKa, tradDispositorEdges] = analyzeTree(classical, TRAD_RULERS);
  const [modFinalDispositorKa, modDispositorEdges] = analyzeTree(natal.planets.slice(0, 10), MOD_RULERS);

  const mutualReceptions = [];
  for (let i = 0; i < classical.length; i++) for (let j = i + 1; j < classical.length; j++) {
    const a = classical[i], b = classical[j];
    if (TRAD_RULERS[a.signIndex] === b.id && TRAD_RULERS[b.signIndex] === a.id) {
      mutualReceptions.push({ planet1Symbol: a.symbol, planet1NameKa: a.nameKa, planet2Symbol: b.symbol, planet2NameKa: b.nameKa, typeKa: 'სამფლობელოთი' });
    } else if (EXALTATION_MAP[a.signIndex]?.[0] === b.id && EXALTATION_MAP[b.signIndex]?.[0] === a.id) {
      mutualReceptions.push({ planet1Symbol: a.symbol, planet1NameKa: a.nameKa, planet2Symbol: b.symbol, planet2NameKa: b.nameKa, typeKa: 'ეგზალტაციით' });
    }
  }
  return {
    requiresBirthTime: natal.unknownTime, isDayChart, sectLabelKa, sectLightKa, beneficOfSectKa, maleficOfSectKa,
    rows, tradFinalDispositorKa, modFinalDispositorKa, mutualReceptions, tradDispositorEdges, modDispositorEdges
  };
}

// ==================== 3. SECONDARY PROGRESSIONS ====================
export function calcSecondaryProgressions(natal, targetDate, city) {
  const bJd = birthJdUtc(natal);
  const tOff = getCityOffsetHoursAtDateTime(city, targetDate.y, targetDate.m, targetDate.d, 12, 0);
  const tJd = julianDay(targetDate.y, targetDate.m, targetDate.d, 12 - tOff);
  const ageYears = Math.max(0, (tJd - bJd) / 365.24219);
  const progJd = bJd + ageYears;
  const cusps = natal.houses.map((h) => h.lonDeg);

  let progAscSignIndex = null, progAscFormatted = null, progMcSignIndex = null, progMcFormatted = null;
  if (!natal.unknownTime) {
    const t = (bJd - 2451545.0) / 36525.0;
    const eps = (23.4392911 - 0.013004167 * t) * DEG;
    const gmst = norm360(280.46061837 + 360.98564736629 * (bJd - 2451545.0) + 0.000387933 * t * t);
    const pRamc = norm360(gmst + natal.city.lon + ageYears * 0.98564736);
    const latRad = natal.city.lat * DEG;
    const pMc = norm360(Math.atan2(Math.sin(pRamc * DEG), Math.cos(pRamc * DEG) * Math.cos(eps)) * RAD);
    const pAsc = norm360(Math.atan2(Math.cos(pRamc * DEG), -(Math.sin(pRamc * DEG) * Math.cos(eps) + Math.tan(latRad) * Math.sin(eps))) * RAD);
    progAscSignIndex = Math.floor(pAsc / 30) % 12; progAscFormatted = fmtDeg(pAsc);
    progMcSignIndex = Math.floor(pMc / 30) % 12; progMcFormatted = fmtDeg(pMc);
  }

  const planets = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].map((id) => {
    const lon = natalBodyLonAt(id, progJd);
    const retro = id === 'sun' || id === 'moon' ? false : signedDiff(natalBodyLonAt(id, progJd + 0.25), natalBodyLonAt(id, progJd - 0.25)) < 0;
    return {
      id, symbol: PLANET_META[id][0], nameKa: PLANET_META[id][1], lonDeg: lon,
      signIndex: Math.floor(lon / 30) % 12, formattedDeg: fmtDeg(lon),
      natalHouse: houseOfLon(lon, cusps).house, isRetrograde: retro
    };
  });

  const lunationAngleDeg = norm360(planets[1].lonDeg - planets[0].lonDeg);
  const lunationPhaseIndex = Math.min(7, Math.floor(lunationAngleDeg / 45));
  const curSign = planets[1].signIndex;
  const bisectSign = (step) => {
    let jd = progJd;
    for (let c = 0; c < 45; c++) {
      const jn = jd + step;
      if (Math.floor(natalBodyLonAt('moon', jn) / 30) % 12 !== curSign) {
        let lo = Math.min(jd, jn), hi = Math.max(jd, jn);
        for (let k = 0; k < 18; k++) {
          const mid = 0.5 * (lo + hi);
          const same = Math.floor(natalBodyLonAt('moon', mid) / 30) % 12 === curSign;
          if (step > 0) { if (same) lo = mid; else hi = mid; }
          else { if (same) hi = mid; else lo = mid; }
        }
        const realJd = bJd + (0.5 * (lo + hi) - bJd) * 365.24219;
        return jdToLocal(realJd, tOff);
      }
      jd = jn;
    }
    return targetDate;
  };
  const progMoonSignEnter = bisectSign(-0.2), progMoonSignExit = bisectSign(0.2);

  const targets = natal.planets.slice(0, 10).map((p) => ({ symbol: p.symbol, nameKa: p.nameKa, lon: p.lonDeg }));
  if (!natal.unknownTime) {
    targets.push({ symbol: 'ASC', nameKa: 'ასცენდენტი', lon: natal.ascLonDeg });
    targets.push({ symbol: 'MC', nameKa: 'MC', lon: natal.mcLonDeg });
  }
  const aspects = [];
  for (const pp of planets.slice(0, 5)) {
    for (const tg of targets) {
      const diff = Math.abs(signedDiff(pp.lonDeg, tg.lon));
      for (const asp of ASPECT_DEFS) {
        const orb = Math.abs(diff - asp.angle);
        if (orb <= 1.5) {
          aspects.push({ progSymbol: pp.symbol, progNameKa: pp.nameKa, natalSymbol: tg.symbol, natalNameKa: tg.nameKa, type: asp, orb, formattedOrb: fmtOrb(orb) });
          break;
        }
      }
    }
  }
  aspects.sort((a, b) => a.orb - b.orb);
  return {
    targetDate, ageYears, progAscSignIndex, progAscFormatted, progMcSignIndex, progMcFormatted,
    planets, lunationPhaseIndex, lunationAngleDeg, progMoonSignEnter, progMoonSignExit, aspects
  };
}

// ==================== 4. SATURN RETURN & LUNAR RETURN ====================
export function calcSaturnReturns(natal, city) {
  const targetLon = natal.planets.find((p) => p.id === 'saturn').lonDeg;
  const bJd = birthJdUtc(natal);
  const passes = [];
  for (const [cycleNumber, loY, hiY] of [[1, 27, 32.5], [2, 56, 61.5], [3, 85, 91.5]]) {
    const jStart = bJd + loY * 365.24219, jEnd = bJd + hiY * 365.24219;
    let j = jStart, prev = signedDiff(natalBodyLonAt('saturn', j), targetLon);
    while (j < jEnd) {
      const jn = Math.min(j + 5, jEnd), cur = signedDiff(natalBodyLonAt('saturn', jn), targetLon);
      if (((prev <= 0 && cur > 0) || (prev >= 0 && cur < 0)) && Math.abs(cur - prev) < 40) {
        let lo = j, hi = jn, fLo = prev;
        for (let k = 0; k < 24; k++) {
          const mid = 0.5 * (lo + hi), fm = signedDiff(natalBodyLonAt('saturn', mid), targetLon);
          if ((fLo <= 0 && fm <= 0) || (fLo >= 0 && fm >= 0)) { lo = mid; fLo = fm; } else hi = mid;
        }
        const ex = 0.5 * (lo + hi);
        const baseOff = getCityOffsetHoursAtDateTime(city, (natal.birth || natal.birthDate).y + Math.floor(loY) + 2, 6, 1, 12, 0);
        let dt = jdToLocal(ex, baseOff);
        const realOff = getCityOffsetHoursAtDateTime(city, dt.y, dt.m, dt.d, dt.h, dt.min);
        if (realOff !== baseOff) dt = jdToLocal(ex, realOff);
        const isRetrograde = signedDiff(natalBodyLonAt('saturn', ex + 0.5), natalBodyLonAt('saturn', ex - 0.5)) < 0;
        passes.push({ cycleNumber, y: dt.y, m: dt.m, d: dt.d, h: dt.h, min: dt.min, isRetrograde, formattedDeg: fmtDeg(targetLon), signIndex: Math.floor(targetLon / 30) % 12 });
      }
      prev = cur; j = jn;
    }
  }
  return passes;
}

export function calcLunarReturn(natal, refDate, city) {
  const targetLon = natal.planets.find((p) => p.id === 'moon').lonDeg;
  const off = getCityOffsetHoursAtDateTime(city, refDate.y, refDate.m, refDate.d, 12, 0);
  const refJd = julianDay(refDate.y, refDate.m, refDate.d, 12 - off);
  const findCross = (step) => {
    let j = refJd, prev = signedDiff(moonPosition(j).lonApp, targetLon);
    for (let i = 0; i < 140; i++) {
      const jn = j + step, cur = signedDiff(moonPosition(jn).lonApp, targetLon);
      const hit = step > 0 ? (prev <= 0 && cur > 0 && Math.abs(cur - prev) < 40) : (cur <= 0 && prev > 0 && Math.abs(prev - cur) < 40);
      if (hit) {
        let lo = Math.min(j, jn), hi = Math.max(j, jn);
        for (let k = 0; k < 22; k++) {
          const mid = 0.5 * (lo + hi);
          if (signedDiff(moonPosition(mid).lonApp, targetLon) < 0) lo = mid; else hi = mid;
        }
        return 0.5 * (lo + hi);
      }
      prev = cur; j = jn;
    }
    return refJd;
  };
  const pJd = findCross(-0.25), nJd = findCross(0.25);
  let pDt = jdToLocal(pJd, off);
  const pOff = getCityOffsetHoursAtDateTime(city, pDt.y, pDt.m, pDt.d, pDt.h, pDt.min);
  if (pOff !== off) pDt = jdToLocal(pJd, pOff);
  let nDt = jdToLocal(nJd, off);
  const nOff = getCityOffsetHoursAtDateTime(city, nDt.y, nDt.m, nDt.d, nDt.h, nDt.min);
  if (nOff !== off) nDt = jdToLocal(nJd, nOff);
  const chart = calcNatalChart(nDt.y, nDt.m, nDt.d, nDt.h, nDt.min, city, nOff);
  return { prevDate: pDt, nextDate: nDt, chart };
}

// ==================== 5. PATTERNS, CHART SHAPES & DOMINANTS ====================
export function calcPatternsAndDominants(natal) {
  const core = natal.planets.slice(0, 10);
  const patterns = [];
  const orbTo = (a, b, ang) => Math.abs(Math.abs(signedDiff(a.lonDeg, b.lonDeg)) - ang);

  const gts = [];
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) {
    if (orbTo(core[i], core[j], 120) > 7.5) continue;
    for (let k = j + 1; k < core.length; k++) {
      if (orbTo(core[i], core[k], 120) <= 7.5 && orbTo(core[j], core[k], 120) <= 7.5) {
        gts.push([i, j, k]);
        patterns.push({ key: 'grand_trine', titleKa: 'დიდი ტრინი', membersKa: `${core[i].symbol} ${core[i].nameKa} — ${core[j].symbol} ${core[j].nameKa} — ${core[k].symbol} ${core[k].nameKa}`, extraKa: `სტიქია: ${ELEMENT_KA[core[i].element]}` });
      }
    }
  }
  for (const [i, j, k] of gts) {
    for (let m = 0; m < core.length; m++) {
      if (m === i || m === j || m === k) continue;
      const pts = [i, j, k];
      for (let idx = 0; idx < 3; idx++) {
        const opp = pts[idx], o1 = pts[(idx + 1) % 3], o2 = pts[(idx + 2) % 3];
        if (orbTo(core[m], core[opp], 180) <= 7.5 && orbTo(core[m], core[o1], 60) <= 6 && orbTo(core[m], core[o2], 60) <= 6) {
          patterns.push({ key: 'kite', titleKa: 'ფრანი (Kite)', membersKa: `${core[m].symbol} ${core[m].nameKa} + დიდი ტრინი`, extraKa: `ოპოზიცია: ${core[opp].symbol} ${core[opp].nameKa}` });
        }
      }
    }
  }
  const opps = [];
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) if (orbTo(core[i], core[j], 180) <= 8) opps.push([i, j]);
  const gcSeen = new Set();
  for (let a = 0; a < opps.length; a++) for (let b = a + 1; b < opps.length; b++) {
    const [i, j] = opps[a], [k, l] = opps[b];
    if (new Set([i, j, k, l]).size < 4) continue;
    if (orbTo(core[i], core[k], 90) <= 7.5 && orbTo(core[j], core[l], 90) <= 7.5 && orbTo(core[i], core[l], 90) <= 7.5 && orbTo(core[j], core[k], 90) <= 7.5) {
      const key = [i, j, k, l].sort().join('-');
      if (!gcSeen.has(key)) { gcSeen.add(key); patterns.push({ key: 'grand_cross', titleKa: 'დიდი ჯვარი', membersKa: [i, j, k, l].map((idx) => `${core[idx].symbol} ${core[idx].nameKa}`).join(' — '), extraKa: null }); }
    }
  }
  for (const [i, j] of opps) for (let k = 0; k < core.length; k++) {
    if (k === i || k === j) continue;
    if (orbTo(core[i], core[k], 90) <= 7.5 && orbTo(core[j], core[k], 90) <= 7.5) {
      patterns.push({ key: 't_square', titleKa: 'T-კვადრატი', membersKa: `${core[i].symbol} ${core[i].nameKa} ☍ ${core[j].symbol} ${core[j].nameKa}`, extraKa: `მწვერვალი: ${core[k].symbol} ${core[k].nameKa}` });
    }
  }
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) {
    if (orbTo(core[i], core[j], 60) > 6) continue;
    for (let k = 0; k < core.length; k++) {
      if (k === i || k === j) continue;
      if (orbTo(core[i], core[k], 150) <= 3 && orbTo(core[j], core[k], 150) <= 3) {
        patterns.push({ key: 'yod', titleKa: 'იოდი („ბედის თითი“)', membersKa: `${core[i].symbol} ${core[i].nameKa} ⚹ ${core[j].symbol} ${core[j].nameKa}`, extraKa: `მწვერვალი: ${core[k].symbol} ${core[k].nameKa}` });
      }
    }
  }
  for (let s = 0; s < 12; s++) {
    const inS = core.filter((p) => p.signIndex === s);
    if (inS.length >= 3) patterns.push({ key: 'stellium', titleKa: `სტელიუმი (${ZODIAC_SYMBOLS[s]} ${ZODIAC_KA[s]})`, membersKa: inS.map((p) => `${p.symbol} ${p.nameKa}`).join(', '), extraKa: null });
  }

  const sorted = [...core].sort((a, b) => a.lonDeg - b.lonDeg);
  const gaps = sorted.map((p, idx) => ({ gap: norm360(sorted[(idx + 1) % sorted.length].lonDeg - p.lonDeg), from: p, to: sorted[(idx + 1) % sorted.length] }));
  const sortedGaps = [...gaps].sort((a, b) => b.gap - a.gap);
  const maxGap = sortedGaps[0].gap, spanDeg = 360 - maxGap;
  let singleton = null;
  for (let i = 0; i < sorted.length; i++) {
    const lg = gaps[(i - 1 + sorted.length) % sorted.length].gap, rg = gaps[i].gap;
    if (lg >= 55 && rg >= 55 && lg + rg >= 150) { singleton = sorted[i]; break; }
  }
  let chartShape;
  if (maxGap >= 240) chartShape = { key: 'bundle', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: null };
  else if (singleton) chartShape = { key: 'bucket', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: `${singleton.symbol} ${singleton.nameKa}` };
  else if (maxGap >= 170) chartShape = { key: 'bowl', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: `წამყვანი: ${sortedGaps[0].to.symbol} ${sortedGaps[0].to.nameKa}` };
  else if (maxGap >= 115) chartShape = { key: 'locomotive', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: `წამყვანი: ${sortedGaps[0].to.symbol} ${sortedGaps[0].to.nameKa}` };
  else if (sortedGaps[0].gap >= 60 && sortedGaps[1].gap >= 60) chartShape = { key: 'seesaw', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: null };
  else chartShape = { key: 'splash', maxGapDeg: maxGap, spanDeg, highlightPlanetKa: null };

  const scoreDom = (modern) => {
    const list = modern ? core : core.slice(0, 7);
    const rulers = modern ? MOD_RULERS : TRAD_RULERS;
    const sc = Object.fromEntries(list.map((p) => [p.id, 0]));
    const add = (id, pts) => { if (sc[id] !== undefined) sc[id] += pts; };
    if (!natal.unknownTime) { add(rulers[natal.ascSignIndex], 5); add(rulers[natal.mcSignIndex], 3); }
    add(rulers[natal.sunSignIndex], 4); add(rulers[natal.moonSignIndex], 4);
    for (const p of list) {
      if (p.id === 'sun' || p.id === 'moon') add(p.id, 3);
      if (!natal.unknownTime && (p.house === 1 || p.house === 10)) add(p.id, 4);
      else if (!natal.unknownTime && (p.house === 4 || p.house === 7)) add(p.id, 2.5);
      if (rulers[p.signIndex] === p.id) add(p.id, 3);
      if (EXALTATION_MAP[p.signIndex]?.[0] === p.id) add(p.id, 2);
      if (!natal.unknownTime) {
        if (Math.abs(signedDiff(p.lonDeg, natal.ascLonDeg)) <= 8) add(p.id, 4);
        if (Math.abs(signedDiff(p.lonDeg, natal.mcLonDeg)) <= 8) add(p.id, 3.5);
      }
    }
    for (const a of natal.aspects) { add(a.planet1Id, 1); add(a.planet2Id, 1); }
    const total = Math.max(1, Object.values(sc).reduce((s, v) => s + v, 0));
    return list.map((p) => ({ id: p.id, symbol: p.symbol, nameKa: p.nameKa, rawScore: sc[p.id], percent: (sc[p.id] / total) * 100 })).sort((a, b) => b.rawScore - a.rawScore);
  };

  return { patterns: patterns.slice(0, 16), chartShape, dominantTrad: scoreDom(false), dominantMod: scoreDom(true), signatureSignIndex: natal.synthesisSignIndex };
}

// ==================== 6. COMPOSITE & DAVISON ====================
export function calcCompositeChart(p1, p2, houseSystemPref = 'Placidus') {
  const unknownTime = p1.unknownTime || p2.unknownTime;
  const midAsc = circMid(p1.ascLonDeg, p2.ascLonDeg), midMc = circMid(p1.mcLonDeg, p2.mcLonDeg);
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const s0 = houseSystemPref === 'Whole Sign' ? Math.floor(midAsc / 30) * 30 : midAsc;
  const cusps = Array.from({ length: 12 }, (_, i) => norm360(s0 + i * 30));
  const houses = cusps.map((lon, i) => ({ house: i + 1, roman: roman[i], lonDeg: lon, signIndex: Math.floor(lon / 30) % 12, formattedDeg: fmtDeg(lon) }));
  const planets = p1.planets.map((a, idx) => {
    const lon = circMid(a.lonDeg, p2.planets[idx].lonDeg), sign = Math.floor(lon / 30) % 12;
    const h = houseOfLon(lon, cusps);
    return { id: a.id, symbol: a.symbol, nameKa: a.nameKa, lonDeg: lon, signIndex: sign, degInSign: lon % 30, formattedDeg: fmtDeg(lon), house: h.house, nearNextHouse: h.nearNext, distToNextCuspDeg: h.dist, isRetrograde: false, element: SIGN_ELEMENT[sign], modality: SIGN_MODALITY[sign] };
  });
  const core10 = planets.slice(0, 10), aspects = [];
  for (let i = 0; i < core10.length; i++) for (let j = i + 1; j < core10.length; j++) {
    const a = core10[i], b = core10[j], diff = Math.abs(signedDiff(a.lonDeg, b.lonDeg));
    for (const at of ASPECT_DEFS) {
      const orb = Math.abs(diff - at.angle);
      if (orb <= at.orb) {
        const [x, y] = [a.id, b.id].sort();
        aspects.push({ planet1Id: a.id, planet1Symbol: a.symbol, planet1NameKa: a.nameKa, planet2Id: b.id, planet2Symbol: b.symbol, planet2NameKa: b.nameKa, type: at, orbDeg: orb, formattedOrb: fmtOrb(orb), isApplying: false, lookupKey: `${x}_${at.keySlug}_${y}` });
        break;
      }
    }
  }
  aspects.sort((a, b) => a.orbDeg - b.orbDeg);
  const elTot = [0, 0, 0, 0];
  const crTot = [0, 0, 0];
  const grid = Array.from({ length: 4 }, () => [0, 0, 0]);
  for (const p of core10) {
    const el = p.signIndex % 4;
    const cr = p.signIndex % 3;
    elTot[el]++; crTot[cr]++; grid[el][cr]++;
  }
  const domEl = elTot.indexOf(Math.max(...elTot));
  const domCr = crTot.indexOf(Math.max(...crTot));
  let synthesisSignIndex = 0;
  for (let s = 0; s < 12; s++) {
    if (s % 4 === domEl && s % 3 === domCr) { synthesisSignIndex = s; break; }
  }
  const b1 = p1.birth || p1.birthDate || { y: 1990, m: 1, d: 1 };
  const b2 = p2.birth || p2.birthDate || b1;
  const midMs = Math.round(0.5 * (Date.UTC(b1.y, b1.m - 1, b1.d) + Date.UTC(b2.y, b2.m - 1, b2.d)));
  const midD = new Date(midMs);
  const midBirth = { y: midD.getUTCFullYear(), m: midD.getUTCMonth() + 1, d: midD.getUTCDate() };
  return {
    birth: midBirth, hour: 12, minute: 0, city: p1.city, offsetHours: 0,
    houseSystem: houseSystemPref === 'Whole Sign' ? 'Whole Sign' : 'Equal (კომპოზიტი)',
    ascLonDeg: midAsc, mcLonDeg: midMc, planets, houses, aspects,
    ascSignIndex: Math.floor(midAsc / 30) % 12, ascFormatted: fmtDeg(midAsc),
    mcSignIndex: Math.floor(midMc / 30) % 12, mcFormatted: fmtDeg(midMc),
    sunSignIndex: core10[0].signIndex, moonSignIndex: core10[1].signIndex, sunLonDeg: core10[0].lonDeg,
    grid, elementTotals: elTot, crossTotals: crTot, synthesisSignIndex, ageTemperaments: [],
    unknownTime
  };
}

export function calcDavisonChart(p1, p2, houseSystemPref = 'Placidus') {
  const unknownTime = p1.unknownTime || p2.unknownTime;
  const midJd = 0.5 * (birthJdUtc(p1) + birthJdUtc(p2));
  const la1 = p1.city.lat * DEG, lo1 = p1.city.lon * DEG, la2 = p2.city.lat * DEG, lo2 = p2.city.lon * DEG;
  const x = 0.5 * (Math.cos(la1) * Math.cos(lo1) + Math.cos(la2) * Math.cos(lo2));
  const y = 0.5 * (Math.cos(la1) * Math.sin(lo1) + Math.cos(la2) * Math.sin(lo2));
  const z = 0.5 * (Math.sin(la1) + Math.sin(la2));
  const midLon = Math.atan2(y, x) * RAD, midLat = Math.atan2(z, Math.hypot(x, y)) * RAD;
  const midCity = { id: 'davison_mid', nameKa: `შუაწერტილი (${midLat.toFixed(1)}°, ${midLon.toFixed(1)}°)`, lat: midLat, lon: midLon, zoneId: 'UTC' };
  const dt = jdToLocal(midJd, 0);
  return calcNatalChart(dt.y, dt.m, dt.d, dt.h, dt.min, midCity, 0, houseSystemPref, unknownTime);
}

// ==================== 7. LOTS, MERCURY RETROSHADE & PERSONAL LUNATIONS ====================
export function calcHellenisticLots(natal) {
  if (natal.unknownTime) return [];
  const asc = natal.ascLonDeg, sun = natal.sunLonDeg, moon = natal.planets.find((p) => p.id === 'moon').lonDeg;
  const get = (id) => natal.planets.find((p) => p.id === id).lonDeg;
  const merc = get('mercury'), ven = get('venus'), mars = get('mars'), jup = get('jupiter'), sat = get('saturn');
  const isDay = norm360(sun - asc) >= 180;
  const cusps = natal.houses.map((h) => h.lonDeg);
  const fortune = isDay ? norm360(asc + moon - sun) : norm360(asc + sun - moon);
  const spirit = isDay ? norm360(asc + sun - moon) : norm360(asc + moon - sun);
  const mk = (id, nameKa, lon, fD, fN) => ({ id, nameKa, lonDeg: lon, signIndex: Math.floor(lon / 30) % 12, formattedDeg: fmtDeg(lon), house: houseOfLon(lon, cusps).house, formulaKa: isDay ? `დღის: ${fD}` : `ღამის: ${fN}` });
  return [
    mk('fortune', 'ფორტუნის წილი', fortune, 'ASC + ☽ − ☉', 'ASC + ☉ − ☽'),
    mk('spirit', 'სულის წილი', spirit, 'ASC + ☉ − ☽', 'ASC + ☽ − ☉'),
    mk('eros', 'ეროსის წილი', isDay ? norm360(asc + ven - spirit) : norm360(asc + spirit - ven), 'ASC + ♀ − სული', 'ASC + სული − ♀'),
    mk('necessity', 'აუცილებლობის წილი', isDay ? norm360(asc + fortune - merc) : norm360(asc + merc - fortune), 'ASC + ფორტუნა − ☿', 'ASC + ☿ − ფორტუნა'),
    mk('courage', 'სიმამაცის წილი', isDay ? norm360(asc + fortune - mars) : norm360(asc + mars - fortune), 'ASC + ფორტუნა − ♂', 'ASC + ♂ − ფორტუნა'),
    mk('victory', 'გამარჯვების წილი', isDay ? norm360(asc + jup - spirit) : norm360(asc + spirit - jup), 'ASC + ♃ − სული', 'ASC + სული − ♃'),
    mk('nemesis', 'ნემესისის წილი', isDay ? norm360(asc + fortune - sat) : norm360(asc + sat - fortune), 'ASC + ფორტუნა − ♄', 'ASC + ♄ − ფორტუნა')
  ];
}

export function calcMercuryRetroshades(year, city) {
  const jStart = julianDay(year - 1, 11, 15, 0), jEnd = julianDay(year + 1, 2, 15, 0);
  const localDtAtJd = (jd) => {
    const u = jdToLocal(jd, 0);
    const off = getCityOffsetHoursAtDateTime(city, u.y, u.m, u.d, u.h, u.min);
    return jdToLocal(jd, off);
  };
  const vel = (jd) => signedDiff(natalBodyLonAt('mercury', jd + 0.1), natalBodyLonAt('mercury', jd - 0.1)) / 0.2;
  const stations = [];
  let j = jStart, pv = vel(j);
  while (j < jEnd) {
    const jn = j + 0.5, cv = vel(jn);
    if ((pv >= 0 && cv < 0) || (pv < 0 && cv >= 0)) {
      let lo = j, hi = jn, fLo = pv;
      for (let k = 0; k < 20; k++) {
        const mid = 0.5 * (lo + hi), fm = vel(mid);
        if ((fLo >= 0 && fm >= 0) || (fLo < 0 && fm < 0)) { lo = mid; fLo = fm; } else hi = mid;
      }
      stations.push([0.5 * (lo + hi), cv < 0]);
    }
    pv = cv; j = jn;
  }
  const out = [];
  for (let i = 0; i < stations.length - 1; i++) {
    if (!stations[i][1] || stations[i + 1][1]) continue;
    const srJd = stations[i][0], sdJd = stations[i + 1][0];
    const srLon = natalBodyLonAt('mercury', srJd), sdLon = natalBodyLonAt('mercury', sdJd);
    let preJd = srJd - 1;
    while (preJd > srJd - 45) {
      if (signedDiff(natalBodyLonAt('mercury', preJd), sdLon) <= 0 && signedDiff(natalBodyLonAt('mercury', preJd + 1), sdLon) > 0) {
        let lo = preJd, hi = preJd + 1;
        for (let k = 0; k < 16; k++) { const mid = 0.5 * (lo + hi); if (signedDiff(natalBodyLonAt('mercury', mid), sdLon) <= 0) lo = mid; else hi = mid; }
        preJd = 0.5 * (lo + hi); break;
      }
      preJd -= 1;
    }
    let postJd = sdJd + 1;
    while (postJd < sdJd + 45) {
      if (signedDiff(natalBodyLonAt('mercury', postJd - 1), srLon) < 0 && signedDiff(natalBodyLonAt('mercury', postJd), srLon) >= 0) {
        let lo = postJd - 1, hi = postJd;
        for (let k = 0; k < 16; k++) { const mid = 0.5 * (lo + hi); if (signedDiff(natalBodyLonAt('mercury', mid), srLon) < 0) lo = mid; else hi = mid; }
        postJd = 0.5 * (lo + hi); break;
      }
      postJd += 1;
    }
    const preDt = localDtAtJd(preJd), srDt = localDtAtJd(srJd), sdDt = localDtAtJd(sdJd), postDt = localDtAtJd(postJd);
    if ([preDt.y, srDt.y, sdDt.y, postDt.y].includes(year)) {
      out.push({
        preShadowStart: preDt, stationRetro: srDt, retroDegFormatted: fmtDeg(srLon), retroSignIndex: Math.floor(srLon / 30) % 12,
        stationDirect: sdDt, directDegFormatted: fmtDeg(sdLon), directSignIndex: Math.floor(sdLon / 30) % 12, postShadowEnd: postDt
      });
    }
  }
  return out;
}

export function mercuryShadowStatusOn(dateObj, city) {
  const ms = dateToMs(dateObj);
  for (const p of calcMercuryRetroshades(dateObj.y, city)) {
    const pre = dateToMs(p.preShadowStart), sr = dateToMs(p.stationRetro), sd = dateToMs(p.stationDirect), post = dateToMs(p.postShadowEnd);
    if (ms >= sr && ms <= sd) return { state: 'RETROGRADE', labelKa: `☿ მერკური რეტროგრადულია (${p.stationRetro.d}.${p.stationRetro.m} – ${p.stationDirect.d}.${p.stationDirect.m})`, period: p };
    if (ms >= pre && ms < sr) return { state: 'PRE_SHADOW', labelKa: `☿ მერკურის წინა ჩრდილი (${p.preShadowStart.d}.${p.preShadowStart.m} – ${p.stationRetro.d}.${p.stationRetro.m})`, period: p };
    if (ms > sd && ms <= post) return { state: 'POST_SHADOW', labelKa: `☿ მერკურის უკანა ჩრდილი (${p.stationDirect.d}.${p.stationDirect.m} – ${p.postShadowEnd.d}.${p.postShadowEnd.m})`, period: p };
  }
  return { state: 'NONE', labelKa: 'მერკური პირდაპირი და ჩრდილის გარეშე', period: null };
}

export function calcPersonalLunations(natal, startDate, monthsCount = 6, city) {
  const endDateObj = new Date(Date.UTC(startDate.y, startDate.m - 1 + monthsCount, startDate.d));
  const endDate = { y: endDateObj.getUTCFullYear(), m: endDateObj.getUTCMonth() + 1, d: endDateObj.getUTCDate() };
  const jStart = julianDay(startDate.y, startDate.m, startDate.d, 0);
  const jEnd = julianDay(endDate.y, endDate.m, endDate.d, 0);
  const cusps = natal.houses.map((h) => h.lonDeg);
  const eclipses = [
    ...calcEclipses(startDate.y, city, natal),
    ...(endDate.y !== startDate.y ? calcEclipses(endDate.y, city, natal) : [])
  ];
  const out = [];
  let j = jStart;
  let prev0 = signedDiff(moonPosition(j).lonApp, sunLongitude(j));
  let prev180 = signedDiff(moonPosition(j).lonApp - 180, sunLongitude(j));
  while (j < jEnd) {
    const jn = j + 0.5;
    const cur0 = signedDiff(moonPosition(jn).lonApp, sunLongitude(jn));
    const cur180 = signedDiff(moonPosition(jn).lonApp - 180, sunLongitude(jn));
    for (const [isFull, pa, pb, oDeg] of [[false, prev0, cur0, 0], [true, prev180, cur180, 180]]) {
      if (pa <= 0 && pb > 0 && Math.abs(pb - pa) < 30) {
        let lo = j, hi = jn;
        for (let k = 0; k < 18; k++) {
          const mid = 0.5 * (lo + hi);
          if (signedDiff(moonPosition(mid).lonApp - oDeg, sunLongitude(mid)) < 0) lo = mid; else hi = mid;
        }
        const jm = 0.5 * (lo + hi);
        const baseOff = getCityOffsetHoursAtDateTime(city, startDate.y, startDate.m, 1, 12, 0);
        let dt = jdToLocal(jm, baseOff);
        const realOff = getCityOffsetHoursAtDateTime(city, dt.y, dt.m, dt.d, dt.h, dt.min);
        if (realOff !== baseOff) dt = jdToLocal(jm, realOff);
        const mLon = moonPosition(jm).lonApp;
        const ecl = eclipses.find((e) => Math.abs(Math.round((dateToMs(e) - dateToMs(dt)) / 86400000)) <= 1);
        const contacts = [];
        for (const np of natal.planets.slice(0, 7)) {
          const diff = Math.abs(signedDiff(mLon, np.lonDeg));
          if (diff <= 3) contacts.push(`☌ ${np.symbol} ${np.nameKa}`);
          else if (Math.abs(diff - 180) <= 3) contacts.push(`☍ ${np.symbol} ${np.nameKa}`);
          else if (Math.abs(diff - 90) <= 3) contacts.push(`□ ${np.symbol} ${np.nameKa}`);
        }
        out.push({
          date: dt, isFullMoon: isFull,
          eclipseLabelKa: ecl ? `${ecl.isSolar ? 'მზის' : 'მთვარის'} დაბნელება (${ecl.subtypeKa})` : null,
          lonDeg: mLon, signIndex: Math.floor(mLon / 30) % 12, formattedDeg: fmtDeg(mLon),
          natalHouse: natal.unknownTime ? null : houseOfLon(mLon, cusps).house,
          natalContactsKa: contacts
        });
      }
    }
    prev0 = cur0; prev180 = cur180; j = jn;
  }
  return out.sort((a, b) => dateToMs(a.date) - dateToMs(b.date));
}
