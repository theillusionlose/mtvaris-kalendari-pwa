// 14 Canonical Local Tools + CitationRegistry + LiveSnapshot + 6-Layer Anti-Hallucination GroundingVerifier
import { CITIES, getNowInCity, Storage } from './storage.js';
import {
  ZODIAC_KA, computeLunarDay, computeAstroEvents, getCurrentPlanetarySlot,
  haircutRating, gardenRating, calcNumerology, calcDestinyWillGraph,
  calcDestinyMatrix, calcNatalChart, calcTransits, calcEclipses,
  calcHoroscopes, calcLoveYearly, calcLoveRelationship, calcPersonalCycles,
  calcBiorhythms, findBestDays, pad2
} from './engines.js';
import {
  calcAnnualProfection, calcSecondaryProgressions,
  calcPatternsAndDominants, mercuryShadowStatusOn
} from './classical_engine.js';
import { evaluateMedicalDateTime, findBestMedicalDays, parseCustomProcedure, VERDICT_META } from './medical_engine.js';
import { sharedKnowledgeIndex, normalizeKa } from './giorgi_kb.js';

export class CitationRegistry {
  constructor() {
    this.byKey = new Map();
    this.byId = new Map();
  }

  register(title, moduleKa, url = null, snippet = '', sourceType = 'APP_DATA') {
    const cleanUrl = (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) ? url.trim() : null;
    const key = `${sourceType}|${moduleKa}|${title}|${cleanUrl || ''}`;
    if (this.byKey.has(key)) return this.byKey.get(key).id;
    const id = `SRC-${this.byId.size + 1}`;
    const entry = {
      id,
      sourceType,
      title: String(title || '').trim().slice(0, 160),
      moduleKa: String(moduleKa || '').trim().slice(0, 120),
      url: cleanUrl,
      snippet: String(snippet || '').trim().slice(0, 240)
    };
    this.byKey.set(key, entry);
    this.byId.set(id, entry);
    return id;
  }

  getAll() { return Array.from(this.byId.values()); }
  getById(id) { return this.byId.get(id) || null; }
  hasId(id) { return this.byId.has(id); }
}

const OUT_OF_OFFLINE_PATTERNS = [
  /ალქიმი|მაგნუმ\s*ოპუს|ფილოსოფიურ[ია]?\s*ქვ|სმარაგდ|ნიგრედი|ალბედო|რუბედო|alchemy|magnum opus|philosopher'?s stone/i,
  /კაბალ|სეფიროტ|ზოჰარ|ქლიფოთ|kabbalah|sephiroth|zohar|qliphoth/i,
  /გნოსტიც|დემიურგ|პლერომა|gnostic|demiurge|pleroma/i,
  /ყურან|ბიბლი|სახარებ|თალმუდ|ვედებ|უპანიშად|სუფიზმ|ბჰაგავად|თორა|quran|bible|gospel|talmud|vedas|upanishad|sufism|bhagavad/i,
  /ქრისტიანობ.*ისლამ|ისლამ.*ქრისტიანობ|ბუდიზმ.*ინდუიზმ|ჰინდუიზმ|შედარებით.*რელიგ|comparative religion/i,
  /გოეტია|ენოქიან|თელემ|კროული|როზენკროიც|ჰერმეტიზმ|კიბალიონ|თოთის\s*ტარო|goetia|enochian|thelema|crowley|rosicrucian|hermeticism|kybalion/i
];

const LOCAL_DOMAIN_PATTERNS = [
  /მთვარ|კალენდარ|პლანეტ|ნატალ|ტრანზიტ|სოლარ|პროფექც|პროგრეს|ფირდარ|ასპექტ|ასცენდენტ|ქირონ|ლილიტ|დაბნელებ|ვოკ|კურსის\s*გარეშე/i,
  /ნუმეროლოგ|პითაგორ|მატრიც|არკან|კარმულ|ბედისწერ|ჩაკრ|ცხოვრების\s*გზ|ბიორითმ/i,
  /სამედიცინ|კბილ|ოპერაცი|ქირურგ|სტომატოლოგ|თმის\s*შეჭრ|მებაღე/i,
  /ჰოროსკოპ|რუნ|დრუიდ|მაია|აღმოსავლ|ტარო|ლენორმან|ოშო|ანგელოზ|იძინ|ჰექსაგრამ|სიყვარულის\s*ბარათ|ბედის\s*ბარათ|სიზმარ|სიზმრ/i
];

export function checkOfflineScopeGate(userQuery, internetEnabled, kb = sharedKnowledgeIndex) {
  if (internetEnabled) return { blocked: false, refusalText: '' };
  const q = String(userQuery || '').trim();
  if (q.length < 4) return { blocked: false, refusalText: '' };

  const matchedOut = OUT_OF_OFFLINE_PATTERNS.map((rx) => q.match(rx)?.[0]).filter(Boolean);
  const localHit = LOCAL_DOMAIN_PATTERNS.some((rx) => rx.test(q));
  if (matchedOut.length > 0 && !localHit) {
    // Check whether the out-of-domain term itself actually exists in the offline KB (avoid false hits on generic words like "ხე")
    const termHits = kb.loaded ? kb.search(matchedOut.join(' '), null, 3) : [];
    const maxScore = termHits[0]?.score || 0;
    if (maxScore < 3.0) {
      return {
        blocked: true,
        refusalText: [
          'აპლიკაციას არ აქვს საკმარისი ცოდნა ამ თემაზე.',
          '',
          'ჩემი 30-წლიანი გამოცდილებით დიდი სიამოვნებით გაგიზიარებდი ამ სწავლებას და პარალელებს სხვა ტრადიციებთან, მაგრამ ახლა **ინტერნეტი გამორთულია (`🔒 OFF`)** და მე მკაცრად მხოლოდ აპლიკაციის შიდა ბაზით ვხელმძღვანელობ.',
          '',
          'აპლიკაციაში ხელმისაწვდომია: მთვარის კალენდარი, პლანეტური საათები, ნატალური რუკა, პროფექციები და პროგრესიები, სამედიცინო ასტროლოგია, ნუმეროლოგია, პითაგორას კვადრატი, ბედის მატრიცა (22 არკანი), 5 ჰოროსკოპი, 52-ბარათიანი მატრიცა, ორაკულები (ოშო, ლენორმანი, ანგელოზები, ი-ძინი) და სიზმრების ლექსიკონი.',
          '',
          'თუ გინდა სრულფასოვანი პასუხი და გარე წყაროები, ზედა ზოლში ჩართე **„🌐 ინტერნეტი ON“** და იგივე კითხვა გამომიგზავნე.'
        ].join('\n')
      };
    }
  }
  return { blocked: false, refusalText: '' };
}

export function verifyResponse(rawText, registry, webCitations = [], internetEnabled = false) {
  let text = String(rawText || '').trim();
  let leakedUrlRemoved = false;

  const validLocalIds = new Set();
  text = text.replace(/\[SRC-(\d+)\]/g, (full, num) => {
    const id = `SRC-${num}`;
    if (registry.hasId(id)) {
      validLocalIds.add(id);
      return full;
    }
    return '';
  });

  if (!internetEnabled && /https?:\/\/[^\s)\]>]+/i.test(text)) {
    leakedUrlRemoved = true;
    text = text.replace(/https?:\/\/[^\s)\]>]+/gi, '').replace(/  +/g, ' ').trim();
  }

  const isRefusal = /არ აქვს საკმარისი ცოდნა|ბაზაში არ მოიძებნება|მხოლოდ აპლიკაციის ბაზაში/i.test(text);
  const merged = [];
  for (const id of validLocalIds) {
    const c = registry.getById(id);
    if (c) merged.push(c);
  }
  if (!isRefusal && merged.length === 0) {
    merged.push(...registry.getAll().slice(0, 5));
  }
  if (internetEnabled && Array.isArray(webCitations)) {
    merged.push(...webCitations);
  }

  const seen = new Set();
  const deduped = [];
  for (const c of merged) {
    const k = `${c.sourceType}|${c.url || ''}|${c.title}`;
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(c);
    }
  }

  return {
    cleanedText: text.replace(/\n{3,}/g, '\n\n').trim(),
    citations: deduped,
    isRefusal,
    leakedUrlRemoved
  };
}

export function toolStatusLabel(name) {
  const map = {
    search_app_knowledge: '🔍 ვეძებ აპლიკაციის ცოდნის ბაზაში...',
    get_lunar_day: '🌙 ვითვლი მთვარის დღეს და ასტრო მოვლენებს...',
    get_my_day_briefing: '✨ ვამზადებ პირადი დღის ანალიზს...',
    get_numerology_and_matrix: '🔢 ვითვლი ნუმეროლოგიას და ბედის მატრიცას...',
    get_natal_chart: '🪐 ვითვლი ნატალურ რუკას...',
    get_transits_and_forecasts: '🌌 ვითვლი ტრანზიტებსა და პროგნოზებს...',
    get_classical_astrology: '📜 ვითვლი პროფექციებსა და პროგრესიებს...',
    get_medical_astrology: '⚕️ ვამოწმებ სამედიცინო ასტროლოგიის წესებს...',
    get_horoscopes: '🌟 ვამოწმებ ჰოროსკოპებს...',
    get_love_cards: '🃏 ვითვლი ბედისა და სიყვარულის ბარათებს...',
    get_oracles_and_iching: '☯️ ვამოწმებ ორაკულს და ი-ძინს...',
    search_dreams: '💭 ვეძებ სიზმრების ლექსიკონში...',
    get_electional_dates: '📅 ვეძებ საუკეთესო თარიღებს...',
    get_user_records: '📓 ვკითხულობ შენახულ ჩანაწერებს...'
  };
  return map[name] || '⚙️ ვამუშავებ მონაცემებს...';
}

export function getToolDefinitions() {
  const p = (type, description) => ({ type, description });
  const s = (properties, required = []) => (required.length ? { type: 'object', properties, required } : { type: 'object', properties });
  return [
    { name: 'search_app_knowledge', description: 'Georgian BM25 search across all 21 embedded knowledge bases.', parameters: s({ query: p('string', 'Query in Georgian/English'), domain: p('string', 'Optional domain filter'), limit: p('integer', '1..10') }, ['query']) },
    { name: 'get_lunar_day', description: 'Compute lunar day(s), Moon sign, phase, VoC, retrogrades, haircut/garden favorability.', parameters: s({ date: p('string', 'YYYY-MM-DD'), city_id: p('string', 'City id') }, ['date']) },
    { name: 'get_my_day_briefing', description: 'Combined personal daily briefing (lunar, personal cycles, biorhythms).', parameters: s({ date: p('string', 'YYYY-MM-DD'), profile_id: p('string', 'Profile id') }) },
    { name: 'get_numerology_and_matrix', description: 'Calculate Life Path, Pythagoras square, Destiny & Will Graph, and 22-Arcana Destiny Matrix.', parameters: s({ birth_date: p('string', 'YYYY-MM-DD'), target_date: p('string', 'YYYY-MM-DD') }, ['birth_date']) },
    { name: 'get_natal_chart', description: 'Calculate Astro-Seek precision natal chart (planets, houses, aspects, ASC/MC).', parameters: s({ birth_date: p('string', 'YYYY-MM-DD'), birth_hour: p('integer', '0..23'), birth_minute: p('integer', '0..59'), birth_city_id: p('string', 'City id') }, ['birth_date']) },
    { name: 'get_transits_and_forecasts', description: 'Calculate live transits to natal chart and upcoming eclipses.', parameters: s({ birth_date: p('string', 'YYYY-MM-DD'), target_date: p('string', 'YYYY-MM-DD'), birth_hour: p('integer', '0..23'), birth_minute: p('integer', '0..59'), birth_city_id: p('string', 'City id') }, ['birth_date']) },
    { name: 'get_classical_astrology', description: 'Annual Profections, Secondary Progressions, Chart Shape, Mercury Retroshade.', parameters: s({ birth_date: p('string', 'YYYY-MM-DD'), target_date: p('string', 'YYYY-MM-DD'), birth_hour: p('integer', '0..23'), birth_minute: p('integer', '0..59'), birth_city_id: p('string', 'City id') }, ['birth_date']) },
    { name: 'get_medical_astrology', description: 'Evaluate medical procedure suitability and find upcoming best days/hours.', parameters: s({ procedure_query: p('string', 'Procedure in Georgian'), date: p('string', 'YYYY-MM-DD'), hour: p('integer', '0..23'), city_id: p('string', 'City id') }) },
    { name: 'get_horoscopes', description: 'Eastern, Druid, Mayan, Runes, and Tarot horoscopes (honestly keeping tragos.ru gaps).', parameters: s({ birth_date: p('string', 'YYYY-MM-DD') }, ['birth_date']) },
    { name: 'get_love_cards', description: '52-card Love & Destiny spread and optional relationship compatibility.', parameters: s({ birth_date: p('string', 'YYYY-MM-DD'), partner_birth_date: p('string', 'YYYY-MM-DD'), target_date: p('string', 'YYYY-MM-DD') }, ['birth_date']) },
    { name: 'get_oracles_and_iching', description: 'Search Osho Zen, Lenormand, Angels decks or I-Ching hexagrams (1..64).', parameters: s({ deck: p('string', 'osho|lenormand|angels|iching'), card_query: p('string', 'Keyword'), hexagram_number: p('integer', '1..64') }) },
    { name: 'search_dreams', description: 'Search dream dictionary and lunar day dream meaning.', parameters: s({ query: p('string', 'Dream symbol'), lunar_day: p('integer', '1..30') }, ['query']) },
    { name: 'get_electional_dates', description: 'Find best upcoming dates for haircut, gardening, or eclipses.', parameters: s({ activity_query: p('string', 'haircut|garden|eclipses'), start_date: p('string', 'YYYY-MM-DD'), days_ahead: p('integer', '7..90') }, ['activity_query']) },
    { name: 'get_user_records', description: 'Read saved profiles, dreams, I-Ching history, oracle history, or day notes.', parameters: s({ category: p('string', 'profiles|dreams|iching|oracles|notes|all') }, ['category']) }
  ];
}

function parseYmd(str, fallbackObj) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
  if (!m) return fallbackObj;
  const y = Math.max(1801, Math.min(2046, parseInt(m[1], 10)));
  const mo = Math.max(1, Math.min(12, parseInt(m[2], 10)));
  const d = Math.max(1, Math.min(31, parseInt(m[3], 10)));
  return { year: y, month: mo, day: d };
}

function fmtYmd(o) { return `${o.year}-${pad2(o.month)}-${pad2(o.day)}`; }
function resolveCity(id, fallback) {
  const c = String(id || '').trim().toLowerCase();
  return CITIES.find((x) => x.id === c || x.nameKa.toLowerCase() === c) || fallback || CITIES[0];
}

function safeStorageCall(fn, fallback) {
  try { return fn(); } catch { return fallback; }
}

export function buildLiveSnapshot(activeProfile, activeCity, launchContext, registry) {
  const city = activeCity || CITIES[0];
  const now = getNowInCity(city);
  const info = computeLunarDay(now.year, now.month, now.day, city);
  const ev = computeAstroEvents(now.year, now.month, now.day, city);
  const slot = getCurrentPlanetarySlot(now, city);
  const sign = ZODIAC_KA[info.zodiacSignIndexAtNoon] || '';
  const allDays = [info.startLunarDay, ...(info.transitions || []).map((t) => t.lunarDay)].filter((v, i, a) => a.indexOf(v) === i);
  const retros = (ev.retrogradePlanets || []).map((r) => r.planet?.nameKa || r.nameKa).filter(Boolean).join(', ') || 'არცერთი';
  const vocs = (ev.voidOfCourse || ev.vocIntervals || []).map((v) => v.range || `${pad2(Math.floor(v.start / 60))}:${pad2(v.start % 60)}-${pad2(Math.floor(v.end / 60))}:${pad2(v.end % 60)}`).join(', ') || 'არ არის';

  const lunarCid = registry.register(`დღევანდელი მთვარის მდგომარეობა (${fmtYmd(now)})`, 'LunarEngine / Tragos.ru', 'https://tragos.ru/lunar-calendar/', `მთვარის დღე: ${allDays.join('/')}, ნიშანი: ${sign}`);
  const evCid = registry.register(`ასტრო მოვლენები (${fmtYmd(now)})`, 'AstroEvents / Astro-Seek', 'https://www.astro-seek.com/', `VoC: ${vocs}, რეტრო: ${retros}`);

  const lines = [
    '<APP_LIVE_SNAPSHOT>',
    `დღევანდელი თარიღი: ${fmtYmd(now)} | ქალაქი: ${city.nameKa} | დრო: ${pad2(now.hour)}:${pad2(now.minute)}`,
    `მთვარის დღე(ები): ${allDays.join(', ')} | ფაზა: ${info.phaseNameKa} (${info.illuminationPercent}%) | ნიშანი: ${sign} [${lunarCid}]`,
    `VoC: ${vocs} | რეტროგრადული: ${retros} | პლანეტური საათი: ${slot?.planet?.nameKa || '-'} [${evCid}]`
  ];

  if (activeProfile) {
    const bc = resolveCity(activeProfile.birthCityId, city);
    const pCid = registry.register(`აქტიური პროფილი: ${activeProfile.name}`, 'მომხმარებლის პროფილი', null, `${activeProfile.birthDate} ${pad2(activeProfile.birthHour)}:${pad2(activeProfile.birthMinute)} (${bc.nameKa})`);
    lines.push(`აქტიური პროფილი: ${activeProfile.name} | დაბადება: ${activeProfile.birthDate} ${pad2(activeProfile.birthHour)}:${pad2(activeProfile.birthMinute)} | ${bc.nameKa} [${pCid}]`);
  }

  const profiles = safeStorageCall(() => Storage.getProfiles(), []);
  if (profiles.length) lines.push(`შენახული პროფილები (${profiles.length}): ${profiles.slice(0, 8).map((p) => `${p.name} (${p.birthDate})`).join(', ')}`);

  if (launchContext) {
    lines.push(`<CURRENT_SCREEN_CONTEXT screen="${launchContext.screenNameKa}">`);
    lines.push(String(launchContext.summaryText || '').slice(0, 900));
    lines.push('</CURRENT_SCREEN_CONTEXT>');
  }
  lines.push('</APP_LIVE_SNAPSHOT>');
  return lines.join('\n');
}

export function executeTool(name, args = {}, activeProfile = null, activeCity = CITIES[0], registry = new CitationRegistry(), kb = sharedKnowledgeIndex) {
  try {
    const city = resolveCity(args.city_id || args.birth_city_id, activeCity);
    const now = getNowInCity(city);
    const defBirth = activeProfile ? parseYmd(activeProfile.birthDate, { year: 1990, month: 5, day: 15 }) : { year: 1990, month: 5, day: 15 };
    const bHour = Number.isFinite(+args.birth_hour) ? Math.max(0, Math.min(23, +args.birth_hour)) : (activeProfile?.birthHour ?? 12);
    const bMin = Number.isFinite(+args.birth_minute) ? Math.max(0, Math.min(59, +args.birth_minute)) : (activeProfile?.birthMinute ?? 0);

    switch (name) {
      case 'search_app_knowledge': {
        const hits = kb.search(args.query || '', args.domain || null, Number(args.limit) || 6);
        const results = hits.map((h) => {
          const cid = registry.register(h.passage.title, h.passage.sourceLabel, h.passage.sourceUrl, h.passage.text.slice(0, 200));
          return { citation_id: cid, domain: h.passage.domain, title: h.passage.title, score: +h.score.toFixed(2), text: h.passage.text.slice(0, 900), source: h.passage.sourceLabel };
        });
        return JSON.stringify({ count: results.length, results });
      }
      case 'get_lunar_day': {
        const d = parseYmd(args.date, now);
        const info = computeLunarDay(d.year, d.month, d.day, city);
        const ev = computeAstroEvents(d.year, d.month, d.day, city);
        const allDays = [info.startLunarDay, ...(info.transitions || []).map((t) => t.lunarDay)].filter((v, i, a) => a.indexOf(v) === i);
        const cid = registry.register(`მთვარის კალენდარი: ${fmtYmd(d)} (${allDays.join('/')} დღე)`, 'Tragos.ru — მთვარის კალენდარი', 'https://tragos.ru/lunar-calendar/');
        return JSON.stringify({
          citation_id: cid,
          date: fmtYmd(d),
          city: city.nameKa,
          lunar_days: allDays,
          phase: `${info.phaseNameKa} (${info.illuminationPercent}%)`,
          moon_sign: ZODIAC_KA[info.zodiacSignIndexAtNoon],
          haircut: haircutRating(info),
          garden: gardenRating(info),
          retrograde_planets: (ev.retrogradePlanets || []).map((r) => r.planet?.nameKa || r.nameKa).filter(Boolean)
        });
      }
      case 'get_my_day_briefing': {
        const d = parseYmd(args.date, now);
        const lunar = JSON.parse(executeTool('get_lunar_day', { date: fmtYmd(d), city_id: city.id }, activeProfile, city, registry, kb));
        const cycles = calcPersonalCycles(defBirth, d);
        const bio = calcBiorhythms(defBirth, d);
        const cid = registry.register(`პერსონალური დღის პროფილი (${fmtYmd(d)})`, 'ჩემი დღე — ნუმეროლოგია და ბიორითმები', 'https://tragos.ru/numerology/');
        return JSON.stringify({ citation_id: cid, lunar, personal_cycles: cycles, biorhythms: bio?.today || bio });
      }
      case 'get_numerology_and_matrix': {
        const bd = parseYmd(args.birth_date, defBirth);
        const td = parseYmd(args.target_date, now);
        const num = calcNumerology(bd.year, bd.month, bd.day);
        const dw = calcDestinyWillGraph(bd.year, bd.month, bd.day, td);
        const dm = calcDestinyMatrix(bd.year, bd.month, bd.day, td);
        const nCid = registry.register(`ნუმეროლოგია და პითაგორა (${fmtYmd(bd)})`, 'Tragos.ru / აპლიკაცია 69', 'https://tragos.ru/numerology/');
        const mCid = registry.register(`ბედის მატრიცა (${fmtYmd(bd)})`, 'ბედის მატრიცა (22 არკანი)', 'https://matrix-destiny.com/');
        return JSON.stringify({
          numerology_citation_id: nCid,
          matrix_citation_id: mCid,
          birth_date: fmtYmd(bd),
          life_path: num.lifePathDisplay || num.lifePathKey,
          psychotype: num.psychoTypeId,
          digit_counts: num.digitCounts,
          destiny_will: { destiny_code: dw.destinyCode, will_code: dw.willCode, summary: dw.currentSummaryKa },
          destiny_matrix: { a: dm.a, b: dm.b, c: dm.c, d: dm.d, e: dm.e, karmic_tail: dm.karmicTailCode, love_point: dm.lovePoint, money_point: dm.moneyPoint, personal_purpose: dm.personalPurpose, social_purpose: dm.socialPurpose, spiritual_purpose: dm.spiritualPurpose }
        });
      }
      case 'get_natal_chart': {
        const bd = parseYmd(args.birth_date, defBirth);
        const chart = calcNatalChart(bd.year, bd.month, bd.day, bHour, bMin, city);
        const cid = registry.register(`ნატალური რუკა (${fmtYmd(bd)} ${pad2(bHour)}:${pad2(bMin)}, ${city.nameKa})`, 'Astro-Seek — ნატალური რუკა', 'https://www.astro-seek.com/');
        return JSON.stringify({
          citation_id: cid,
          asc: `${ZODIAC_KA[chart.ascSignIndex]} ${chart.ascFormatted}`,
          mc: `${ZODIAC_KA[chart.mcSignIndex]} ${chart.mcFormatted}`,
          planets: (chart.planets || []).map((pl) => `${pl.nameKa}: ${ZODIAC_KA[pl.signIndex]} ${pl.formattedDeg}, სახლი ${pl.house}${pl.isRetrograde ? ' (R)' : ''}`),
          aspects: (chart.aspects || []).slice(0, 14).map((a) => `${a.planet1NameKa} ${a.type?.nameKa || ''} ${a.planet2NameKa} (${a.formattedOrb})`),
          elements: chart.elementTotals
        });
      }
      case 'get_transits_and_forecasts': {
        const bd = parseYmd(args.birth_date, defBirth);
        const td = parseYmd(args.target_date, now);
        const natal = calcNatalChart(bd.year, bd.month, bd.day, bHour, bMin, city);
        const tr = calcTransits(natal, td.year, td.month, td.day, 12, 0, city);
        const ecl = calcEclipses(td.year, city, natal).slice(0, 4);
        const cid = registry.register(`ტრანზიტები და დაბნელებები (${fmtYmd(td)})`, 'Astro-Seek — პროგნოზები', 'https://www.astro-seek.com/');
        return JSON.stringify({
          citation_id: cid,
          target_date: fmtYmd(td),
          transit_planets: (tr.planets || []).map((pl) => `${pl.nameKa}: ${ZODIAC_KA[pl.signIndex]} ${pl.formattedDeg} (სახლი ${pl.natalHouse})${pl.isRetrograde ? ' (R)' : ''}`),
          transit_aspects: (tr.aspects || []).slice(0, 12).map((a) => `${a.planet1NameKa} ${a.type?.nameKa || ''} ${a.planet2NameKa} (${a.formattedOrb})`),
          eclipses: ecl.map((e) => `${e.dateStr || e.date}: ${e.titleKa}`)
        });
      }
      case 'get_classical_astrology': {
        const bd = parseYmd(args.birth_date, defBirth);
        const td = parseYmd(args.target_date, now);
        const targetDateObj = { y: td.year, m: td.month, d: td.day };
        const natal = calcNatalChart(bd.year, bd.month, bd.day, bHour, bMin, city);
        const prof = calcAnnualProfection(natal, targetDateObj, city);
        const prog = calcSecondaryProgressions(natal, targetDateObj, city);
        const pat = calcPatternsAndDominants(natal);
        const merc = mercuryShadowStatusOn(targetDateObj, city);
        const pSun = (prog.planets || []).find((p) => p.id === 'sun');
        const pMoon = (prog.planets || []).find((p) => p.id === 'moon');
        const cid = registry.register(`კლასიკური ასტროლოგია (${fmtYmd(td)})`, 'Astro-Seek — პროფექციები და პროგრესიები', 'https://www.astro-seek.com/');
        return JSON.stringify({
          citation_id: cid,
          profection: { age: prof.age, house: prof.house, sign: ZODIAC_KA[prof.signIndex], lord: prof.lordNameKa },
          progressions: {
            sun: pSun ? `${ZODIAC_KA[pSun.signIndex]} ${pSun.formattedDeg}` : null,
            moon: pMoon ? `${ZODIAC_KA[pMoon.signIndex]} ${pMoon.formattedDeg}` : null,
            lunation_phase_index: prog.lunationPhaseIndex
          },
          chart_shape: pat.chartShape?.key || pat.shape?.titleKa || '',
          mercury_shadow: merc.labelKa || merc.state || ''
        });
      }
      case 'get_medical_astrology': {
        const d = parseYmd(args.date, now);
        const h = Number.isFinite(+args.hour) ? Math.max(0, Math.min(23, +args.hour)) : 11;
        const pq = String(args.procedure_query || '').trim();
        const report = evaluateMedicalDateTime(d.year, d.month, d.day, h, 0, city, [], pq);
        const best = findBestMedicalDays(d.year, d.month, d.day, 21, city, [], pq).slice(0, 5);
        const cid = registry.register(`სამედიცინო ასტროლოგია: ${pq || 'ზოგადი'} (${fmtYmd(d)})`, 'Astro-Seek + კლასიკური ელექციური ასტროლოგია', 'https://www.astro-seek.com/');
        return JSON.stringify({
          citation_id: cid,
          evaluated_date: `${fmtYmd(d)} ${pad2(h)}:00`,
          moon_sign: ZODIAC_KA[report.moonSignIndex],
          moon_organs: report.moonOrgansKa,
          verdict: VERDICT_META[report.overallVerdict]?.label || report.overallVerdict,
          score: report.overallScore,
          parsed_procedure: pq ? parseCustomProcedure(pq) : null,
          upcoming_best_days: best.map((x) => `${x.dateStr || `${x.year}-${pad2(x.month)}-${pad2(x.day)}`}: ქულა ${x.bestScore}`),
          medical_disclaimer: 'ეს არის ტრადიციული ასტროლოგიური რჩევა და არ ცვლის ექიმის დიაგნოზს.'
        });
      }
      case 'get_horoscopes': {
        const bd = parseYmd(args.birth_date, defBirth);
        const h = calcHoroscopes(bd.year, bd.month, bd.day);
        const cid = registry.register(`5 ჰოროსკოპი (${fmtYmd(bd)})`, 'Tragos.ru — ჰოროსკოპები', 'https://tragos.ru/');
        return JSON.stringify({ citation_id: cid, result: h });
      }
      case 'get_love_cards': {
        const bd = parseYmd(args.birth_date, defBirth);
        const td = parseYmd(args.target_date, now);
        const bObj = { y: bd.year, m: bd.month, d: bd.day };
        const spread = calcLoveYearly(bObj, td);
        const cid = registry.register(`ბედის და სიყვარულის ბარათები (${fmtYmd(bd)})`, 'Robert Camp 52-ბარათიანი მატრიცა', 'https://tragos.ru/');
        const out = { citation_id: cid, spread };
        if (args.partner_birth_date) {
          const pd = parseYmd(args.partner_birth_date, bd);
          out.relationship = calcLoveRelationship(bObj, { y: pd.year, m: pd.month, d: pd.day });
        }
        return JSON.stringify(out);
      }
      case 'get_oracles_and_iching': {
        return executeTool('search_app_knowledge', { query: args.card_query || args.deck || 'იძინი', domain: args.deck === 'iching' ? 'iching' : null, limit: 4 }, activeProfile, city, registry, kb);
      }
      case 'search_dreams': {
        return executeTool('search_app_knowledge', { query: args.query || 'სიზმარი', domain: 'dreams', limit: 5 }, activeProfile, city, registry, kb);
      }
      case 'get_electional_dates': {
        const d = parseYmd(args.start_date, now);
        const act = String(args.activity_query || '').toLowerCase();
        if (act.includes('eclipse') || act.includes('დაბნელ')) {
          const ecl = calcEclipses(d.year, city, null);
          const cid = registry.register(`დაბნელებები ${d.year}`, 'Astro-Seek — დაბნელებები', 'https://www.astro-seek.com/');
          return JSON.stringify({ citation_id: cid, eclipses: ecl.map((e) => `${e.dateStr || e.date}: ${e.titleKa}`) });
        }
        const goalId = (act.includes('garden') || act.includes('ბაღ')) ? 'garden' : 'haircut';
        const days = findBestDays(d.year, d.month, d.day, Math.min(90, Math.max(7, +args.days_ahead || 30)), goalId, true, false, city).slice(0, 8);
        const cid = registry.register(`საუკეთესო დღეები (${goalId})`, 'FavorabilityEngine / Tragos.ru', 'https://tragos.ru/lunar-calendar/');
        return JSON.stringify({ citation_id: cid, goal: goalId, best_days: days });
      }
      case 'get_user_records': {
        const cat = String(args.category || 'all').toLowerCase();
        const cid = registry.register(`მომხმარებლის ჩანაწერები (${cat})`, 'ლოკალური მეხსიერება', null);
        const res = { citation_id: cid };
        if (cat === 'all' || cat === 'profiles') res.profiles = safeStorageCall(() => Storage.getProfiles(), []);
        if (cat === 'all' || cat === 'dreams') res.dreams = safeStorageCall(() => Storage.getDreams().slice(0, 8), []);
        if (cat === 'all' || cat === 'iching') res.iching = safeStorageCall(() => Storage.getIChingHistory().slice(0, 8), []);
        if (cat === 'all' || cat === 'oracles') res.oracles = safeStorageCall(() => Storage.getOracleHistory().slice(0, 8), []);
        if (cat === 'all' || cat === 'notes') res.notes = safeStorageCall(() => Storage.getDayNotesMap(), {});
        return JSON.stringify(res);
      }
      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (e) {
    return JSON.stringify({ error: String(e?.message || e) });
  }
}

export function inferFallbackTools(query, activeProfile) {
  const q = normalizeKa(query);
  const bDate = activeProfile?.birthDate;
  const out = [];
  if (/კბილ|ოპერაცი|ქირურგ|სამედიცინ|პროცედურ|სტომატოლოგ/.test(q)) out.push(['get_medical_astrology', { procedure_query: query }]);
  if (/მატრიც|პითაგორ|ნუმეროლოგ|არკან|კარმულ|ბედისწერ/.test(q) && bDate) out.push(['get_numerology_and_matrix', { birth_date: bDate }]);
  if (/ნატალ|ასცენდენტ|პირადი რუკ|ქირონ|ლილიტ/.test(q) && bDate) out.push(['get_natal_chart', { birth_date: bDate }]);
  if (/ტრანზიტ|სოლარ|პროგნოზ|დაბნელებ/.test(q) && bDate) out.push(['get_transits_and_forecasts', { birth_date: bDate }]);
  if (/პროფექც|პროგრეს|ფირდარ|სატურნის დაბრუნ/.test(q) && bDate) out.push(['get_classical_astrology', { birth_date: bDate }]);
  if (/სიზმარ|სიზმრ/.test(q)) out.push(['search_dreams', { query }]);
  out.push(['search_app_knowledge', { query, limit: 5 }]);
  return out.slice(0, 3);
}
