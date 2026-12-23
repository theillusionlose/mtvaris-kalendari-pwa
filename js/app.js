import { CITIES, Storage, cityDisplayTitle, formatOffsetLabel, getNowInCity } from './storage.js';
import {
  MONTHS_KA, ZODIAC_KA, ZODIAC_SYMBOLS, CELL_TITLES_KA, CELL_SHORT_KA,
  RUNE_SYMBOLS, EASTERN_SYMBOLS, FAV_LABEL, FAV_COLOR,
  daysInMonth, formatLunarDayOrdinal, formatLunarDayShort, fmtTime, pad2,
  clearAstroCaches, computeLunarMonth, computeLunarDay,
  haircutRating, gardenRating, haircutBreakdown, gardenBreakdown, setVocTraditional7, isVocTraditional7, activeLunarDay as activeLunarDayFor,
  computePlanetarySchedule, getCurrentPlanetarySlot, computeAstroEvents,
  calcNumerology, calcCompatibility, calcDestinyWillGraph,
  calcDestinyMatrix, calcDestinyMatrixCompat, calcNatalChart, calcTransits,
  calcSolarReturn, calcSynastry, calcHoroscopes,
  calcLoveYearly, calcLoveRelationship, isRedSuit, moonPhaseSvg,
  ELECTIONAL_GOALS, calcPersonalCycles, calcBiorhythms, findBestDays, calcEclipses, calcMonthlyTransits
} from './engines.js';
import {
  VERDICT_META, MEDICAL_CATEGORIES, MEDICAL_PROCEDURES,
  parseCustomProcedure, evaluateMedicalDateTime, findBestMedicalDays
} from './medical_engine.js';
import { openPdfExportModal } from './pdf.js';
import { initGiorgiChat, openGiorgiChat } from './giorgi_chat.js';
import {
  renderMercuryBadgeHtml, renderPatternsCardHtml, renderClassicalCardHtml,
  renderLunationsShadowHtml, renderForecastsTabHtml, renderExtraReturnHtml, renderCompositeDavisonHtml
} from './classical_ui.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const jsonCache = new Map();
setVocTraditional7(localStorage.getItem('mk_voc_trad7') === '1');
function renderTierBadge(tier, sourceLabel = '') {
  const meta = {
    astronomy: { icon: '🔬', label: 'ასტრონომიული ფაქტი', color: '#5DD39E' },
    classical: { icon: '📜', label: 'კლასიკური ტრადიცია', color: '#E6C27A' },
    esoteric:  { icon: '✨', label: 'თანამედროვე ეზოთერიკა', color: '#7BB8FF' }
  }[tier] || { icon: '📜', label: 'კლასიკური ტრადიცია', color: '#E6C27A' };
  const txt = sourceLabel ? `${meta.label} • ${sourceLabel}` : meta.label;
  return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:${meta.color}22;border:1px solid ${meta.color}66;color:${meta.color};font-size:10.5px;font-weight:600;margin-top:6px">${meta.icon} ${esc(txt)}</span>`;
}
async function loadJson(file) {
  if (jsonCache.has(file)) return jsonCache.get(file);
  const res = await fetch(`./assets/${file}`);
  const data = await res.json();
  jsonCache.set(file, data);
  return data;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const _initBirth = Storage.getActiveBirth();

const state = {
  tab: 'calendar',
  city: Storage.getCity(),
  // Calendar sub-navigation
  calView: 'years', // years | myday | medical | finder | eclipses | months | days | detail
  showAllYears: false,
  medMode: 'check', // check | find
  medDate: null,
  medTime: null,
  medCat: 'all',
  medSelectedIds: [],
  medCustom: '',
  medRange: 30,
  myDayDate: null,
  myDaySelSlot: null,
  myDayLunarOpen: false,
  myDayVocOpen: false,
  myDayRetroId: null,
  myDayHourDescOpen: false,
  myDayTrPlanet: 'sun',
  myDayPeriodOpen: false,
  myDayArcOpen: false,
  finderGoal: 'haircut',
  finderDays: 30,
  finderAvoidVoc: true,
  finderAvoidMerc: false,
  eclipseYear: null,
  selYear: null,
  selMonth: null,
  selDay: null,
  detailTab: 'desc', // desc | hours | astro
  detailOnlyDay: null, // null = show both lunar days; int = isolate that lunar day
  dayFilter: 'all', // all | haircut | garden
  expandedHour: null,
  expandedRetro: null,
  // Numerology
  numTab: 'personal', // personal | compat | matrix
  birth1: { y: _initBirth.y || 1990, m: _initBirth.m || 5, d: _initBirth.d || 15 },
  birth2: { y: 1992, m: 8, d: 22 },
  activeProfileId: null,
  partner2ProfileId: null,
  selCell: 1,
  dwGuideOpen: false,
  dmMode: 'personal', // personal | compat
  dmSelectedNode: 'E',
  dmFullArcana: false,
  dmSelectedChakra: null,
  dmOpenSections: { tail: true, channel: true, lineage: false, purpose: true, chakras: true, ages: false },
  // Horoscopes & Astro-Seek Natal
  horoTopTab: 'five', // five | lovecards | natal
  horoSys: 'eastern',
  loveSubMode: 'personal', // personal | rel
  natalTime: { h: _initBirth.h ?? 12, min: _initBirth.min ?? 0 },
  natalCityId: _initBirth.cityId || 'tbilisi',
  natalUnknownTime: false,
  natalHouseSys: 'Placidus',
  natalMode: 'natal', // natal | transits | solar | synastry
  transitSubTab: 'day', // day | month
  natalSelectedPlanet: 'sun',
  natalAspSel: null,
  natalOpenSections: { asc: false, planets: true, houses: false, aspects: true, elements: true },
  transitDate: null,
  transitSel: 'sun',
  solarYear: null,
  partner2Time: { h: 12, min: 0 },
  partner2CityId: 'tbilisi',
  synAspSel: null,
  // Oracles
  oracleDeck: 'iching', // iching | lenormand | angels | osho
  ichingSubTab: 'cast', // cast | library | history
  ichingQuestion: '',
  ichingTosses: [],
  ichingSaved: false,
  ichingSearch: '',
  cardMode: 'daily', // daily | three | history
  dailyRevealed: {},
  threeCards: {},
  threeRevealed: {},
  oracleQuestion: '',
  oracleSavedMsg: false,
  // Dreams
  dreamsTab: 'dict', // dict | journal
  dreamSearch: '',
  dreamCat: 'ყველა',
  expandedDream: null
};

const contentEl = document.getElementById('content');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalBox = document.getElementById('modal-box');

modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

function openModal(html) {
  modalBox.innerHTML = html;
  modalBackdrop.classList.remove('hidden');
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  modalBox.innerHTML = '';
}

function parseDateInputs(d, m, y) {
  const dd = parseInt(d, 10), mm = parseInt(m, 10), yy = parseInt(y, 10);
  if (!dd || !mm || !yy || yy < 1900 || yy > 2046 || mm < 1 || mm > 12) return null;
  if (dd < 1 || dd > daysInMonth(yy, mm)) return null;
  return { y: yy, m: mm, d: dd };
}

const _initBirthStr = `${state.birth1.y}-${pad2(state.birth1.m)}-${pad2(state.birth1.d)}`;
state.activeProfileId = Storage.getProfiles().find((p) =>
  p.birthDate === _initBirthStr &&
  (p.birthHour ?? 12) === state.natalTime.h &&
  (p.birthMinute ?? 0) === state.natalTime.min &&
  (p.birthCityId || 'tbilisi') === state.natalCityId
)?.id || null;

const isProfile1Active = (p) => {
  if (state.activeProfileId) return p.id === state.activeProfileId;
  return p.birthDate === `${state.birth1.y}-${pad2(state.birth1.m)}-${pad2(state.birth1.d)}`;
};

const isProfile2Active = (p) => {
  if (state.partner2ProfileId) return p.id === state.partner2ProfileId;
  return p.birthDate === `${state.birth2.y}-${pad2(state.birth2.m)}-${pad2(state.birth2.d)}`;
};

function persistActiveBirth() {
  const b = state.birth1;
  Storage.setActiveBirth({
    y: b.y,
    m: b.m,
    d: b.d,
    h: state.natalTime.h,
    min: state.natalTime.min,
    cityId: state.natalCityId
  });
}

function pickProfileAsActive(p) {
  if (!p) return;
  const [y, m, d] = p.birthDate.split('-').map(Number);
  state.activeProfileId = p.id;
  state.birth1 = { y, m, d };
  state.natalTime = { h: p.birthHour ?? 12, min: p.birthMinute ?? 0 };
  state.natalCityId = p.birthCityId || 'tbilisi';
  persistActiveBirth();
}

function renderNav() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.tab);
  });
}

document.getElementById('bottom-nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn) return;
  state.tab = btn.dataset.tab;
  renderNav();
  window.scrollTo(0, 0);
  render();
});

// Live 30s refresh: countdown views re-render every tick; the day-detail and my-day text views
// re-render only when the active lunar day actually flips (so typed notes and scroll are not wiped).
let lastDetailActiveLd = null;
let lastMyDayActiveLd = null;
let detailOnlyDayDate = null;

setInterval(() => {
  if (state.tab !== 'calendar') return;
  if (state.calView === 'years' || (state.calView === 'detail' && state.detailTab === 'hours')) {
    render();
    return;
  }
  const now = getNowInCity(state.city);
  const nowMin = now.hour * 60 + now.minute;

  if (state.calView === 'detail' && state.detailTab === 'desc') {
    const y = state.selYear, m = state.selMonth, d = state.selDay;
    if (!(y === now.year && m === now.month && d === now.day)) return;
    const info = computeLunarDay(y, m, d, state.city);
    const activeLd = activeLunarDayFor(info, nowMin);
    if (lastDetailActiveLd != null && activeLd !== lastDetailActiveLd) render();
  } else if (state.calView === 'myday') {
    const dt = state.myDayDate || { y: now.year, m: now.month, d: now.day };
    if (!(dt.y === now.year && dt.m === now.month && dt.d === now.day)) return;
    const info = computeLunarDay(dt.y, dt.m, dt.d, state.city);
    const activeLd = activeLunarDayFor(info, nowMin);
    if (lastMyDayActiveLd != null && activeLd !== lastMyDayActiveLd) render();
  }
}, 30000);

async function render() {
  renderNav();
  if (state.tab === 'calendar') await renderCalendar();
  else if (state.tab === 'numerology') await renderNumerology();
  else if (state.tab === 'horoscopes') await renderHoroscopes();
  else if (state.tab === 'oracles') await renderOracles();
  else if (state.tab === 'dreams') await renderDreams();
}

// ==================== 1. CALENDAR TAB ====================
async function renderCalendar() {
  const now = getNowInCity(state.city);

  if (state.calView === 'years') {
    const todayInfo = computeLunarDay(now.year, now.month, now.day, state.city);
    const { slot, remainingMin } = getCurrentPlanetarySlot(now, state.city);
    const astro = computeAstroEvents(now.year, now.month, now.day, state.city);

    const years = state.showAllYears
      ? Array.from({ length: 2046 - 1801 + 1 }, (_, i) => 2046 - i)
      : Array.from({ length: 2046 - 2020 + 1 }, (_, i) => 2020 + i);

    const daySummary = `მთვარის ${formatLunarDayOrdinal(todayInfo.startLunarDay)}` +
      (todayInfo.transitions.length ? ` → ${fmtTime(todayInfo.transitions[0].minutes)}-დან ${formatLunarDayShort(todayInfo.transitions[0].lunarDay)}` : '');

    contentEl.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">მთვარის კალენდარი</h1>
          <div class="meta-row">
            <button class="city-pill" id="btn-city">📍 ${esc(cityDisplayTitle(state.city))} ▾</button>
            <span class="muted">•</span>
            <a class="ext-link" href="https://tragos.ru" target="_blank" rel="noopener">tragos.ru</a>
          </div>
        </div>
        <div class="row">
          <button class="icon-btn" id="btn-profiles" title="პროფილები">👤</button>
          <button class="icon-btn" id="btn-backup" title="სარეზერვო ასლი">☁</button>
        </div>
      </div>

      <div class="card card-elev clickable" id="btn-today">
        <div class="row">
          ${moonPhaseSvg(todayInfo.phaseAngleDeg, 54)}
          <div class="col flex1">
            <div class="gold bold" style="font-size:13px">დღეს • ${now.day} ${MONTHS_KA[now.month - 1]}, ${todayInfo.weekdayKa}</div>
            <div class="bold" style="font-size:16px;margin:3px 0">${daySummary}</div>
            <div class="muted" style="font-size:12px">${todayInfo.phaseNameKa} (${todayInfo.illuminationPercent}%) • ${ZODIAC_SYMBOLS[todayInfo.zodiacSignIndexAtNoon]} ${ZODIAC_KA[todayInfo.zodiacSignIndexAtNoon]}</div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="row-between" style="font-size:12.5px">
          <span class="gold bold">ახლა: ${slot.planet.symbol} ${slot.planet.hourTitleKa}</span>
          <span class="muted">${fmtTime(slot.startMin)}–${fmtTime(slot.endMin)} • ${remainingMin} წთ</span>
        </div>
        ${astro.voidOfCourseIntervals.length ? `<div class="coral" style="font-size:12px;margin-top:4px">⚠ კურსის გარეშე: ${astro.voidOfCourseIntervals.map((v) => `${fmtTime(v.startMin)}–${fmtTime(v.endMin)}`).join(', ')}</div>` : ''}
        ${astro.retrogradePlanets.length ? `<div class="blue" style="font-size:12px;margin-top:3px">℞ რეტროგრადული: ${astro.retrogradePlanets.map((r) => `${r.planet.symbol} ${r.planet.nameKa}`).join(', ')}</div>` : ''}
      </div>

      <div class="giorgi-home-card" id="btn-giorgi-home">
        <div class="giorgi-home-avatar">☽</div>
        <div>
          <div class="giorgi-home-title">ეზოტერიკოსი გიორგი • AI</div>
          <div class="giorgi-home-sub">30 წლიანი გამოცდილება • ასტროლოგია, მატრიცა, ნუმეროლოგია • ინტერნეტი OFF/ON</div>
        </div>
        <div class="giorgi-home-arrow">→</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div class="card clickable" id="btn-myday" style="margin:0;padding:10px 8px;display:flex;align-items:center;justify-content:center;gap:6px;border-color:rgba(242,206,130,0.35)"><span style="font-size:17px">✨</span><span class="bold" style="font-size:12px">ჩემი დღე</span></div>
        <div class="card clickable" id="btn-medical" style="margin:0;padding:10px 8px;display:flex;align-items:center;justify-content:center;gap:6px;border-color:rgba(242,206,130,0.35)"><span style="font-size:17px">🩺</span><span class="bold" style="font-size:12px">სამედიცინო</span></div>
        <div class="card clickable" id="btn-finder" style="margin:0;padding:10px 8px;display:flex;align-items:center;justify-content:center;gap:6px;border-color:rgba(242,206,130,0.35)"><span style="font-size:17px">🔍</span><span class="bold" style="font-size:12px">საუკეთესო დღე</span></div>
        <div class="card clickable" id="btn-eclipses" style="margin:0;padding:10px 8px;display:flex;align-items:center;justify-content:center;gap:6px;border-color:rgba(242,206,130,0.35)"><span style="font-size:17px">🌑</span><span class="bold" style="font-size:12px">დაბნელებები</span></div>
      </div>

      <div class="bold" style="font-size:16px;margin:10px 0 8px">აირჩიე წელი</div>
      <div class="chips">
        <button class="chip ${!state.showAllYears ? 'active' : ''}" id="yr-recent">2020–2046</button>
        <button class="chip ${state.showAllYears ? 'active' : ''}" id="yr-all">ყველა წელი (1801–2046)</button>
      </div>
      <div class="grid-3">
        ${years.map((y) => `
          <div class="year-card ${y === now.year ? 'current' : ''}" data-year="${y}">
            <div class="${y === now.year ? 'gold bold' : ''}" style="font-size:17px">${y}</div>
            ${y === now.year ? '<div class="gold-dim" style="font-size:10px">მიმდინარე</div>' : ''}
          </div>`).join('')}
      </div>
    `;

    document.getElementById('btn-city').onclick = openCityModal;
    document.getElementById('btn-giorgi-home').onclick = () => openGiorgiChat(null);
    document.getElementById('btn-profiles').onclick = openProfilesModal;
    document.getElementById('btn-backup').onclick = openBackupModal;
    document.getElementById('btn-myday').onclick = () => { state.calView = 'myday'; window.scrollTo(0, 0); render(); };
    document.getElementById('btn-medical').onclick = () => { state.calView = 'medical'; window.scrollTo(0, 0); render(); };
    document.getElementById('btn-finder').onclick = () => { state.calView = 'finder'; window.scrollTo(0, 0); render(); };
    document.getElementById('btn-eclipses').onclick = () => { state.calView = 'eclipses'; window.scrollTo(0, 0); render(); };
    document.getElementById('btn-today').onclick = () => {
      state.selYear = now.year; state.selMonth = now.month; state.selDay = now.day;
      state.detailTab = 'desc'; state.calView = 'detail';
      window.scrollTo(0, 0); render();
    };
    document.getElementById('yr-recent').onclick = () => { state.showAllYears = false; render(); };
    document.getElementById('yr-all').onclick = () => { state.showAllYears = true; render(); };
    contentEl.querySelectorAll('[data-year]').forEach((el) => {
      el.onclick = () => { state.selYear = +el.dataset.year; state.calView = 'months'; window.scrollTo(0, 0); render(); };
    });
    return;
  }

  if (state.calView === 'myday') {
    const profiles = Storage.getProfiles();
    const b = state.birth1;
    const birthCity = CITIES.find((c) => c.id === state.natalCityId) || CITIES[0];
    const selDate = state.myDayDate || { y: now.year, m: now.month, d: now.day };
    const { y, m, d } = selDate;
    const isToday = y === now.year && m === now.month && d === now.day;
    const targetObj = { year: y, month: m, day: d };

    const [lunarDaysArr, phArr, aeData, cards, fcData, dmData, lunarDreams] = await Promise.all([
      loadJson('lunar_days_ka.json'),
      loadJson('planetary_hours_ka.json'),
      loadJson('astro_events_ka.json'),
      loadJson('lovecards_ka.json'),
      loadJson('astro_seek_forecasts_ka.json'),
      loadJson('destiny_matrix_ka.json'),
      loadJson('dreams_lunar_ka.json')
    ]);

    const dayInfo = computeLunarDay(y, m, d, state.city);
    const sched = computePlanetarySchedule(y, m, d, state.city);
    const curSlotObj = isToday ? getCurrentPlanetarySlot(now, state.city) : { slot: sched.slots[0], remainingMin: 0 };
    const activeSlot = curSlotObj.slot;
    const stripSlots = isToday
      ? (() => {
          const idx = Math.max(0, sched.slots.findIndex((s) => s.index === activeSlot.index));
          return sched.slots.slice(idx, idx + 8);
        })()
      : sched.slots.slice(0, 12);
    const selSlot = sched.slots.find((s) => s.index === state.myDaySelSlot) || activeSlot;
    const phByPlanet = Object.fromEntries(phArr.map((x) => [x.planet, x]));
    const selHourInfo = phByPlanet[selSlot.planet.id];

    const astro = computeAstroEvents(y, m, d, state.city);
    const nowMin = now.hour * 60 + now.minute;
    const isVocActiveNow = isToday && astro.voidOfCourseIntervals.some((v) => nowMin >= v.startMin && nowMin < v.endMin);

    const effectiveNow = isToday ? nowMin : null;
    const ld = activeLunarDayFor(dayInfo, effectiveNow);
    lastMyDayActiveLd = ld;
    const hc = haircutRating(dayInfo, effectiveNow), gd = gardenRating(dayInfo, effectiveNow);
    const lunarDesc = lunarDaysArr.find((x) => x.day === ld);

    const cycles = calcPersonalCycles(b, targetObj);
    const bio = calcBiorhythms(b, targetObj);
    const dw = calcDestinyWillGraph(b.y, b.m, b.d, targetObj);
    const dm = calcDestinyMatrix(b.y, b.m, b.d, targetObj);
    const agePt = dm.currentAgePoint;
    const ageArc = agePt ? dmData.arcana?.[String(agePt.arcana)] : null;

    const bySv = Object.fromEntries(cards.map((c) => [c.sv, c]));
    const sp = calcLoveYearly(b, targetObj);
    const bc = bySv[sp.birthSv];
    const dc = bySv[sp.dailySv];
    const curPeriod = sp.periods.find((pr) => pr.isCurrent);
    const pCard = curPeriod ? bySv[curPeriod.cardSv] : null;

    const ch = calcNatalChart(b.y, b.m, b.d, state.natalTime.h, state.natalTime.min, birthCity, null, state.natalHouseSys, state.natalUnknownTime);
    const tr = calcTransits(ch, y, m, d, 12, 0, state.city);
    const eclCandidates = [...calcEclipses(y, state.city, ch), ...(m >= 11 ? calcEclipses(y + 1, state.city, ch) : [])];
    const selUtc = Date.UTC(y, m - 1, d);
    const upcomingEcl = eclCandidates.find((e) => {
      const diffD = Math.round((Date.UTC(e.y, e.m - 1, e.d) - selUtc) / 86400000);
      return diffD >= 0 && diffD <= 45;
    }) || null;
    const eclDaysLeft = upcomingEcl ? Math.round((Date.UTC(upcomingEcl.y, upcomingEcl.m - 1, upcomingEcl.d) - selUtc) / 86400000) : 0;

    const ldDream = lunarDreams.lunarDays.find((x) => x.day === ld);
    const wkDream = lunarDreams.weekdays[String(dayInfo.isoDow)];

    const noteDateStr = `${y}-${pad2(m)}-${pad2(d)}`;
    const curNote = Storage.getDayNote(noteDateStr);
    const keyTrPlanets = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn']
      .map((id) => tr.transitingPlanets.find((x) => x.id === id))
      .filter(Boolean);
    const retroAdv = state.myDayRetroId ? aeData.retrograde?.[state.myDayRetroId] : null;

    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row">
          <button class="icon-btn" id="btn-back">←</button>
          <div>
            <div class="bold" style="font-size:18px">✨ ჩემი დღე — გზამკვლევი</div>
            <div class="gold" style="font-size:11.5px">${esc(state.city.nameKa)} • დაბადება: ${pad2(b.d)}.${pad2(b.m)}.${b.y}</div>
          </div>
        </div>
        <button class="giorgi-ask-chip" data-giorgi-ctx="myday" title="ჰკითხე გიორგის">✨</button>
        <button class="icon-btn" id="btn-myday-pdf" title="დღის სრული PDF">📄</button>
      </div>

      <div class="card" style="padding:8px 10px;margin-bottom:10px">
        <div class="row-between">
          <button class="chip" id="md-prev" style="padding:4px 10px">‹ წინა</button>
          <div style="text-align:center">
            <div class="bold" style="font-size:13.5px">${d} ${MONTHS_KA[m - 1]}, ${dayInfo.weekdayKa}</div>
            ${isToday ? '<div class="green bold" style="font-size:10.5px">დღეს</div>' : '<button class="ext-link" id="md-today" style="background:none;border:none;font-size:10.5px;cursor:pointer;padding:0">↺ დღეს დაბრუნება</button>'}
          </div>
          <button class="chip" id="md-next" style="padding:4px 10px">მომდევნო ›</button>
        </div>
      </div>

      ${profiles.length ? `<div class="chips">${profiles.map((p) => `<button class="chip ${isProfile1Active(p) ? 'active' : ''}" data-mdpick="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}

      <div class="card card-elev" style="border-color:rgba(242,206,130,0.45)">
        <div class="row clickable" id="btn-md-open-day">
          ${moonPhaseSvg(dayInfo.phaseAngleDeg, 48)}
          <div class="col flex1">
            <div class="gold bold" style="font-size:16px">მთვარის ${formatLunarDayOrdinal(ld)}${isToday ? ' • ახლა' : ''}</div>
            <div style="font-size:12.5px">${dayInfo.phaseNameKa} (${dayInfo.illuminationPercent}%) • ${ZODIAC_SYMBOLS[dayInfo.zodiacSignIndexAtNoon]} ${ZODIAC_KA[dayInfo.zodiacSignIndexAtNoon]}</div>
          </div>
          <span class="gold" style="font-size:11.5px">სრულად ›</span>
        </div>
        <div style="background:rgba(9,14,28,0.45);border-radius:10px;padding:7px 10px;margin-top:8px;font-size:12px">
          <div>• 00:00-დან — მთვარის ${formatLunarDayOrdinal(dayInfo.startLunarDay)}</div>
          ${dayInfo.transitions.map((t) => `<div class="gold bold">• ${fmtTime(t.minutes)}-დან — მთვარის ${formatLunarDayOrdinal(t.lunarDay)}${t.isNewMoon ? ' (ახალი მთვარე)' : ''}</div>`).join('')}
        </div>
        <div class="muted" style="font-size:11.5px;margin-top:6px">☀ ამოსვლა ${fmtTime(sched.sunrise)} • ჩასვლა ${fmtTime(sched.sunset)} • მმართველი: ${sched.dayRuler.symbol} ${sched.dayRuler.nameKa}</div>
        <div class="grid-2" style="gap:8px;margin-top:8px">
          <div style="background:rgba(255,255,255,0.05);border-radius:9px;padding:6px 8px;text-align:center;font-size:11.5px;color:${FAV_COLOR[hc]}"><b>✂ თმა: ${FAV_LABEL[hc]}</b></div>
          <div style="background:rgba(255,255,255,0.05);border-radius:9px;padding:6px 8px;text-align:center;font-size:11.5px;color:${FAV_COLOR[gd]}"><b>🌱 ბაღი: ${FAV_LABEL[gd]}</b></div>
        </div>
        ${lunarDesc ? `
          ${(lunarDesc.symbols || lunarDesc.stones) ? `<div class="divider"></div>
            ${lunarDesc.symbols ? `<div style="font-size:12px">სიმბოლოები: ${esc(lunarDesc.symbols)}</div>` : ''}
            ${lunarDesc.stones ? `<div class="muted" style="font-size:12px;margin-top:2px">ქვები: ${esc(lunarDesc.stones)}</div>` : ''}` : ''}
          ${lunarDesc.sections?.length ? `<div class="divider"></div>
            <div class="row-between clickable" id="md-lunar-toggle">
              <span class="gold bold" style="font-size:12.5px">მთვარის დღის სრული რჩევა და თავისებურებები</span>
              <span class="gold">${state.myDayLunarOpen ? '▴' : '▾'}</span>
            </div>
            ${state.myDayLunarOpen ? `<div style="margin-top:8px">${lunarDesc.sections.map((sec) => `
              <div style="background:var(--surface);border-radius:10px;padding:9px;margin-bottom:6px">
                <div class="gold bold" style="font-size:12.5px;margin-bottom:3px">${esc(sec.title)}</div>
                <div class="prose" style="font-size:12px">${esc(sec.text)}</div>
              </div>`).join('')}</div>` : ''}` : ''}
        ` : ''}
        ${astro.voidOfCourseIntervals.length ? `
          <div class="clickable" id="md-voc-toggle" style="background:rgba(230,131,131,0.14);border-radius:10px;padding:8px 10px;margin-top:8px">
            <div class="row-between">
              <span class="coral bold" style="font-size:12px">⚠ კურსის გარეშე: ${astro.voidOfCourseIntervals.map((v) => `${fmtTime(v.startMin)}–${fmtTime(v.endMin)}`).join(', ')}</span>
              <span class="coral bold" style="font-size:11px">${isVocActiveNow ? '⚡ ახლა' : (state.myDayVocOpen ? '▴' : '▾')}</span>
            </div>
            ${state.myDayVocOpen ? `
              <div style="font-size:11.5px;margin-top:6px">${esc(aeData.voidOfCourse.description)}</div>
              ${aeData.voidOfCourse.notRecommended.map((it) => `<div class="coral" style="font-size:11.5px">⛔ ${esc(it)}</div>`).join('')}
            ` : ''}
          </div>` : ''}
        ${astro.retrogradePlanets.length ? `
          <div class="chips" style="margin-top:8px;margin-bottom:0">
            ${astro.retrogradePlanets.map((r) => `<button class="chip ${state.myDayRetroId === r.planet.id ? 'active' : ''}" data-mdretro="${r.planet.id}" style="font-size:11px;padding:4px 8px">℞ ${r.planet.symbol} ${r.planet.nameKa}</button>`).join('')}
          </div>
          ${retroAdv ? `
            <div style="background:var(--surface);border-radius:10px;padding:9px;margin-top:6px;font-size:12px">
              <div class="blue bold" style="font-size:12.5px">${esc(retroAdv.title)}</div>
              <div style="margin:3px 0 5px">${esc(retroAdv.description)}</div>
              ${retroAdv.recommended?.length ? `<div class="green bold" style="font-size:11.5px">✅ რეკომენდებულია:</div>${retroAdv.recommended.map((x) => `<div style="font-size:11.5px">• ${esc(x)}</div>`).join('')}` : ''}
              ${retroAdv.notRecommended?.length ? `<div class="coral bold" style="font-size:11.5px;margin-top:4px">⛔ მოერიდეთ:</div>${retroAdv.notRecommended.map((x) => `<div style="font-size:11.5px">• ${esc(x)}</div>`).join('')}` : ''}
            </div>` : ''}
        ` : ''}
        <div class="gold-dim" style="font-size:10.5px;margin-top:8px">წყარო: tragos.ru/lunar-calendar • NOAA / Jean Meeus • JPL J2000</div>
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:15px;margin-bottom:8px">⏱ საათობრივი გზამკვლევი (პლანეტარული საათები)</div>
        <div class="chips" style="margin-bottom:8px">
          ${stripSlots.map((sl) => {
            const isNow = isToday && sl.index === activeSlot.index;
            const isSel = sl.index === selSlot.index;
            return `<button class="chip ${isSel ? 'active' : ''}" data-mdslot="${sl.index}" style="text-align:center;padding:6px 9px">
              <div><b>${sl.planet.symbol} ${sl.planet.nameKa}</b></div>
              <div style="font-size:10px;opacity:0.85">${fmtTime(sl.startMin)}–${fmtTime(sl.endMin)}${isNow ? ` • ${curSlotObj.remainingMin} წთ` : ''}</div>
            </button>`;
          }).join('')}
        </div>
        ${selHourInfo ? `
          <div class="bold" style="font-size:13.5px">${selSlot.planet.symbol} ${esc(selHourInfo.nameKa)} (${fmtTime(selSlot.startMin)}–${fmtTime(selSlot.endMin)})</div>
          <div style="font-size:12.5px;margin:4px 0 6px">${esc(selHourInfo.summary)}</div>
          ${selHourInfo.recommended?.length ? `<div class="green bold" style="font-size:12px">✅ რეკომენდებულია:</div>${selHourInfo.recommended.map((x) => `<div style="font-size:12px">• ${esc(x)}</div>`).join('')}` : ''}
          ${selHourInfo.notRecommended?.length ? `<div class="coral bold" style="font-size:12px;margin-top:5px">⛔ არ არის რეკომენდებული:</div>${selHourInfo.notRecommended.map((x) => `<div style="font-size:12px">• ${esc(x)}</div>`).join('')}` : ''}
          ${selHourInfo.description ? `<div class="clickable gold" id="md-hour-desc" style="font-size:12px;margin-top:6px">${state.myDayHourDescOpen ? '▴ სრული განმარტების დამალვა' : '▾ სრული განმარტება'}</div>
            ${state.myDayHourDescOpen ? `<div class="muted prose" style="font-size:12px;margin-top:4px">${esc(selHourInfo.description)}</div>` : ''}` : ''}
        ` : ''}
        <div class="gold-dim" style="font-size:10.5px;margin-top:8px">წყარო: tragos.ru (პლანეტარული საათები) • ქალდეური თანმიმდევრობა</div>
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:15px;margin-bottom:8px">🪐 პირადი ასტრო-ტრანზიტები და დაბნელება</div>
        ${upcomingEcl ? `
          <div style="background:rgba(242,206,130,0.14);border-radius:10px;padding:9px 10px;margin-bottom:8px;font-size:12px">
            <div class="row-between">
              <span class="gold bold">${upcomingEcl.isSolar ? '☀ მზის დაბნელება' : '🌑 მთვარის დაბნელება'} (${esc(upcomingEcl.subtypeKa)})</span>
              <span class="coral bold">${eclDaysLeft === 0 ? 'დღეს!' : `${eclDaysLeft} დღეში`}</span>
            </div>
            <div style="margin-top:2px">${upcomingEcl.d} ${MONTHS_KA[upcomingEcl.m - 1]} • ${pad2(upcomingEcl.hour)}:${pad2(upcomingEcl.minute)} • ${ZODIAC_SYMBOLS[upcomingEcl.signIndex]} ${ZODIAC_KA[upcomingEcl.signIndex]} ${upcomingEcl.formattedDeg}</div>
            ${upcomingEcl.natalHouse ? `<div class="green bold" style="margin-top:2px">თქვენი ნატალური ${upcomingEcl.natalHouse}-ე სახლი</div>` : ''}
            ${upcomingEcl.natalContactsKa?.length ? `<div style="margin-top:2px">კონტაქტები: ${esc(upcomingEcl.natalContactsKa.join(', '))}</div>` : ''}
          </div>` : ''}
        ${!ch.unknownTime ? keyTrPlanets.map((tp) => {
          const exp = state.myDayTrPlanet === tp.id;
          const meaning = fcData.transitHouses?.[tp.id]?.[String(tp.natalHouse)];
          return `<div class="clickable" data-mdtr="${tp.id}" style="background:${exp ? 'rgba(9,14,28,0.65)' : 'var(--surface-elev)'};border-radius:10px;padding:8px 10px;margin-bottom:5px">
            <div class="row-between" style="font-size:12.5px">
              <span class="bold">${tp.symbol} ${tp.nameKa}${tp.isRetrograde ? ' (R)' : ''} • ${ZODIAC_SYMBOLS[tp.signIndex]} ${ZODIAC_KA[tp.signIndex]} ${tp.formattedDeg}</span>
              <span class="gold bold" style="font-size:11.5px">${tp.natalHouse}-ე სახლი${meaning ? (exp ? ' ▴' : ' ▾') : ''}</span>
            </div>
            ${exp && meaning ? `<div class="prose" style="font-size:12px;margin-top:5px">${esc(meaning)}</div>` : ''}
          </div>`;
        }).join('') : '<div class="muted" style="font-size:12px;margin-bottom:6px">დაბადების დრო უცნობია — ტრანზიტული სახლები დაფარულია.</div>'}
        ${tr.aspects.length ? `
          <div class="divider"></div>
          <div class="bold" style="font-size:13px;margin-bottom:5px">აქტიური ტრანზიტული ასპექტები</div>
          ${tr.aspects.slice(0, 8).map((a) => {
            const col = a.type.nature === 'harmonious' ? 'var(--green)' : a.type.nature === 'tense' ? 'var(--coral)' : 'var(--gold)';
            return `<div class="row-between" style="background:var(--surface-elev);border-radius:8px;padding:6px 9px;margin-bottom:4px;font-size:12px">
              <span>${a.planet1Symbol} ${a.planet1NameKa} ${a.type.symbol} ${a.planet2Symbol} ${a.planet2NameKa}</span>
              <span class="bold" style="color:${col};font-size:11.5px">${a.type.labelKa} ${a.formattedOrb}${a.isApplying ? ' ↗' : ''}</span>
            </div>`;
          }).join('')}` : ''}
        <div class="gold-dim" style="font-size:10.5px;margin-top:6px">წყარო: astro-seek.com • JPL J2000</div>
      </div>

      ${(dc || curPeriod) ? `
        <div class="card">
          <div class="gold bold" style="font-size:15px;margin-bottom:6px">🃏 დღის ბარათი და 52-დღიანი პერიოდი</div>
          ${bc ? `<div class="muted" style="font-size:12px;margin-bottom:6px">დაბადების ბარათი: <b>${esc(bc.code)} — ${esc(bc.title)}</b></div>` : ''}
          ${curPeriod ? `
            <div class="clickable" id="md-period-toggle" style="background:var(--surface-elev);border-radius:10px;padding:9px 10px;margin-bottom:8px">
              <div class="row-between" style="font-size:12.5px">
                <span class="gold bold">${curPeriod.symbol} ${esc(curPeriod.nameKa)} პერიოდი</span>
                <span class="muted" style="font-size:11.5px">${curPeriod.startStr}–${curPeriod.endStr}</span>
              </div>
              <div style="font-size:12px;margin-top:2px">${esc(curPeriod.themeKa)}</div>
              ${pCard ? `<div class="green bold" style="font-size:12px;margin-top:3px">ბარათი: ${esc(pCard.code)} — ${esc(pCard.title)} ${state.myDayPeriodOpen ? '▴' : '▾'}</div>
                ${state.myDayPeriodOpen ? `<div class="prose" style="font-size:12px;margin-top:5px">${esc(pCard.text)}</div>` : ''}` : ''}
            </div>` : ''}
          ${dc ? `<div class="gold bold" style="font-size:14.5px;margin-bottom:4px">დღის ბარათი: ${esc(dc.code)} — ${esc(dc.title)}</div><div class="prose" style="font-size:12.8px">${esc(dc.text)}</div>` : ''}
          <div class="gold-dim" style="font-size:10.5px;margin-top:8px">წყარო: tragos.ru/lovecards • Robert Camp</div>
        </div>` : ''}

      <div class="card">
        <div class="gold bold" style="font-size:15px;margin-bottom:8px">🔢 პირადი ციკლები, ბიორიტმები და ასაკის არკანი</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:8px">
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">წელი</div><div class="gold bold" style="font-size:18px">${cycles.personalYear}</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">თვე</div><div class="gold bold" style="font-size:18px">${cycles.personalMonth}</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">დღე</div><div class="gold bold" style="font-size:18px">${cycles.personalDay}</div></div>
        </div>
        <div style="font-size:12.5px"><b>წლის თემა:</b> ${esc(cycles.yearThemeKa)}</div>
        <div style="font-size:12.5px;margin-top:2px"><b>დღის თემა:</b> ${esc(cycles.dayThemeKa)}</div>
        <div class="divider"></div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">ფიზიკური</div><div class="green bold" style="font-size:16px">${bio.today.physical}%</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">ემოციური</div><div class="coral bold" style="font-size:16px">${bio.today.emotional}%</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">გონებრივი</div><div class="blue bold" style="font-size:16px">${bio.today.intellectual}%</div></div>
        </div>
        ${renderBiorhythmSvg(bio)}
        <div class="muted" style="font-size:12px;margin-top:5px">${esc(bio.summaryKa)}</div>
        <div class="divider"></div>
        <div class="gold bold" style="font-size:12.5px">ბედისწერა და ნება:</div>
        <div style="font-size:12px;margin:2px 0 8px">${esc(dw.currentSummaryKa)}</div>
        ${(agePt && ageArc) ? `
          <div class="clickable" id="md-arc-toggle" style="background:var(--surface-elev);border-radius:10px;padding:9px 10px">
            <div class="row-between">
              <span class="gold bold" style="font-size:12.5px">ასაკის ენერგია (${esc(agePt.ageLabel)}): №${ageArc.number || agePt.arcana} — ${esc(ageArc.title)}</span>
              <span class="gold">${state.myDayArcOpen ? '▴' : '▾'}</span>
            </div>
            ${ageArc.keywords ? `<div class="muted" style="font-size:11.5px;margin-top:2px">${esc(ageArc.keywords)}</div>` : ''}
            ${state.myDayArcOpen ? `
              ${ageArc.plus ? `<div class="green bold" style="font-size:11.5px;margin-top:6px">➕ პლუსში:</div><div style="font-size:12px">${esc(ageArc.plus)}</div>` : ''}
              ${ageArc.minus ? `<div class="coral bold" style="font-size:11.5px;margin-top:6px">➖ მინუსში:</div><div style="font-size:12px">${esc(ageArc.minus)}</div>` : ''}
              ${ageArc.advice ? `<div class="gold bold" style="font-size:11.5px;margin-top:6px">💡 რჩევა:</div><div style="font-size:12px">${esc(ageArc.advice)}</div>` : ''}
            ` : ''}
          </div>` : ''}
        <div class="gold-dim" style="font-size:10.5px;margin-top:8px">წყარო: numero69.ru (ნ. სიდოროვა) • beloesolnce.ru • matritsa-sudby.ru • gadalkindom.ru</div>
      </div>

      ${(ldDream || wkDream) ? `
        <div class="card">
          <div class="gold bold" style="font-size:15px;margin-bottom:6px">🌙 ამ ღამის სიზმრების გზამკვლევი</div>
          ${ldDream ? `<div class="blue bold" style="font-size:13px">მთვარის ${formatLunarDayOrdinal(ld)} — ${esc(ldDream.verdict)}</div><div class="prose" style="font-size:12.5px;margin-top:3px">${esc(ldDream.text)}</div>` : ''}
          ${wkDream ? `<div class="divider"></div><div class="bold" style="font-size:12.5px">✦ ${esc(wkDream.nameKa)} (${esc(wkDream.planetKa)})</div><div class="muted" style="font-size:12px;margin-top:2px">${esc(wkDream.text)}</div>` : ''}
          <div class="gold-dim" style="font-size:10.5px;margin-top:8px">წყარო: კლასიკური სიზმრების ოფლაინ-კრებული</div>
        </div>` : ''}

      <div class="card">
        <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">📝 დღის პირადი დღიური (შენიშვნა)</div>
        <textarea class="field" id="md-note" rows="3" style="width:100%;margin-bottom:8px" placeholder="ჩაწერე მოვლენები, განწყობა ან დაკვირვება...">${esc(curNote)}</textarea>
        <div class="row-between"><span id="md-note-st" class="green" style="font-size:12px"></span><button class="btn-primary" id="md-note-save" style="width:auto;padding:7px 14px">შენახვა</button></div>
      </div>
    `;

    const shiftMd = (delta) => {
      const dt = new Date(Date.UTC(y, m - 1, d + delta));
      const ny = dt.getUTCFullYear();
      if (ny < 1801 || ny > 2046) return;
      state.myDayDate = { y: ny, m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
      state.myDaySelSlot = null;
      state.myDayHourDescOpen = false;
      render();
    };
    document.getElementById('btn-back').onclick = () => { state.calView = 'years'; render(); };
    document.getElementById('md-prev').onclick = () => shiftMd(-1);
    document.getElementById('md-next').onclick = () => shiftMd(1);
    const mdTodayBtn = document.getElementById('md-today');
    if (mdTodayBtn) mdTodayBtn.onclick = () => { state.myDayDate = null; state.myDaySelSlot = null; render(); };
    document.getElementById('btn-md-open-day').onclick = () => { state.selYear = y; state.selMonth = m; state.selDay = d; state.detailTab = 'desc'; state.calView = 'detail'; render(); };
    contentEl.querySelectorAll('[data-mdpick]').forEach((el) => { el.onclick = () => { pickProfileAsActive(profiles.find((p) => p.id === el.dataset.mdpick)); render(); }; });
    const lTog = document.getElementById('md-lunar-toggle');
    if (lTog) lTog.onclick = () => { state.myDayLunarOpen = !state.myDayLunarOpen; render(); };
    const vTog = document.getElementById('md-voc-toggle');
    if (vTog) vTog.onclick = () => { state.myDayVocOpen = !state.myDayVocOpen; render(); };
    contentEl.querySelectorAll('[data-mdretro]').forEach((el) => {
      el.onclick = () => { state.myDayRetroId = state.myDayRetroId === el.dataset.mdretro ? null : el.dataset.mdretro; render(); };
    });
    contentEl.querySelectorAll('[data-mdslot]').forEach((el) => {
      el.onclick = () => { state.myDaySelSlot = +el.dataset.mdslot; state.myDayHourDescOpen = false; render(); };
    });
    const hDesc = document.getElementById('md-hour-desc');
    if (hDesc) hDesc.onclick = () => { state.myDayHourDescOpen = !state.myDayHourDescOpen; render(); };
    contentEl.querySelectorAll('[data-mdtr]').forEach((el) => {
      el.onclick = () => { state.myDayTrPlanet = state.myDayTrPlanet === el.dataset.mdtr ? null : el.dataset.mdtr; render(); };
    });
    const pTog = document.getElementById('md-period-toggle');
    if (pTog) pTog.onclick = () => { state.myDayPeriodOpen = !state.myDayPeriodOpen; render(); };
    const aTog = document.getElementById('md-arc-toggle');
    if (aTog) aTog.onclick = () => { state.myDayArcOpen = !state.myDayArcOpen; render(); };
    document.getElementById('md-note-save').onclick = () => {
      Storage.setDayNote(noteDateStr, document.getElementById('md-note').value);
      document.getElementById('md-note-st').textContent = '✓ შენახულია';
    };
    document.getElementById('btn-myday-pdf').onclick = () => {
      const lunarAdvice = lunarDesc?.sections?.find((s) => s.title.includes('რჩევა'));
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `my_day_guide_${y}_${m}_${d}.pdf`,
        title: `დღის გზამკვლევი — ${d} ${MONTHS_KA[m - 1]}, ${y}`,
        subtitle: `დაბადება: ${pad2(b.d)}.${pad2(b.m)}.${b.y} • ${state.city.nameKa}`,
        sections: [
          {
            heading: '1. მთვარე, მზე და რეკომენდაციები',
            body: [
              `00:00-დან: მთვარის ${formatLunarDayOrdinal(dayInfo.startLunarDay)}`,
              ...dayInfo.transitions.map((t) => `${fmtTime(t.minutes)}-დან: მთვარის ${formatLunarDayOrdinal(t.lunarDay)}${t.isNewMoon ? ' (ახალი მთვარე)' : ''}`),
              `ფაზა: ${dayInfo.phaseNameKa} (${dayInfo.illuminationPercent}%) • ${ZODIAC_KA[dayInfo.zodiacSignIndexAtNoon]}`,
              `მზე: ამოსვლა ${fmtTime(sched.sunrise)} • ჩასვლა ${fmtTime(sched.sunset)} • მმართველი: ${sched.dayRuler.nameKa}`,
              `✂ თმა: ${FAV_LABEL[hc]} • 🌱 ბაღი: ${FAV_LABEL[gd]}`,
              ...(lunarDesc?.symbols ? [`სიმბოლოები: ${lunarDesc.symbols}`] : []),
              ...(lunarDesc?.stones ? [`ქვები: ${lunarDesc.stones}`] : []),
              ...(lunarAdvice ? [`\n${lunarAdvice.title}:\n${lunarAdvice.text}`] : [])
            ].join('\n')
          },
          ...(astro.voidOfCourseIntervals.length || astro.retrogradePlanets.length ? [{
            heading: 'კურსის გარეშე და რეტროგრადული პლანეტები',
            body: [
              ...(astro.voidOfCourseIntervals.length ? [`⚠ კურსის გარეშე: ${astro.voidOfCourseIntervals.map((v) => `${fmtTime(v.startMin)}–${fmtTime(v.endMin)}`).join(', ')}`] : []),
              ...(astro.retrogradePlanets.length ? [`℞ რეტროგრადული: ${astro.retrogradePlanets.map((r) => `${r.planet.symbol} ${r.planet.nameKa}`).join(', ')}`] : [])
            ].join('\n')
          }] : []),
          ...(selHourInfo ? [{
            heading: `2. პლანეტარული საათი: ${selHourInfo.nameKa} (${fmtTime(selSlot.startMin)}–${fmtTime(selSlot.endMin)})`,
            body: [
              selHourInfo.summary,
              ...(selHourInfo.recommended?.length ? ['\n✅ რეკომენდებულია:\n' + selHourInfo.recommended.map((x) => `• ${x}`).join('\n')] : []),
              ...(selHourInfo.notRecommended?.length ? ['\n⛔ არ არის რეკომენდებული:\n' + selHourInfo.notRecommended.map((x) => `• ${x}`).join('\n')] : [])
            ].join('\n')
          }] : []),
          {
            heading: '3. პირადი ტრანზიტები (astro-seek.com)',
            body: [
              ...(upcomingEcl ? [`🌑 მოახლოებული ${upcomingEcl.isSolar ? 'მზის' : 'მთვარის'} დაბნელება (${eclDaysLeft} დღეში): ${upcomingEcl.d} ${MONTHS_KA[upcomingEcl.m - 1]} ${pad2(upcomingEcl.hour)}:${pad2(upcomingEcl.minute)}, ${ZODIAC_KA[upcomingEcl.signIndex]} ${upcomingEcl.formattedDeg}${upcomingEcl.natalHouse ? `, ${upcomingEcl.natalHouse}-ე სახლი` : ''}`] : []),
              ...(!ch.unknownTime ? (() => {
                const st = tr.transitingPlanets.find((x) => x.id === 'sun');
                const mt = tr.transitingPlanets.find((x) => x.id === 'moon');
                return [
                  ...(st ? [`• ტრ. მზე ${st.natalHouse}-ე სახლში\n${fcData.transitHouses?.sun?.[String(st.natalHouse)] || ''}`] : []),
                  ...(mt ? [`• ტრ. მთვარე ${mt.natalHouse}-ე სახლში`] : [])
                ];
              })() : []),
              ...(tr.aspects.length ? ['\nაქტიური ასპექტები:', ...tr.aspects.slice(0, 8).map((a) => `• ${a.planet1NameKa} ${a.type.labelKa} ${a.planet2NameKa} (${a.formattedOrb})`)] : [])
            ].join('\n') || '—'
          },
          {
            heading: '4. ბედის ბარათი და 52-დღიანი პერიოდი',
            body: [
              ...(bc ? [`დაბადების ბარათი: ${bc.code} — ${bc.title}`] : []),
              ...(curPeriod ? [`პერიოდი: ${curPeriod.symbol} ${curPeriod.nameKa} (${curPeriod.startStr}–${curPeriod.endStr}) — ${curPeriod.themeKa}${pCard ? ` • ${pCard.code} ${pCard.title}` : ''}`] : []),
              ...(dc ? [`\nდღის ბარათი: ${dc.code} — ${dc.title}\n${dc.text}`] : [])
            ].join('\n') || '—'
          },
          {
            heading: '5. ციკლები, ბიორიტმები და ასაკის არკანი',
            body: [
              `პირადი წელი ${cycles.personalYear} (${cycles.yearThemeKa}) • თვე ${cycles.personalMonth} • დღე ${cycles.personalDay} (${cycles.dayThemeKa})`,
              `ბიორიტმები: ფიზ. ${bio.today.physical}% | ემოც. ${bio.today.emotional}% | გონებ. ${bio.today.intellectual}%`,
              bio.summaryKa,
              `ბედისწერა და ნება: ${dw.currentSummaryKa}`,
              ...(agePt && ageArc ? [`ასაკის არკანი (${agePt.ageLabel}): №${ageArc.number || agePt.arcana} — ${ageArc.title}\nრჩევა: ${ageArc.advice || ''}`] : [])
            ].join('\n')
          },
          ...(ldDream || wkDream ? [{
            heading: '6. ამ ღამის სიზმრების გზამკვლევი',
            body: [
              ...(ldDream ? [`მთვარის ${formatLunarDayOrdinal(ld)} — ${ldDream.verdict}\n${ldDream.text}`] : []),
              ...(wkDream ? [`\n${wkDream.nameKa} (${wkDream.planetKa}):\n${wkDream.text}`] : [])
            ].join('\n')
          }] : []),
          ...(Storage.getDayNote(noteDateStr) ? [{ heading: '7. პირადი შენიშვნა', body: Storage.getDayNote(noteDateStr) }] : [])
        ],
        footer: 'tragos.ru • astro-seek.com • beloesolnce.ru / matritsa-sudby.ru / gadalkindom.ru • numero69.ru'
      }));
    };
    return;
  }

  if (state.calView === 'medical') {
    const md = state.medDate || { y: now.year, m: now.month, d: now.day };
    const mt = state.medTime || { h: now.hour, min: now.minute };
    const filteredProcs = state.medCat === 'all'
      ? MEDICAL_PROCEDURES
      : MEDICAL_PROCEDURES.filter((p) => p.category === state.medCat);
    const selSet = new Set(state.medSelectedIds);
    const customClean = (state.medCustom || '').trim();
    const customPreview = customClean ? parseCustomProcedure(customClean) : null;
    const renderCustomHint = (cp) => {
      if (!cp) return '';
      if (cp.recognized) {
        const sTxt = cp.organSigns.length ? cp.organSigns.map((i) => ZODIAC_KA[i]).join(', ') : 'ზოგადი ტიპი';
        return `<div class="green" style="font-size:11.5px;margin-top:4px">✓ ამოცნობილია ზონა/ტიპი: ${esc(sTxt)}</div>`;
      }
      return '<div class="gold" style="font-size:11.5px;margin-top:4px">ℹ ზუსტი ორგანო ვერ განისაზღვრა — შეფასება მოხდება მხოლოდ ზოგადი წესებით.</div>';
    };

    const report = state.medMode === 'check'
      ? evaluateMedicalDateTime(md.y, md.m, md.d, mt.h, mt.min, state.city, state.medSelectedIds, state.medCustom)
      : null;
    const bestDays = findBestMedicalDays(now.year, now.month, now.day, state.medRange, state.city, state.medSelectedIds, state.medCustom);

    const bestCardHtml = (bd, idx) => {
      const vm = VERDICT_META[bd.verdict];
      const ws = bd.windows.map((w) => `${w.rangeLabel} (${w.planetsLabel})`).join(', ');
      return `<div class="card card-elev clickable" data-medbd="${idx}" style="border-color:${vm.color}">
        <div class="row-between">
          <span class="gold bold" style="font-size:13.5px">${esc(bd.dateLabel)} (${esc(bd.weekdayKa)})</span>
          <span class="bold" style="color:${vm.color};font-size:11.5px">${vm.labelKa} • ${bd.bestScore}</span>
        </div>
        <div class="muted" style="font-size:11.5px;margin-top:2px">${ZODIAC_SYMBOLS[bd.moonSignIndex]} ${esc(bd.summaryKa)} (${bd.illuminationPercent}%)</div>
        <div style="font-size:12px;margin-top:3px">საათები: ${esc(ws)}</div>
      </div>`;
    };

    let modeResultsHtml = '';
    if (state.medMode === 'check' && report) {
      const vm = VERDICT_META[report.overallVerdict];
      modeResultsHtml = `
        <div class="card card-elev" style="border-color:${vm.color}">
          <div class="row-between">
            <span class="bold" style="color:${vm.color};font-size:18px">${vm.labelKa}</span>
            <span class="bold" style="color:${vm.color};font-size:18px">${report.overallScore}/100</span>
          </div>
          <div style="font-size:12.5px;margin-top:4px">${report.d} ${MONTHS_KA[report.m - 1]}, ${report.y} • ${pad2(report.hour)}:${pad2(report.minute)}</div>
          <div class="muted" style="font-size:12px;margin-top:2px">${ZODIAC_SYMBOLS[report.moonSignIndex]} მთვარე ${ZODIAC_KA[report.moonSignIndex]}-ში • ${report.phaseNameKa} (${report.illuminationPercent}%)</div>
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">ამ დროის სამედიცინო-ასტროლოგიური სურათი</div>
          <div style="font-size:12.5px;line-height:1.45">• მოწყვლადი ორგანოები: ${esc(report.moonOrgansKa)} <span class="muted">[Astro-Seek]</span></div>
          ${report.zodiacTransitionKa ? `<div class="gold" style="font-size:12px;margin-top:3px">• ${esc(report.zodiacTransitionKa)}</div>` : ''}
          <div style="font-size:12.5px;margin-top:4px">• პლანეტარული საათი: ${esc(report.planetaryHourTitleKa)}</div>
          <div class="muted" style="font-size:11.5px;margin-left:10px">${esc(report.planetaryHourNoteKa)} [tragos.ru]</div>
          ${report.vocRangesKa ? `<div class="${report.isVocNow ? 'coral' : 'gold'}" style="font-size:12px;margin-top:4px">• ⚠ კურსის გარეშე: ${esc(report.vocRangesKa)}${report.isVocNow ? ' (ამ საათზე აქტიურია!)' : ''}</div>` : ''}
          ${report.activeRetros.length ? `<div class="blue" style="font-size:12px;margin-top:4px">• ℞ რეტროგრადული: ${report.activeRetros.map((r) => `${r.symbol} ${r.nameKa}`).join(', ')}</div>` : ''}
          ${report.eclipseWarningKa ? `<div class="coral bold" style="font-size:12px;margin-top:4px">• 🌑 დაბნელების ფანჯარა: ${esc(report.eclipseWarningKa)}</div>` : ''}
          ${report.moonAspectsKa.length ? `<div style="font-size:12px;margin-top:4px">• მთვარის ასპექტები: ${esc(report.moonAspectsKa.join(' • '))}</div>` : ''}
        </div>
        ${report.procedureResults.map((pr) => {
          const pm = VERDICT_META[pr.verdict];
          return `<div class="card" style="border-color:${pm.color}">
            <div class="row-between" style="margin-bottom:5px">
              <span class="bold" style="font-size:13.5px">${esc(pr.nameKa)}</span>
              <span class="bold" style="color:${pm.color};font-size:11.5px">${pm.labelKa} (${pr.score})</span>
            </div>
            ${pr.reasons.map((rs) => {
              const icon = rs.positive === true ? '✓' : rs.positive === false ? '✕' : 'ℹ';
              const clr = rs.positive === true ? 'var(--green)' : rs.positive === false ? 'var(--coral)' : 'var(--gold)';
              return `<div style="color:${clr};font-size:12px;line-height:1.4;margin-bottom:3px">${icon} ${esc(rs.textKa)} [${esc(rs.sourceTag)}]</div>`;
            }).join('')}
          </div>`;
        }).join('')}
        ${report.dayBestWindows.length ? `
          <div class="card" style="border-color:rgba(93,211,158,0.45)">
            <div class="green bold" style="font-size:14px;margin-bottom:5px">ამ დღის საუკეთესო საათები (08:00–20:00)</div>
            ${report.dayBestWindows.map((w) => `<div style="font-size:12.5px">• ${esc(w.rangeLabel)} (${esc(w.planetsLabel)}) — ${w.score}/100</div>`).join('')}
          </div>` : ''}
        ${bestDays.length ? `<div class="gold bold" style="font-size:14.5px;margin:8px 0 6px">უახლოესი სასურველი დღეები და საათები</div>${bestDays.slice(0, 6).map((bd, i) => bestCardHtml(bd, i)).join('')}` : ''}
      `;
    } else {
      modeResultsHtml = bestDays.length
        ? bestDays.map((bd, i) => bestCardHtml(bd, i)).join('')
        : `<div class="card"><span class="muted">მომდევნო ${state.medRange} დღეში შესაფერისი დრო ვერ მოიძებნა — სცადეთ 60 დღე.</span></div>`;
    }

    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row">
          <button class="icon-btn" id="btn-back">←</button>
          <div>
            <div class="bold" style="font-size:18px">🩺 სამედიცინო ასტროლოგია</div>
            <div class="gold" style="font-size:11.5px">${esc(state.city.nameKa)} • Astro-Seek + ელექციური წესები</div>
          </div>
        </div>
        <button class="giorgi-ask-chip" data-giorgi-ctx="medical" title="ჰკითხე გიორგის">✨</button>
        <button class="icon-btn" id="btn-med-pdf" title="PDF ექსპორტი">📄</button>
      </div>
      <div class="tabs">
        <button class="tab-btn ${state.medMode === 'check' ? 'active' : ''}" data-mm="check" style="font-size:12px">თარიღი და საათი</button>
        <button class="tab-btn ${state.medMode === 'find' ? 'active' : ''}" data-mm="find" style="font-size:12px">საუკეთესო დროის ძიება</button>
      </div>
      ${state.medMode === 'check' ? `
        <div class="card">
          <div class="row-between" style="margin-bottom:8px">
            <span class="gold bold" style="font-size:13.5px">თარიღი და საათი (${esc(state.city.nameKa)})</span>
            <button class="ext-link" id="med-now" style="background:none;border:none;font-size:12px;cursor:pointer;padding:0">↺ ახლა</button>
          </div>
          <div class="input-row" style="margin-bottom:8px">
            <input class="field" id="med-d" type="number" min="1" max="31" value="${md.d}" placeholder="დღე" />
            <input class="field" id="med-m" type="number" min="1" max="12" value="${md.m}" placeholder="თვე" />
            <input class="field" id="med-y" type="number" min="1900" max="2046" value="${md.y}" placeholder="წელი" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <input class="field" id="med-hr" type="number" min="0" max="23" value="${pad2(mt.h)}" placeholder="სთ" />
            <input class="field" id="med-mn" type="number" min="0" max="59" value="${pad2(mt.min)}" placeholder="წთ" />
          </div>
        </div>` : `
        <div class="card">
          <div class="gold bold" style="font-size:13.5px;margin-bottom:6px">ძიების პერიოდი (დროის მითითების გარეშე)</div>
          <div class="chips" style="margin-bottom:4px">
            <button class="chip ${state.medRange === 30 ? 'active' : ''}" data-mr="30">მომდევნო 30 დღე</button>
            <button class="chip ${state.medRange === 60 ? 'active' : ''}" data-mr="60">მომდევნო 60 დღე</button>
          </div>
          <div class="muted" style="font-size:12px">მონიშნეთ ერთი ან რამდენიმე პროცედურა ქვემოთ (ან ჩაწერეთ ხელით).</div>
        </div>`}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="gold bold" style="font-size:14px">სამედიცინო პროცედურები${state.medSelectedIds.length ? ` (${state.medSelectedIds.length})` : ''}</span>
          ${(state.medSelectedIds.length || customClean) ? '<button class="coral" id="med-clear" style="background:none;border:none;font-size:12px;cursor:pointer;padding:0">გასუფთავება</button>' : ''}
        </div>
        <div class="chips" style="margin-bottom:8px">
          ${MEDICAL_CATEGORIES.map((c) => `<button class="chip ${state.medCat === c.id ? 'active' : ''}" data-mc="${c.id}" style="font-size:11px;padding:4px 8px">${esc(c.labelKa)}</button>`).join('')}
        </div>
        <div class="grid-2" style="gap:6px;margin-bottom:8px">
          ${filteredProcs.map((pr) => {
            const on = selSet.has(pr.id);
            return `<div class="clickable" data-mp="${pr.id}" style="border-radius:10px;padding:7px 9px;font-size:11.5px;line-height:1.3;background:${on ? 'rgba(242,206,130,0.2)' : 'var(--surface-elev)'};color:${on ? 'var(--gold)' : 'var(--silver)'};font-weight:${on ? '700' : '400'};border:1px solid ${on ? 'rgba(242,206,130,0.65)' : 'var(--border)'}">${on ? '✓ ' : ''}${esc(pr.nameKa)}</div>`;
          }).join('')}
        </div>
        <div class="row" style="gap:6px">
          <input class="field flex1" id="med-custom" value="${esc(state.medCustom)}" placeholder="სხვა პროცედურა (მაგ: რინოპლასტიკა, კატარაქტა...)" />
          <button class="btn-primary" id="med-apply" style="width:auto;padding:8px 12px;font-size:12px">შეფასება</button>
        </div>
        <div id="med-custom-hint">${renderCustomHint(customPreview)}</div>
      </div>
      ${modeResultsHtml}
      <div class="card">
        <div class="muted" style="font-size:11.5px;line-height:1.45">⚠ სამედიცინო ასტროლოგია ტრადიციული ეზოთერული სისტემაა და არ ცვლის ექიმის კონსულტაციას. გადაუდებელ და კლინიკურ შემთხვევებში ყოველთვის იხელმძღვანელეთ ექიმის მითითებით.</div>
        <div class="gold-dim" style="font-size:10.5px;margin-top:5px">წყაროები: mooncalendar.astro-seek.com • astro.com / skyscript.co.uk • tragos.ru</div>
      </div>
    `;

    document.getElementById('btn-back').onclick = () => { state.calView = 'years'; render(); };
    contentEl.querySelectorAll('[data-mm]').forEach((b) => { b.onclick = () => { state.medMode = b.dataset.mm; render(); }; });
    contentEl.querySelectorAll('[data-mr]').forEach((b) => { b.onclick = () => { state.medRange = +b.dataset.mr; render(); }; });
    contentEl.querySelectorAll('[data-mc]').forEach((b) => { b.onclick = () => { state.medCat = b.dataset.mc; render(); }; });
    contentEl.querySelectorAll('[data-mp]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.mp;
        state.medSelectedIds = selSet.has(id) ? state.medSelectedIds.filter((x) => x !== id) : [...state.medSelectedIds, id];
        render();
      };
    });
    const clrBtn = document.getElementById('med-clear');
    if (clrBtn) clrBtn.onclick = () => { state.medSelectedIds = []; state.medCustom = ''; render(); };
    const nowBtn = document.getElementById('med-now');
    if (nowBtn) nowBtn.onclick = () => { state.medDate = null; state.medTime = null; render(); };
    const customInput = document.getElementById('med-custom');
    const customHintEl = document.getElementById('med-custom-hint');
    if (customInput) {
      customInput.oninput = () => {
        state.medCustom = customInput.value;
        if (customHintEl) customHintEl.innerHTML = renderCustomHint(state.medCustom.trim() ? parseCustomProcedure(state.medCustom.trim()) : null);
      };
      customInput.onchange = () => { state.medCustom = customInput.value; render(); };
    }
    const applyBtn = document.getElementById('med-apply');
    if (applyBtn) applyBtn.onclick = () => { if (customInput) state.medCustom = customInput.value; render(); };

    const mdEl = document.getElementById('med-d');
    if (mdEl) {
      const mmEl = document.getElementById('med-m'), myEl = document.getElementById('med-y');
      const mhEl = document.getElementById('med-hr'), mnEl = document.getElementById('med-mn');
      const onD = () => {
        const p = parseDateInputs(mdEl.value, mmEl.value, myEl.value);
        if (p) { state.medDate = p; render(); }
      };
      const onT = () => {
        const hh = Math.max(0, Math.min(23, parseInt(mhEl.value, 10) || 0));
        const mn = Math.max(0, Math.min(59, parseInt(mnEl.value, 10) || 0));
        state.medTime = { h: hh, min: mn };
        render();
      };
      mdEl.onchange = onD; mmEl.onchange = onD; myEl.onchange = onD;
      mhEl.onchange = onT; mnEl.onchange = onT;
    }

    contentEl.querySelectorAll('[data-medbd]').forEach((el) => {
      el.onclick = () => {
        const bd = bestDays[+el.dataset.medbd];
        if (!bd) return;
        state.medDate = { y: bd.y, m: bd.m, d: bd.d };
        const fw = bd.windows[0];
        if (fw) {
          const mid = Math.max(8 * 60, Math.min(20 * 60, fw.startMin));
          state.medTime = { h: Math.floor(mid / 60), min: mid % 60 };
        }
        state.medMode = 'check';
        window.scrollTo(0, 0);
        render();
      };
    });

    document.getElementById('btn-med-pdf').onclick = () => {
      openPdfExportModal(openModal, closeModal, () => {
        const secs = [];
        if (report) {
          secs.push({
            heading: `ზოგადი შეფასება (${report.d}.${report.m}.${report.y} ${pad2(report.hour)}:${pad2(report.minute)})`,
            body: [
              `ვერდიქტი: ${VERDICT_META[report.overallVerdict].labelKa} (${report.overallScore}/100)`,
              `მთვარე: ${ZODIAC_KA[report.moonSignIndex]} • ${report.phaseNameKa} (${report.illuminationPercent}%)`,
              `მოწყვლადი ორგანოები: ${report.moonOrgansKa}`,
              `პლანეტარული საათი: ${report.planetaryHourTitleKa} — ${report.planetaryHourNoteKa}`,
              ...(report.vocRangesKa ? [`VoC: ${report.vocRangesKa}`] : []),
              ...(report.activeRetros.length ? [`რეტროგრადული: ${report.activeRetros.map((r) => `${r.symbol} ${r.nameKa}`).join(', ')}`] : []),
              ...(report.eclipseWarningKa ? [`დაბნელება: ${report.eclipseWarningKa}`] : [])
            ].join('\n')
          });
          if (report.procedureResults.length) {
            secs.push({
              heading: 'არჩეული პროცედურები',
              body: report.procedureResults.map((pr) =>
                `${pr.nameKa} — ${VERDICT_META[pr.verdict].labelKa} (${pr.score}/100)\n` +
                pr.reasons.map((rs) => `• ${rs.textKa} [${rs.sourceTag}]`).join('\n')
              ).join('\n\n')
            });
          }
        }
        if (bestDays.length) {
          secs.push({
            heading: 'უახლოესი სასურველი დღეები და საათები',
            body: bestDays.slice(0, 10).map((bd) =>
              `• ${bd.dateLabel} (${bd.weekdayKa}) — ${VERDICT_META[bd.verdict].labelKa}: ${bd.windows.map((w) => `${w.rangeLabel} (${w.planetsLabel})`).join(', ')}`
            ).join('\n')
          });
        }
        secs.push({
          heading: 'გაფრთხილება',
          body: 'სამედიცინო ასტროლოგია ტრადიციული ეზოთერული სისტემაა და არ ცვლის ექიმის კონსულტაციას. გადაუდებელ და კლინიკურ შემთხვევებში გადამწყვეტია ექიმის მითითება.'
        });
        return {
          fileName: `medical_astrology_${md.y}_${md.m}_${md.d}.pdf`,
          title: 'სამედიცინო ასტროლოგია',
          subtitle: `${state.city.nameKa} • Astro-Seek + კლასიკური ელექცია + tragos.ru`,
          sections: secs,
          footer: 'წყაროები: mooncalendar.astro-seek.com • astro.com / skyscript.co.uk • tragos.ru'
        };
      });
    };
    return;
  }

  if (state.calView === 'finder') {
    const matches = findBestDays(now.year, now.month, now.day, state.finderDays, state.finderGoal, state.finderAvoidVoc, state.finderAvoidMerc, state.city);
    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row"><button class="icon-btn" id="btn-back">←</button><div><div class="bold" style="font-size:18px">🔍 საუკეთესო დღის მაძიებელი</div><div class="muted" style="font-size:12px">მომდევნო ${state.finderDays} დღე</div></div></div>
      </div>
      <div class="chips">${ELECTIONAL_GOALS.map((g) => `<button class="chip ${state.finderGoal === g.id ? 'active' : ''}" data-fg="${g.id}">${g.icon} ${g.labelKa}</button>`).join('')}</div>
      <div class="card">
        <div class="chips" style="margin-bottom:8px">
          <button class="chip ${state.finderDays === 30 ? 'active' : ''}" data-fdays="30">30 დღე</button>
          <button class="chip ${state.finderDays === 60 ? 'active' : ''}" data-fdays="60">60 დღე</button>
        </div>
        <label class="row-between clickable" style="font-size:12.5px;margin-bottom:6px"><span>გამორიცხე „მთვარე კურსის გარეშე“</span><input type="checkbox" id="f-voc" ${state.finderAvoidVoc ? 'checked' : ''} /></label>
        <label class="row-between clickable" style="font-size:12.5px"><span>გამორიცხე რეტროგრადული მერკური (☿℞)</span><input type="checkbox" id="f-merc" ${state.finderAvoidMerc ? 'checked' : ''} /></label>
      </div>
      ${matches.length === 0 ? '<div class="card"><span class="muted">შესაფერისი დღეები არ მოიძებნა — სცადეთ 60 დღე ან ფილტრის მოხსნა.</span></div>' : matches.map((m) => {
        const ld = activeLunarDayFor(m.dayInfo);
        return `<div class="card card-elev clickable" data-fdate="${m.y}-${m.m}-${m.d}" style="border-color:rgba(93,211,158,0.45)">
          <div class="row-between"><span class="gold bold" style="font-size:14.5px">${m.d} ${MONTHS_KA[m.m - 1]}, ${m.y} (${m.dayInfo.weekdayKa})</span><span class="green bold">★ ${m.score}</span></div>
          <div style="font-size:12.5px;margin-top:3px">მთვარის ${formatLunarDayOrdinal(ld)} • ${ZODIAC_SYMBOLS[m.dayInfo.zodiacSignIndexAtNoon]} ${ZODIAC_KA[m.dayInfo.zodiacSignIndexAtNoon]} • ${m.dayInfo.illuminationPercent}%</div>
          <div class="muted" style="font-size:12px;margin-top:2px">${esc(m.reasonKa)}</div>
        </div>`;
      }).join('')}
    `;
    document.getElementById('btn-back').onclick = () => { state.calView = 'years'; render(); };
    contentEl.querySelectorAll('[data-fg]').forEach((b) => { b.onclick = () => { state.finderGoal = b.dataset.fg; render(); }; });
    contentEl.querySelectorAll('[data-fdays]').forEach((b) => { b.onclick = () => { state.finderDays = +b.dataset.fdays; render(); }; });
    document.getElementById('f-voc').onchange = (e) => { state.finderAvoidVoc = e.target.checked; render(); };
    document.getElementById('f-merc').onchange = (e) => { state.finderAvoidMerc = e.target.checked; render(); };
    contentEl.querySelectorAll('[data-fdate]').forEach((el) => {
      el.onclick = () => { const [y, m, d] = el.dataset.fdate.split('-').map(Number); state.selYear = y; state.selMonth = m; state.selDay = d; state.detailTab = 'desc'; state.calView = 'detail'; render(); };
    });
    return;
  }

  if (state.calView === 'eclipses') {
    if (!state.eclipseYear) state.eclipseYear = Math.max(2024, Math.min(2030, now.year));
    const birthCity = CITIES.find((c) => c.id === state.natalCityId) || CITIES[0];
    const natal = calcNatalChart(state.birth1.y, state.birth1.m, state.birth1.d, state.natalTime.h, state.natalTime.min, birthCity, null, state.natalHouseSys, state.natalUnknownTime);
    const eclipses = calcEclipses(state.eclipseYear, state.city, natal);
    const ncData = await loadJson('astro_seek_natal_ka.json');
    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row"><button class="icon-btn" id="btn-back">←</button><div><div class="bold" style="font-size:18px">🌑 დაბნელებები (${state.eclipseYear})</div><div class="muted" style="font-size:12px">${esc(state.city.nameKa)} • ნატალური გავლენა</div></div></div>
        <button class="icon-btn" id="btn-ecl-pdf" title="PDF">📄</button>
      </div>
      <div class="chips">${[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => `<button class="chip ${state.eclipseYear === yr ? 'active' : ''}" data-ey="${yr}">${yr}</button>`).join('')}</div>
      ${eclipses.map((e) => {
        const hm = e.natalHouse ? ncData.housesOverview?.[String(e.natalHouse)] : null;
        return `<div class="card card-elev clickable" data-edate="${e.y}-${e.m}-${e.d}" style="border-color:${e.isSolar ? 'rgba(242,206,130,0.45)' : 'rgba(123,147,245,0.45)'}">
          <div class="row-between"><span class="${e.isSolar ? 'gold' : 'blue'} bold" style="font-size:15px">${e.isSolar ? '☀ მზის' : '🌕 მთვარის'} დაბნელება</span><span class="bold" style="font-size:12px">${e.subtypeKa}</span></div>
          <div style="font-size:13.5px;margin-top:4px">${pad2(e.d)} ${MONTHS_KA[e.m - 1]}, ${e.y} • ${pad2(e.hour)}:${pad2(e.minute)}</div>
          <div class="muted" style="font-size:12px;margin-top:2px">${ZODIAC_SYMBOLS[e.signIndex]} ${ZODIAC_KA[e.signIndex]} ${e.formattedDeg}</div>
          ${hm ? `<div class="divider"></div><div class="gold bold" style="font-size:12.5px">ნატალში: ${esc(hm.title)}</div><div class="muted" style="font-size:11.5px">${esc(hm.desc)}</div>` : ''}
          ${e.natalContactsKa.length ? `<div class="coral bold" style="font-size:12px;margin-top:4px">${e.natalContactsKa.join(' • ')}</div>` : ''}
        </div>`;
      }).join('')}
    `;
    document.getElementById('btn-back').onclick = () => { state.calView = 'years'; render(); };
    contentEl.querySelectorAll('[data-ey]').forEach((b) => { b.onclick = () => { state.eclipseYear = +b.dataset.ey; render(); }; });
    contentEl.querySelectorAll('[data-edate]').forEach((el) => {
      el.onclick = () => { const [y, m, d] = el.dataset.edate.split('-').map(Number); state.selYear = y; state.selMonth = m; state.selDay = d; state.detailTab = 'desc'; state.calView = 'detail'; render(); };
    });
    document.getElementById('btn-ecl-pdf').onclick = () => {
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `eclipses_${state.eclipseYear}.pdf`,
        title: `დაბნელებები — ${state.eclipseYear}`,
        subtitle: state.city.nameKa,
        sections: eclipses.map((e) => ({
          heading: `${e.isSolar ? '☀ მზის' : '🌕 მთვარის'} (${e.subtypeKa}) — ${pad2(e.d)}.${pad2(e.m)}.${e.y}`,
          body: `${pad2(e.hour)}:${pad2(e.minute)} • ${ZODIAC_KA[e.signIndex]} ${e.formattedDeg}${e.natalHouse ? `\nნატალური სახლი: ${e.natalHouse}` : ''}${e.natalContactsKa.length ? `\nკონტაქტი: ${e.natalContactsKa.join(', ')}` : ''}`
        })),
        footer: 'Jean Meeus (ELP-2000) • astro-seek.com'
      }));
    };
    return;
  }

  if (state.calView === 'months') {
    const y = state.selYear;
    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row">
          <button class="icon-btn" id="btn-back">←</button>
          <h1 class="page-title">${y} წელი</h1>
        </div>
        <div class="row">
          <button class="icon-btn" id="yr-prev" ${y <= 1801 ? 'disabled' : ''}>‹</button>
          <button class="icon-btn" id="yr-next" ${y >= 2046 ? 'disabled' : ''}>›</button>
        </div>
      </div>
      <div class="subtitle" style="margin-bottom:10px">აირჩიე თვე</div>
      <div class="grid-2">
        ${MONTHS_KA.map((mName, idx) => {
          const m = idx + 1;
          const isCur = y === now.year && m === now.month;
          return `
            <div class="month-card ${isCur ? 'current' : ''}" data-month="${m}">
              <div class="row-between">
                <span class="${isCur ? 'gold' : 'muted'} bold" style="font-size:12.5px">${pad2(m)}</span>
                <span class="muted" style="font-size:11.5px">${daysInMonth(y, m)} დღე</span>
              </div>
              <div class="${isCur ? 'gold' : ''} bold" style="font-size:17px;margin-top:8px">${mName}</div>
            </div>`;
        }).join('')}
      </div>
    `;
    document.getElementById('btn-back').onclick = () => { state.calView = 'years'; render(); };
    document.getElementById('yr-prev').onclick = () => { if (y > 1801) { state.selYear = y - 1; render(); } };
    document.getElementById('yr-next').onclick = () => { if (y < 2046) { state.selYear = y + 1; render(); } };
    contentEl.querySelectorAll('[data-month]').forEach((el) => {
      el.onclick = () => { state.selMonth = +el.dataset.month; state.dayFilter = 'all'; state.calView = 'days'; window.scrollTo(0, 0); render(); };
    });
    return;
  }

  if (state.calView === 'days') {
    const y = state.selYear, m = state.selMonth;
    const allDays = computeLunarMonth(y, m, state.city);
    const days = allDays.filter((info) => {
      if (state.dayFilter === 'haircut') return haircutRating(info) === 'good';
      if (state.dayFilter === 'garden') return gardenRating(info) === 'good';
      return true;
    });

    contentEl.innerHTML = `
      <div class="page-header">
        <div class="row">
          <button class="icon-btn" id="btn-back">←</button>
          <div>
            <div class="bold" style="font-size:19px">${MONTHS_KA[m - 1]} ${y}</div>
            <div class="muted" style="font-size:12px">${esc(cityDisplayTitle(state.city))}</div>
          </div>
        </div>
        <div class="row">
          <button class="icon-btn" id="mo-prev">‹</button>
          <button class="icon-btn" id="mo-next">›</button>
        </div>
      </div>

      <div class="chips">
        <button class="chip ${state.dayFilter === 'all' ? 'active' : ''}" data-f="all">ყველა</button>
        <button class="chip ${state.dayFilter === 'haircut' ? 'active-green' : ''}" data-f="haircut">✂ თმის შეჭრა</button>
        <button class="chip ${state.dayFilter === 'garden' ? 'active-green' : ''}" data-f="garden">🌱 მებაღეობა</button>
      </div>

      ${days.map((info) => {
        const isToday = y === now.year && m === now.month && info.day === now.day;
        const isWknd = info.isoDow === 6 || info.isoDow === 7;
        const hc = haircutRating(info), gd = gardenRating(info);
        return `
          <div class="day-row ${isToday ? 'today' : ''}" data-day="${info.day}">
            <div class="day-num-box">
              <div class="${isToday ? 'gold' : isWknd ? 'weekend' : ''} bold" style="font-size:21px">${info.day}</div>
              <div class="${isWknd ? 'weekend' : 'muted'}" style="font-size:11px">${info.weekdayKa.slice(0, 3)}</div>
            </div>
            ${moonPhaseSvg(info.phaseAngleDeg, 36)}
            <div class="col flex1">
              <div class="row" style="gap:6px">
                <span class="bold" style="font-size:14.5px">მთვარის ${formatLunarDayOrdinal(info.startLunarDay)}</span>
                ${info.isNewMoonDay ? '<span class="blue bold" style="font-size:11px">ახალი</span>' : info.isFullMoonDay ? '<span class="gold bold" style="font-size:11px">სავსე</span>' : ''}
              </div>
              ${info.transitions.length ? `<div class="gold" style="font-size:12.5px">${info.transitions.map((t) => `${fmtTime(t.minutes)}-დან ${formatLunarDayOrdinal(t.lunarDay)}`).join(' • ')}</div>` : ''}
              <div class="muted" style="font-size:11.5px;margin-top:2px">
                ${ZODIAC_SYMBOLS[info.zodiacSignIndexAtNoon]} ${ZODIAC_KA[info.zodiacSignIndexAtNoon]} • ${info.illuminationPercent}%
                &nbsp;<span class="dot" style="background:${FAV_COLOR[hc]}"></span>✂
                &nbsp;<span class="dot" style="background:${FAV_COLOR[gd]}"></span>🌱
              </div>
            </div>
            <span class="muted">›</span>
          </div>`;
      }).join('')}
    `;

    document.getElementById('btn-back').onclick = () => { state.calView = 'months'; render(); };
    document.getElementById('mo-prev').onclick = () => {
      if (m > 1) state.selMonth = m - 1; else if (y > 1801) { state.selYear = y - 1; state.selMonth = 12; }
      render();
    };
    document.getElementById('mo-next').onclick = () => {
      if (m < 12) state.selMonth = m + 1; else if (y < 2046) { state.selYear = y + 1; state.selMonth = 1; }
      render();
    };
    contentEl.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { state.dayFilter = b.dataset.f; render(); }; });
    contentEl.querySelectorAll('[data-day]').forEach((el) => {
      el.onclick = () => { state.selDay = +el.dataset.day; state.detailTab = 'desc'; state.calView = 'detail'; window.scrollTo(0, 0); render(); };
    });
    return;
  }

  // DETAIL VIEW
  const y = state.selYear, m = state.selMonth, d = state.selDay;
  const info = computeLunarDay(y, m, d, state.city);
  const isToday = y === now.year && m === now.month && d === now.day;
  const nowMin = now.hour * 60 + now.minute;
  const effectiveNow = isToday ? nowMin : null;
  const activeLd = activeLunarDayFor(info, effectiveNow);
  const detailDateKey = `${y}-${m}-${d}`;
  if (detailOnlyDayDate !== detailDateKey) { detailOnlyDayDate = detailDateKey; state.detailOnlyDay = null; }

  let bodyHtml = '';
  if (state.detailTab === 'desc') {
    lastDetailActiveLd = activeLd;
    const onlyDay = (state.detailOnlyDay != null && info.allLunarDays.includes(state.detailOnlyDay)) ? state.detailOnlyDay : null;
    const lunarDays = await loadJson('lunar_days_ka.json');
    const hcBd = haircutBreakdown(info, effectiveNow), gdBd = gardenBreakdown(info, effectiveNow);
    const renderFavPill = (title, bd) => {
      const col = FAV_COLOR[bd.overall];
      const fHtml = [bd.phaseFactor, bd.signFactor, bd.lunarDayFactor].map((f) => {
        const icon = f.status === 'good' ? '✓' : f.status === 'bad' ? '✕' : '•';
        return `<div style="font-size:10px;color:${FAV_COLOR[f.status]};line-height:1.35">${icon} ${esc(f.labelKa)}: ${esc(f.detailKa)}</div>`;
      }).join('');
      return `<div class="pill-badge" style="background:${col}22;border:1px solid ${col}66;color:${col};text-align:left">
        <div class="muted" style="font-size:10.5px">${title}</div>
        <div class="bold" style="font-size:12.5px;margin-bottom:3px">${FAV_LABEL[bd.overall]}</div>
        ${fHtml}
        ${bd.hasConflict ? '<div class="gold bold" style="font-size:10px;margin-top:2px">⚠ შერეული სიგნალები</div>' : ''}
      </div>`;
    };
    bodyHtml = `
      <div class="card card-elev">
        <div class="row">
          ${moonPhaseSvg(info.phaseAngleDeg, 56)}
          <div class="col flex1">
            <div class="gold bold" style="font-size:15px">მთვარის ${formatLunarDayOrdinal(activeLd)}${isToday ? ' • ახლა' : ''}</div>
            <div style="font-size:13.5px;margin-top:2px">${info.phaseNameKa} • ${info.illuminationPercent}%</div>
            <div style="font-size:13.5px;margin-top:3px">ზოდიაქო: ${ZODIAC_SYMBOLS[info.zodiacSignIndexAtNoon]} ${ZODIAC_KA[info.zodiacSignIndexAtNoon]}</div>
            ${info.zodiacTransition ? `<div class="muted" style="font-size:12px">${fmtTime(info.zodiacTransition.minutes)}-დან → ${ZODIAC_SYMBOLS[info.zodiacTransition.signIndex]} ${ZODIAC_KA[info.zodiacTransition.signIndex]}</div>` : ''}
          </div>
        </div>
        <div class="row" style="margin-top:12px;align-items:stretch">
          ${renderFavPill('✂ თმის შეჭრა', hcBd)}
          ${renderFavPill('🌱 მებაღეობა', gdBd)}
        </div>
        ${renderTierBadge('esoteric', 'ზოგადი მთვარის წესები')}
        <div class="divider"></div>
        <div class="muted" style="font-size:12px;margin-bottom:4px">მთვარის დღეების განრიგი (${esc(state.city.nameKa)}):</div>
        <div style="font-size:13.5px">• 00:00-დან — მთვარის ${formatLunarDayOrdinal(info.startLunarDay)}</div>
        ${info.transitions.map((t) => `<div class="gold bold" style="font-size:13.5px;margin-top:2px">• ${fmtTime(t.minutes)}-დან — მთვარის ${formatLunarDayOrdinal(t.lunarDay)}${t.isNewMoon ? ' (ახალი მთვარე)' : ''}</div>`).join('')}
      </div>

      ${info.allLunarDays.length > 1 ? `
        <div class="chips">
          ${info.allLunarDays.map((ld) => {
            const isFocus = onlyDay != null ? ld === onlyDay : ld === activeLd;
            return `<button class="chip ${isFocus ? 'active' : ''}" data-ld="${ld}" style="flex:1;justify-content:center">მთვარის ${formatLunarDayOrdinal(ld)}</button>`;
          }).join('')}
        </div>` : ''}

      ${info.allLunarDays.filter((ld) => onlyDay == null || ld === onlyDay).map((ld) => {
        const desc = lunarDays.find((x) => x.day === ld);
        if (!desc) return '';
        const isFocus = onlyDay != null ? ld === onlyDay : ld === activeLd;
        const isNow = ld === activeLd && isToday;
        return `
          <div class="gold bold" style="font-size:17px;margin:4px 0 8px;${isFocus ? '' : 'opacity:0.78'}">მთვარის ${formatLunarDayOrdinal(desc.day)} — განმარტება${isNow ? ' <span class="green" style="font-size:12px">• ახლა</span>' : ''}</div>
          <img class="banner-img" src="./assets/img/lunar/${desc.day}.jpg" alt="მთვარის ${desc.day} დღე" loading="lazy" />
          <div class="card" ${isFocus ? 'style="border-color:rgba(242,206,130,0.55)"' : ''}>
            ${desc.symbols ? `<div class="gold-dim bold" style="font-size:12px">სიმბოლოები</div><div style="font-size:14px;margin-bottom:8px">${esc(desc.symbols)}</div>` : ''}
            ${desc.stones ? `<div class="gold-dim bold" style="font-size:12px">ქვები</div><div style="font-size:14px">${esc(desc.stones)}</div>` : ''}
          </div>
          ${desc.sections.map((s) => `
            <div class="card">
              <div class="gold bold" style="font-size:15.5px;margin-bottom:6px">${esc(s.title)}</div>
              <div class="prose">${esc(s.text)}</div>
            </div>`).join('')}
        `;
      }).join('')}

      <div class="card">
        <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">📝 პირადი შენიშვნა ამ დღეზე</div>
        <textarea class="field" id="dd-note" rows="2" style="width:100%;margin-bottom:8px" placeholder="ჩაწერე შენიშვნა...">${esc(Storage.getDayNote(`${y}-${pad2(m)}-${pad2(d)}`))}</textarea>
        <div class="row-between"><span id="dd-note-st" class="green" style="font-size:12px"></span><button class="chip active" id="dd-note-save">შენახვა</button></div>
      </div>
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">განმარტება: tragos.ru/lunar-calendar • დროები: Jean Meeus (ELP-2000)</div>
    `;
  } else if (state.detailTab === 'hours') {
    const sched = computePlanetarySchedule(y, m, d, state.city);
    const phList = await loadJson('planetary_hours_ka.json');
    const phMap = Object.fromEntries(phList.map((x) => [x.planet, x]));
    const renderSlot = (slot) => {
      const active = isToday && ((nowMin >= slot.startMin && nowMin < slot.endMin) || (nowMin + 1440 >= slot.startMin && nowMin + 1440 < slot.endMin));
      const rem = active ? (nowMin >= slot.startMin && nowMin < slot.endMin ? slot.endMin - nowMin : slot.endMin - (nowMin + 1440)) : 0;
      const exp = state.expandedHour === slot.index;
      const pInfo = phMap[slot.planet.id];
      return `
        <div class="card clickable ${active ? 'card-elev' : ''}" data-hr="${slot.index}">
          <div class="row-between">
            <div class="row">
              <span style="font-size:21px;width:28px;text-align:center" class="${active ? 'gold' : ''}">${slot.planet.symbol}</span>
              <div>
                <div class="bold ${active ? 'gold' : ''}" style="font-size:14.5px">${slot.planet.hourTitleKa} ${active ? `<span class="green" style="font-size:11px">• ახლა (${rem} წთ)</span>` : ''}</div>
                <div class="muted" style="font-size:12px">${fmtTime(slot.startMin)} – ${fmtTime(slot.endMin)}</div>
              </div>
            </div>
            <span class="muted">${exp ? '▴' : '▾'}</span>
          </div>
          ${exp && pInfo ? `
            <div class="divider"></div>
            <div class="prose" style="font-size:13.5px">${esc(pInfo.description)}</div>
            ${pInfo.recommended?.length ? `<div class="green bold" style="font-size:12.5px;margin-top:8px">რეკომენდებულია:</div>${pInfo.recommended.map((x) => `<div style="font-size:13px">✓ ${esc(x)}</div>`).join('')}` : ''}
            ${pInfo.notRecommended?.length ? `<div class="coral bold" style="font-size:12.5px;margin-top:8px">არ არის რეკომენდებული:</div>${pInfo.notRecommended.map((x) => `<div style="font-size:13px">✕ ${esc(x)}</div>`).join('')}` : ''}
          ` : ''}
        </div>`;
    };
    bodyHtml = `
      <div class="card card-elev">
        <div class="gold bold" style="font-size:15px">დღის მმართველი: ${sched.dayRuler.symbol} ${sched.dayRuler.nameKa}</div>
        <div class="row-between" style="font-size:13px;margin-top:6px">
          <span>☀ ამოსვლა: ${fmtTime(sched.sunrise)}</span>
          <span>🌇 ჩასვლა: ${fmtTime(sched.sunset)}</span>
        </div>
      </div>
      <div class="gold-dim bold" style="font-size:12.5px;margin:8px 0">დღის საათები</div>
      ${sched.slots.filter((s) => s.isDayHour).map(renderSlot).join('')}
      <div class="gold-dim bold" style="font-size:12.5px;margin:8px 0">ღამის საათები</div>
      ${sched.slots.filter((s) => !s.isDayHour).map(renderSlot).join('')}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">განმარტებები: tragos.ru/astrology/planetary-hour • მზის დროები: NOAA / Jean Meeus</div>
    `;
  } else {
    const astro = computeAstroEvents(y, m, d, state.city);
    const astroData = await loadJson('astro_events_ka.json');
    const voc = astroData.voidOfCourse;
    const hasVoc = astro.voidOfCourseIntervals.length > 0;
    bodyHtml = `
      <div class="card card-elev" style="border-color:${hasVoc ? 'rgba(230,131,131,0.55)' : 'var(--border)'}">
        <div class="${hasVoc ? 'coral' : 'gold'} bold" style="font-size:16px">⚠ ${esc(voc.title)}</div>
        <div class="chips" style="margin:8px 0 4px">
          <button class="chip ${!isVocTraditional7() ? 'active' : ''}" data-voc7="0">10 პლანეტა</button>
          <button class="chip ${isVocTraditional7() ? 'active' : ''}" data-voc7="1">7 კლასიკური</button>
        </div>
        <div style="margin-top:6px">
          ${!hasVoc
            ? '<div class="green" style="font-size:13.5px">ამ დღეს მთვარე კურსის გარეშე არ არის.</div>'
            : astro.voidOfCourseIntervals.map((v) => `
                <div class="bold" style="font-size:14.5px">• ${fmtTime(v.startMin)} – ${fmtTime(v.endMin)} (${ZODIAC_SYMBOLS[v.zodiacSignIndex]} ${ZODIAC_KA[v.zodiacSignIndex]})</div>
                <div class="muted" style="font-size:12px;margin-bottom:4px">ბოლო ასპექტი: ${v.lastAspectPlanet.symbol} ${v.lastAspectPlanet.nameKa} — ${v.lastAspectNameKa}</div>
              `).join('')}
        </div>
        <div class="prose" style="font-size:13px;margin-top:6px">${esc(voc.description)}</div>
        ${hasVoc ? `<div class="divider"></div><div class="coral bold" style="font-size:12.5px;margin-bottom:4px">რა არ არის რეკომენდებული:</div>${voc.notRecommended.map((w) => `<div style="font-size:13px">✕ ${esc(w)}</div>`).join('')}` : ''}
      </div>

      <div class="gold bold" style="font-size:15px;margin:8px 0">℞ რეტროგრადული პლანეტები (${astro.retrogradePlanets.length})</div>
      ${renderMercuryBadgeHtml({ y, m, d }, state.city)}
      ${astro.retrogradePlanets.length === 0
        ? '<div class="card"><span class="green" style="font-size:13.5px">ამ დღეს რეტროგრადული პლანეტა არ არის.</span></div>'
        : astro.retrogradePlanets.map((rp) => {
            const adv = astroData.retrograde[rp.planet.id];
            const exp = state.expandedRetro === rp.planet.id;
            return `
              <div class="card clickable" data-retro="${rp.planet.id}">
                <div class="row-between">
                  <div class="row">
                    <span class="blue" style="font-size:21px;width:28px;text-align:center">${rp.planet.symbol}</span>
                    <div>
                      <div class="bold" style="font-size:14.5px">${esc(adv?.title || rp.planet.nameKa)}</div>
                      <div class="muted" style="font-size:12px">ნიშანი: ${ZODIAC_SYMBOLS[rp.zodiacSignIndex]} ${ZODIAC_KA[rp.zodiacSignIndex]}</div>
                    </div>
                  </div>
                  <span class="muted">${exp ? '▴' : '▾'}</span>
                </div>
                ${exp && adv ? `
                  <div class="divider"></div>
                  <div class="prose" style="font-size:13.5px">${esc(adv.description)}</div>
                  <div class="green bold" style="font-size:12.5px;margin-top:8px">რა შეიძლება:</div>
                  ${adv.recommended.map((x) => `<div style="font-size:13px">✓ ${esc(x)}</div>`).join('')}
                  <div class="coral bold" style="font-size:12.5px;margin-top:8px">რა არ შეიძლება:</div>
                  ${adv.notRecommended.map((x) => `<div style="font-size:13px">✕ ${esc(x)}</div>`).join('')}
                ` : ''}
              </div>`;
          }).join('')}
      ${renderTierBadge('astronomy', 'JPL Table 2a+2b / ΔT / astro-seek')}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">ეფემერიდები: NASA JPL Standish 1992 (Table 2a+2b + პრეცესია + ΔT) • განმარტებები: tragos.ru/astrology</div>
    `;
  }

  contentEl.innerHTML = `
    <div class="page-header">
      <div class="row">
        <button class="icon-btn" id="btn-back">←</button>
        <div>
          <div class="bold" style="font-size:18px">${d} ${MONTHS_KA[m - 1]}, ${y}</div>
          <div class="muted" style="font-size:12px">${info.weekdayKa} • ${esc(cityDisplayTitle(state.city))}</div>
        </div>
      </div>
      <div class="row">
        <button class="giorgi-ask-chip" data-giorgi-ctx="daydetail" title="ჰკითხე გიორგის">✨</button>
        <button class="icon-btn" id="btn-day-pdf" title="PDF ექსპორტი">📄</button>
        <button class="icon-btn" id="day-prev">‹</button>
        <button class="icon-btn" id="day-next">›</button>
      </div>
    </div>
    <div class="tabs">
      <button class="tab-btn ${state.detailTab === 'desc' ? 'active' : ''}" data-dt="desc">განმარტება</button>
      <button class="tab-btn ${state.detailTab === 'hours' ? 'active' : ''}" data-dt="hours">საათები</button>
      <button class="tab-btn ${state.detailTab === 'astro' ? 'active' : ''}" data-dt="astro">ასტრო</button>
    </div>
    ${bodyHtml}
  `;

  document.getElementById('btn-day-pdf').onclick = async () => {
    const lunarDays = await loadJson('lunar_days_ka.json');
    const desc = lunarDays.find((x) => x.day === activeLd);
    const sched = computePlanetarySchedule(y, m, d, state.city);
    const hc = haircutRating(info, effectiveNow), gd = gardenRating(info, effectiveNow);
    openPdfExportModal(openModal, closeModal, () => {
      const sections = [{
        heading: 'ასტრონომიული შეჯამება და განრიგი',
        body: [
          `ფაზა: ${info.phaseNameKa} (${info.illuminationPercent}%)`,
          `ზოდიაქო: ${ZODIAC_KA[info.zodiacSignIndexAtNoon]}`,
          `თმის შეჭრა: ${FAV_LABEL[hc]} • მებაღეობა: ${FAV_LABEL[gd]}`,
          `00:00-დან — მთვარის ${formatLunarDayOrdinal(info.startLunarDay)}`,
          ...info.transitions.map((t) => `${fmtTime(t.minutes)}-დან — მთვარის ${formatLunarDayOrdinal(t.lunarDay)}${t.isNewMoon ? ' (ახალი მთვარე)' : ''}`)
        ].join('\n')
      }];
      if (desc) {
        if (desc.symbols || desc.stones) {
          sections.push({
            heading: `მთვარის ${formatLunarDayOrdinal(desc.day)} — სიმბოლოები და ქვები`,
            body: `${desc.symbols ? `სიმბოლოები: ${desc.symbols}\n` : ''}${desc.stones ? `ქვები: ${desc.stones}` : ''}`.trim()
          });
        }
        for (const s of desc.sections) sections.push({ heading: s.title, body: s.text });
      }
      sections.push({
        heading: `პლანეტარული საათები (${state.city.nameKa})`,
        body: sched.slots.map((s) => `• ${fmtTime(s.startMin)}–${fmtTime(s.endMin)} (${s.isDayHour ? 'დღე' : 'ღამე'}) — ${s.planet.hourTitleKa}`).join('\n')
      });
      return {
        fileName: `lunar_${y}_${m}_${d}.pdf`,
        title: `მთვარის კალენდარი — ${d} ${MONTHS_KA[m - 1]}, ${y}`,
        subtitle: `${info.weekdayKa} • ${cityDisplayTitle(state.city)}`,
        sections,
        footer: 'წყარო: tragos.ru/lunar-calendar • Jean Meeus (ELP-2000)'
      };
    });
  };

  document.getElementById('btn-back').onclick = () => { state.calView = 'days'; render(); };
  const shiftDay = (delta) => {
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    const ny = dt.getUTCFullYear();
    if (ny < 1801 || ny > 2046) return;
    state.selYear = ny; state.selMonth = dt.getUTCMonth() + 1; state.selDay = dt.getUTCDate();
    state.expandedHour = null; state.expandedRetro = null;
    render();
  };
  document.getElementById('day-prev').onclick = () => shiftDay(-1);
  document.getElementById('day-next').onclick = () => shiftDay(1);
  contentEl.querySelectorAll('[data-dt]').forEach((b) => { b.onclick = () => { state.detailTab = b.dataset.dt; render(); }; });
  contentEl.querySelectorAll('[data-ld]').forEach((b) => { b.onclick = () => { const ld = +b.dataset.ld; state.detailOnlyDay = state.detailOnlyDay === ld ? null : ld; render(); }; });
  contentEl.querySelectorAll('[data-hr]').forEach((el) => { el.onclick = () => { const i = +el.dataset.hr; state.expandedHour = state.expandedHour === i ? null : i; render(); }; });
  contentEl.querySelectorAll('[data-retro]').forEach((el) => { el.onclick = () => { const id = el.dataset.retro; state.expandedRetro = state.expandedRetro === id ? null : id; render(); }; });
  contentEl.querySelectorAll('[data-voc7]').forEach((b) => {
    b.onclick = () => {
      const v = b.dataset.voc7 === '1';
      localStorage.setItem('mk_voc_trad7', v ? '1' : '0');
      setVocTraditional7(v);
      render();
    };
  });
  const ddSave = document.getElementById('dd-note-save');
  if (ddSave) ddSave.onclick = () => {
    Storage.setDayNote(`${y}-${pad2(m)}-${pad2(d)}`, document.getElementById('dd-note').value);
    document.getElementById('dd-note-st').textContent = '✓ შენახულია';
  };
}

function renderDestinyWillSvg(g) {
  const W = 360, H = 220, padL = 24, padR = 12, padT = 12, padB = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const xAt = (age) => (padL + (age / 96) * plotW).toFixed(1);
  const yAt = (val) => (padT + plotH - (val / 9) * plotH).toFixed(1);

  let grid = '';
  for (let v = 0; v <= 9; v++) {
    const yy = yAt(v);
    grid += `<line x1="${padL}" y1="${yy}" x2="${padL + plotW}" y2="${yy}" stroke="${v === 0 ? 'rgba(241,245,255,0.35)' : '#263459'}" stroke-width="${v === 0 ? 1.2 : 0.8}" />`;
    grid += `<text x="${padL - 6}" y="${(+yy + 3.5).toFixed(1)}" text-anchor="end" fill="#99A7C9" font-size="10">${v}</text>`;
  }
  for (let i = 0; i <= 8; i++) {
    const age = i * 12;
    const xx = xAt(age);
    grid += `<line x1="${xx}" y1="${padT}" x2="${xx}" y2="${padT + plotH}" stroke="${i === 0 ? 'rgba(241,245,255,0.35)' : '#263459'}" stroke-width="${i === 0 ? 1.2 : 0.8}" />`;
    grid += `<text x="${xx}" y="${padT + plotH + 13}" text-anchor="middle" fill="#F1F5FF" font-size="10">${age}</text>`;
    grid += `<text x="${xx}" y="${padT + plotH + 25}" text-anchor="middle" fill="#99A7C9" font-size="8.5">${g.birthYear + age}</text>`;
  }

  const dPts = g.destinyPoints.map((v, i) => `${xAt(i * 12)},${yAt(v)}`).join(' ');
  const wPts = g.willPoints.map((v, i) => `${xAt(i * 12)},${yAt(v)}`).join(' ');
  const curLine = g.currentAgeYears !== null
    ? `<line x1="${xAt(g.currentAgeYears)}" y1="${padT}" x2="${xAt(g.currentAgeYears)}" y2="${padT + plotH}" stroke="#F2CE82" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.8" />
       <circle cx="${xAt(g.currentAgeYears)}" cy="${padT + 3}" r="3" fill="#F2CE82" />` : '';

  const vDots = g.destinyPoints.map((v, i) =>
    `<circle cx="${xAt(i * 12)}" cy="${yAt(v)}" r="2.6" fill="#E68383" />` +
    `<circle cx="${xAt(i * 12)}" cy="${yAt(g.willPoints[i])}" r="2.6" fill="#7B93F5" />`
  ).join('');

  const gDots = g.importantDates.map((pt) =>
    `<circle cx="${xAt(pt.ageYears)}" cy="${yAt(pt.value)}" r="5.5" fill="#131B31" />` +
    `<circle cx="${xAt(pt.ageYears)}" cy="${yAt(pt.value)}" r="4.2" fill="#5DD39E" />`
  ).join('');

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;margin-top:8px">
    ${grid}${curLine}
    <polyline fill="none" stroke="#E68383" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${dPts}" />
    <polyline fill="none" stroke="#7B93F5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${wPts}" />
    ${vDots}${gDots}
  </svg>`;
}

function renderBiorhythmSvg(bio) {
  const W = 360, H = 165, padL = 28, padR = 12, padT = 12, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const win = bio.window || [];
  const n = Math.max(1, win.length - 1);
  const xAt = (i) => (padL + (i / n) * plotW).toFixed(1);
  const yAt = (v) => (padT + ((100 - v) / 200) * plotH).toFixed(1);

  let grid = '';
  for (const val of [100, 50, 0, -50, -100]) {
    const yy = yAt(val);
    grid += `<line x1="${padL}" y1="${yy}" x2="${padL + plotW}" y2="${yy}" stroke="${val === 0 ? 'rgba(241,245,255,0.45)' : '#263459'}" stroke-width="${val === 0 ? 1.2 : 0.7}" />`;
    if (val === 100 || val === 0 || val === -100) {
      grid += `<text x="${padL - 5}" y="${(+yy + 3.5).toFixed(1)}" text-anchor="end" fill="#99A7C9" font-size="9">${val}</text>`;
    }
  }
  const todayIdx = 3;
  const tx = xAt(todayIdx);
  grid += `<line x1="${tx}" y1="${padT}" x2="${tx}" y2="${padT + plotH}" stroke="#F2CE82" stroke-width="1.3" stroke-dasharray="4 3" />`;
  grid += `<text x="${tx}" y="${padT + plotH + 14}" text-anchor="middle" fill="#F2CE82" font-size="9">დღეს</text>`;
  win.forEach((pt, i) => {
    if (i === 0 || i === 7 || i === win.length - 1) {
      grid += `<text x="${xAt(i)}" y="${padT + plotH + 14}" text-anchor="middle" fill="#99A7C9" font-size="8.5">${pt.d}.${pt.m}</text>`;
    }
  });

  const pts = (key) => win.map((pt, i) => `${xAt(i)},${yAt(pt[key])}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;margin-top:6px">
    ${grid}
    <polyline fill="none" stroke="#5DD39E" stroke-width="2.1" stroke-linecap="round" points="${pts('physical')}" />
    <polyline fill="none" stroke="#E68383" stroke-width="2.1" stroke-linecap="round" points="${pts('emotional')}" />
    <polyline fill="none" stroke="#7B93F5" stroke-width="2.1" stroke-linecap="round" points="${pts('intellectual')}" />
  </svg>`;
}

const DM_C = {
  sahasrara: '#9B6BFF',
  ajna: '#6C8CFF',
  vishuddha: '#4FC3F7',
  anahata: '#4ADE80',
  manipura: '#F2CE82',
  svadhisthana: '#FB923C',
  muladhara: '#F87171',
  ancestral: '#28375E'
};

const DM_CHAKRA_COLORS = {
  7: DM_C.sahasrara, 6: DM_C.ajna, 5: DM_C.vishuddha, 4: DM_C.anahata,
  3: DM_C.manipura, 2: DM_C.svadhisthana, 1: DM_C.muladhara
};

const DM_NODES = [
  ['A', 0.085, 0.500, 15.5, DM_C.sahasrara, '#F1F5FF', '#090E1C'],
  ['B', 0.500, 0.085, 15.5, DM_C.sahasrara, '#F1F5FF', '#090E1C'],
  ['C', 0.915, 0.500, 15.5, DM_C.muladhara, '#F1F5FF', '#090E1C'],
  ['D', 0.500, 0.915, 15.5, DM_C.muladhara, '#F1F5FF', '#090E1C'],
  ['E', 0.500, 0.500, 17.5, DM_C.manipura, '#F1F5FF', '#090E1C'],
  ['F', 0.206, 0.206, 13.5, DM_C.ancestral, 'rgba(242,206,130,0.75)', '#F1F5FF'],
  ['G', 0.794, 0.206, 13.5, DM_C.ancestral, 'rgba(242,206,130,0.75)', '#F1F5FF'],
  ['H', 0.794, 0.794, 13.5, DM_C.ancestral, 'rgba(242,206,130,0.75)', '#F1F5FF'],
  ['I', 0.206, 0.794, 13.5, DM_C.ancestral, 'rgba(242,206,130,0.75)', '#F1F5FF'],
  ['A1', 0.175, 0.500, 11.5, DM_C.ajna, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['A2', 0.275, 0.500, 11.5, DM_C.vishuddha, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['A3', 0.385, 0.500, 10.5, DM_C.anahata, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['B1', 0.500, 0.175, 11.5, DM_C.ajna, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['B2', 0.500, 0.275, 11.5, DM_C.vishuddha, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['B3', 0.500, 0.385, 10.5, DM_C.anahata, 'rgba(241,245,255,0.7)', '#090E1C'],
  ['C1', 0.825, 0.500, 11.5, '#1B2644', DM_C.muladhara, '#F1F5FF'],
  ['C2', 0.725, 0.500, 12.0, DM_C.svadhisthana, 'rgba(241,245,255,0.75)', '#090E1C'],
  ['D1', 0.500, 0.825, 11.5, '#1B2644', DM_C.muladhara, '#F1F5FF'],
  ['D2', 0.500, 0.725, 12.0, DM_C.svadhisthana, 'rgba(241,245,255,0.75)', '#090E1C'],
  ['lovePoint', 0.556, 0.669, 10.0, '#E68383', '#F1F5FF', '#090E1C', '♥'],
  ['junction', 0.6125, 0.6125, 10.0, '#D9B66C', '#F1F5FF', '#090E1C'],
  ['moneyPoint', 0.669, 0.556, 10.0, '#5DD39E', '#F1F5FF', '#090E1C', '$'],
  ['F1', 0.265, 0.265, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['F2', 0.318, 0.318, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['G1', 0.735, 0.265, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['G2', 0.682, 0.318, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['H1', 0.735, 0.735, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['H2', 0.682, 0.682, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['I1', 0.265, 0.735, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF'],
  ['I2', 0.318, 0.682, 9.5, DM_C.ancestral, '#99A7C9', '#F1F5FF']
];

function renderDestinyMatrixSvg(dm, selectedId) {
  const S = 360;
  const x = (nx) => (nx * S).toFixed(1);
  const y = (ny) => (ny * S).toFixed(1);
  const agesHtml = dm.isCompat ? '' : [
    [0.03, 0.505, '0 წ.'], [0.16, 0.16, '10'], [0.50, 0.034, '20'], [0.84, 0.16, '30'],
    [0.968, 0.505, '40'], [0.84, 0.86, '50'], [0.50, 0.98, '60'], [0.16, 0.86, '70']
  ].map(([ax, ay, lbl]) => `<text x="${x(ax)}" y="${y(ay)}" text-anchor="middle" fill="#99A7C9" font-size="9.5">${lbl}</text>`).join('');

  const nodesHtml = DM_NODES.map(([id, nx, ny, r, fill, stroke, tc, badge]) => {
    const cx = x(nx), cy = y(ny);
    const val = dm.nodes[id] ?? 0;
    const sel = id === selectedId;
    const fSize = (r * 0.92).toFixed(1);
    return `<g class="clickable" data-dm-node="${id}" style="cursor:pointer">
      ${sel ? `<circle cx="${cx}" cy="${cy}" r="${(r + 5).toFixed(1)}" fill="rgba(242,206,130,0.28)" stroke="#F2CE82" stroke-width="2" />` : ''}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${sel ? '#F2CE82' : stroke}" stroke-width="${sel ? 2 : 1.2}" />
      <text x="${cx}" y="${(+cy + r * 0.34).toFixed(1)}" text-anchor="middle" fill="${tc}" font-size="${fSize}" font-weight="700">${val}</text>
      ${badge ? `<text x="${cx}" y="${(+cy - r - 3).toFixed(1)}" text-anchor="middle" fill="#F2CE82" font-size="9.5">${badge}</text>` : ''}
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${S} ${S}" style="width:100%;max-width:380px;height:auto;display:block;margin:8px auto 0;user-select:none">
    <circle cx="180" cy="180" r="${(S * 0.415).toFixed(1)}" fill="none" stroke="rgba(38,52,89,0.75)" stroke-width="1" />
    <polygon points="${x(0.206)},${y(0.206)} ${x(0.794)},${y(0.206)} ${x(0.794)},${y(0.794)} ${x(0.206)},${y(0.794)}" fill="none" stroke="rgba(242,206,130,0.38)" stroke-width="1.5" />
    <polygon points="${x(0.085)},${y(0.5)} ${x(0.5)},${y(0.085)} ${x(0.915)},${y(0.5)} ${x(0.5)},${y(0.915)}" fill="none" stroke="rgba(241,245,255,0.58)" stroke-width="1.8" />
    <line x1="${x(0.085)}" y1="${y(0.5)}" x2="${x(0.915)}" y2="${y(0.5)}" stroke="rgba(241,245,255,0.45)" stroke-width="1.3" />
    <line x1="${x(0.5)}" y1="${y(0.085)}" x2="${x(0.5)}" y2="${y(0.915)}" stroke="rgba(241,245,255,0.45)" stroke-width="1.3" />
    <line x1="${x(0.206)}" y1="${y(0.206)}" x2="${x(0.794)}" y2="${y(0.794)}" stroke="rgba(123,147,245,0.55)" stroke-width="1.3" />
    <line x1="${x(0.206)}" y1="${y(0.794)}" x2="${x(0.794)}" y2="${y(0.206)}" stroke="rgba(230,131,131,0.55)" stroke-width="1.3" />
    <line x1="${x(0.5)}" y1="${y(0.725)}" x2="${x(0.725)}" y2="${y(0.5)}" stroke="rgba(242,206,130,0.8)" stroke-width="1.4" stroke-dasharray="6 4" />
    ${agesHtml}${nodesHtml}
  </svg>`;
}

// ==================== 2. NUMEROLOGY TAB ====================
async function renderNumerology() {
  const core = await loadJson('numerology_core_ka.json');
  const pyth = await loadJson('pythagoras_ka.json');
  const profiles = Storage.getProfiles();
  const defId = Storage.getDefaultProfileId();
  const now = getNowInCity(state.city);

  const profilesHtml = profiles.length ? `
    <div class="chips">
      ${profiles.map((p) => {
        const isDef = p.id === defId;
        const isSel = isProfile1Active(p);
        const [py, pm, pd] = p.birthDate.split('-');
        return `<span class="chip ${isSel ? 'active' : ''}">
          <span data-def="${p.id}">${isDef ? '★' : '☆'}</span>
          <span data-pick="${p.id}">${esc(p.name)} (${pd}.${pm}.${py})</span>
          <span data-del="${p.id}" style="opacity:0.7">✕</span>
        </span>`;
      }).join('')}
    </div>` : '';

  let body = '';
  if (state.numTab === 'personal') {
    const p = calcNumerology(state.birth1.y, state.birth1.m, state.birth1.d);
    const dw = calcDestinyWillGraph(state.birth1.y, state.birth1.m, state.birth1.d, now);
    const cycles = calcPersonalCycles(state.birth1, now);
    const bio = calcBiorhythms(state.birth1, now);
    const lp = core.lifePath[p.lifePathKey];
    const dwPeriodsHtml = state.dwGuideOpen ? Array.from({ length: 8 }, (_, i) => {
      const ageA = i * 12, ageB = (i + 1) * 12;
      const dA = dw.destinyPoints[i], dB = dw.destinyPoints[i + 1];
      const wA = dw.willPoints[i], wB = dw.willPoints[i + 1];
      const isCur = dw.currentAgeYears !== null && dw.currentAgeYears >= ageA && dw.currentAgeYears < ageB;
      const avgD = (dA + dB) / 2, avgW = (wA + wB) / 2;
      const domText = (dA === wA && dB === wB) ? 'ბედისწერა და ნება თანხვედრაშია'
        : avgW > avgD ? 'ნება სჭარბობს — წარმატება პირად ძალისხმევაზეა'
        : 'ბედისწერა სჭარბობს — გარე გარემოებები წამყვანია';
      const hasZero = dA === 0 || dB === 0 || wA === 0 || wB === 0;
      const trend = (avgW + avgD > (dA + wA) + 0.4) ? '↗ აღმავალი'
        : (avgW + avgD < (dA + wA) - 0.4) ? '↘ დაღმავალი' : '→ სტაბილური';
      return `<div style="padding:9px 10px;border-radius:10px;margin-bottom:6px;background:${isCur ? 'rgba(242,206,130,0.14)' : 'var(--surface-elev)'};border:1px solid ${isCur ? 'rgba(242,206,130,0.55)' : 'var(--border)'}">
        <div class="row-between" style="font-size:12.5px">
          <span class="bold ${isCur ? 'gold' : ''}">${dw.birthYear + ageA}–${dw.birthYear + ageB} (${ageA}–${ageB} წ.)${isCur ? ' • ახლა' : ''}</span>
          <span class="muted" style="font-size:11.5px">${trend}</span>
        </div>
        <div style="font-size:12px;margin-top:3px;opacity:0.88">ბედისწერა: ${dA} → ${dB} • ნება: ${wA} → ${wB}</div>
        <div style="font-size:11.5px;margin-top:2px;color:${hasZero ? 'var(--amber)' : 'var(--muted)'}">${domText}${hasZero ? ' • ⚠ 0-წერტილი (სიფრთხილე მკვეთრ ცვლილებებთან)' : ''}</div>
      </div>`;
    }).join('') : '';
    const psy = core.psychoTypes[p.psychoTypeId];
    const cellKey = String(Math.min(4, p.counts[state.selCell] || 0));
    const cellText = pyth[String(state.selCell)]?.[cellKey] || '';
    const cellDisp = (dig) => p.counts[dig] ? String(dig).repeat(p.counts[dig]) : '—';

    body = `
      ${profilesHtml}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="bold" style="font-size:14.5px">დაბადების თარიღი</span>
          <button class="chip active" id="btn-save-prof" style="padding:4px 9px">+ შენახვა</button>
        </div>
        <div class="input-row">
          <input class="field" id="n-d1" type="number" min="1" max="31" value="${state.birth1.d}" placeholder="დღე" />
          <input class="field" id="n-m1" type="number" min="1" max="12" value="${state.birth1.m}" placeholder="თვე" />
          <input class="field" id="n-y1" type="number" min="1900" max="2046" value="${state.birth1.y}" placeholder="წელი" />
        </div>
      </div>

      <div class="card card-elev">
        <div class="grid-2">
          <div class="card" style="margin:0;padding:11px">
            <div class="muted" style="font-size:11.5px">ბედის რიცხვი</div>
            <div class="gold bold" style="font-size:24px">${p.lifePathDisplay}</div>
          </div>
          <div class="card" style="margin:0;padding:11px">
            <div class="muted" style="font-size:11.5px">ენერგიის ტიპი</div>
            <div class="bold" style="font-size:15px;margin-top:4px">${esc(psy?.title || '')}</div>
          </div>
        </div>
        <div class="muted" style="font-size:12px;margin-top:8px">სამუშაო რიცხვები: ${p.n1} • ${p.n2} • ${p.n3} • ${p.n4}</div>
      </div>

      <div class="gold bold" style="font-size:15px;margin:4px 0 8px">პითაგორას კვადრატი (დააჭირე უჯრას)</div>
      <div class="grid-3" style="margin-bottom:12px">
        ${[1,4,7,2,5,8,3,6,9].map((dig) => `
          <div class="matrix-cell ${state.selCell === dig ? 'selected' : ''}" data-cell="${dig}">
            <div class="${state.selCell === dig ? 'gold' : 'muted'}" style="font-size:11px">${CELL_SHORT_KA[dig]}</div>
            <div class="bold" style="font-size:17px;margin-top:3px">${cellDisp(dig)}</div>
          </div>`).join('')}
      </div>

      <div class="card" style="border-color:rgba(242,206,130,0.4)">
        <div class="gold bold" style="font-size:15px;margin-bottom:6px">${CELL_TITLES_KA[state.selCell]} (${cellDisp(state.selCell)})</div>
        <div class="prose">${esc(cellText)}</div>
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:15px;margin-bottom:8px">ფსიქომატრიცის 8 ხაზი</div>
        ${p.lines.map((l) => `
          <div style="margin-bottom:8px">
            <div class="row-between" style="font-size:12.5px">
              <span>${l.titleKa} (${l.digitsLabel})</span>
              <span class="muted">${l.strength} • ${l.levelKa}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.max(8, l.strength * 17))}%;background:${l.strength >= 4 ? 'var(--green)' : l.strength >= 2 ? 'var(--gold)' : 'var(--muted)'}"></div></div>
          </div>`).join('')}
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:15.5px">ბედისწერისა და ნების გრაფიკი</div>
        <div class="muted" style="font-size:11.5px;margin-top:2px">ბედისწერის კოდი: ${dw.destinyCode} • ნების კოდი: ${dw.willCode}</div>
        <div class="row" style="flex-wrap:wrap;gap:12px;margin-top:8px;font-size:11.5px">
          <span class="row" style="gap:5px"><span class="dot" style="background:var(--coral)"></span>ბედისწერა</span>
          <span class="row" style="gap:5px"><span class="dot" style="background:var(--blue)"></span>ნება</span>
          ${!dw.allCoincide && dw.importantDates.length ? '<span class="row" style="gap:5px"><span class="dot" style="background:var(--green)"></span>მნიშვნელოვანი თარიღები</span>' : ''}
          ${dw.currentAgeYears !== null ? `<span class="row" style="gap:5px"><span class="dot" style="background:var(--gold)"></span>ახლა (${Math.floor(dw.currentAgeYears)} წ.)</span>` : ''}
        </div>
        ${renderDestinyWillSvg(dw)}
        <div style="font-size:13px;line-height:1.45;margin-top:10px">${esc(dw.currentSummaryKa)}</div>
        ${dw.importantDates.length ? `<div class="green" style="font-size:12px;line-height:1.45;margin-top:8px">მნიშვნელოვანი თარიღები: ${dw.importantDates.map((pt) => `${pad2(pt.date.d)}.${pad2(pt.date.m)}.${pt.date.y} (${pt.roundedAge} წ.)`).join(' • ')}</div>` : ''}
        <div class="divider"></div>
        <div class="row-between clickable" id="btn-dw-guide" style="padding:4px 0">
          <span class="gold bold" style="font-size:13.5px">გრაფიკის სრული განმარტება</span>
          <span class="gold">${state.dwGuideOpen ? '▴' : '▾'}</span>
        </div>
        ${state.dwGuideOpen ? `
          <div style="margin-top:8px">
            <div class="gold bold" style="font-size:13.5px;margin-bottom:8px">შენი 12-წლიანი ეტაპები</div>
            ${dwPeriodsHtml}
            <div class="divider"></div>
            <div class="gold bold" style="font-size:13px;margin-bottom:3px">1. ორი ხაზის მნიშვნელობა</div>
            <div class="prose" style="font-size:12.5px;margin-bottom:10px">• ბედისწერა (წითელი) — გარე გარემოებები და მოვლენათა ბუნებრივი ნაკადი. როცა ბედისწერის ხაზი ნებაზე მაღლაა, უმჯობესია მოვლენებს არ ეწინააღმდეგო და მიჰყვე ნაკადს.
• ნება (ლურჯი) — პირადი ინიციატივა, არჩევანი და ძალისხმევა. როცა ნება ბედისწერაზე მაღლაა, შედეგი პირდაპირ შენს აქტიურობაზეა დამოკიდებული — პასიურობით შანსები იკარგება.
• სრული თანხვედრა (როცა თარიღში 0 არ არის) — მკაფიო, წინასწარ განსაზღვრული ცხოვრებისეული გზა ნაკლები მერყეობით.</div>
            <div class="gold bold" style="font-size:13px;margin-bottom:3px">2. ციფრების დონეები (0–9)</div>
            <div class="prose" style="font-size:12.5px;margin-bottom:10px">• 0 (ნულოვანი წერტილი) — მინიმალური ენერგიისა და გადატვირთვის ზონა. არ არის რეკომენდებული მკვეთრი ცვლილებები (საქმის სრული შეცვლა, გადასვლა, რადიკალური ნაბიჯები); სჯობს დასვენება და რესურსების დაზოგვა.
• 1–3 (დაბალი დონე) — მშვიდი, შინაგანი დაგროვების, სწავლისა და მოთმინების ეტაპი.
• 4–6 (საშუალო დონე) — სტაბილური, დაბალანსებული ენერგია და თანმიმდევრული განვითარება.
• 7–9 (მაღალი / პიკური დონე) — მაქსიმალური ძალის, კარიერული და მასშტაბური შესაძლებლობების პერიოდი.</div>
            <div class="gold bold" style="font-size:13px;margin-bottom:3px">3. აღმავალი და დაღმავალი ეტაპები</div>
            <div class="prose" style="font-size:12.5px;margin-bottom:10px">• აღმავალი (↗) — ზრდის, გაფართოებისა და ახალი წამოწყებების დრო.
• დაღმავალი (↘) — მიღწეულის გამყარების, შედეგების შეჯამებისა და ძალების გონივრულად განაწილების დრო.</div>
            <div class="gold bold" style="font-size:13px;margin-bottom:3px">4. მწვანე წერტილები (გადაკვეთა)</div>
            <div class="prose" style="font-size:12.5px;margin-bottom:6px">გარდამტეხი მომენტებია, როცა შინაგანი სურვილი („მინდა“) და გარე აუცილებლობა („საჭიროა“) ერთმანეთს ხვდება. სიდოროვას სკოლის წესით, გადაკვეთის თარიღამდე ~3 თვით ადრე და 3 თვის შემდეგ მოერიდე იმპულსურ, რადიკალურ გადაწყვეტილებებს.</div>
          </div>` : ''}
        <div class="divider"></div>
        <div class="gold-dim" style="font-size:11px">წყარო: ნატალია სიდოროვას მეთოდი «იდეალი» / Quick Numerology 69 (numero69.ru) — არ არის tragos.ru-ს ნაწილი</div>
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:15.5px">პირადი ციკლები და 15-დღიანი ბიორიტმები</div>
        <div class="muted" style="font-size:11.5px;margin-top:2px">დღევანდელი თარიღი: ${pad2(now.day)}.${pad2(now.month)}.${now.year} • ${bio.daysLived >= 0 ? `${bio.daysLived} დღე` : ''}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin:8px 0">
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">პირადი წელი</div><div class="gold bold" style="font-size:18px">${cycles.personalYear}</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">პირადი თვე</div><div class="gold bold" style="font-size:18px">${cycles.personalMonth}</div></div>
          <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">პირადი დღე</div><div class="gold bold" style="font-size:18px">${cycles.personalDay}</div></div>
        </div>
        <div style="font-size:12.5px;line-height:1.4"><b>წლის თემა:</b> ${esc(cycles.yearThemeKa)}</div>
        <div style="font-size:12.5px;line-height:1.4;margin-top:3px"><b>დღის თემა:</b> ${esc(cycles.dayThemeKa)}</div>
        <div class="divider"></div>
        <div class="row" style="flex-wrap:wrap;gap:10px;font-size:11.5px">
          <span class="row" style="gap:4px"><span class="dot" style="background:var(--green)"></span>ფიზიკური (23დ): ${bio.today.physical}%</span>
          <span class="row" style="gap:4px"><span class="dot" style="background:var(--coral)"></span>ემოციური (28დ): ${bio.today.emotional}%</span>
          <span class="row" style="gap:4px"><span class="dot" style="background:var(--blue)"></span>გონებრივი (33დ): ${bio.today.intellectual}%</span>
        </div>
        ${renderBiorhythmSvg(bio)}
        <div class="muted" style="font-size:12px;margin-top:6px">${esc(bio.summaryKa)}</div>
      </div>

      ${lp ? `<div class="card"><div class="gold bold" style="font-size:15.5px;margin-bottom:6px">ბედის რიცხვი: ${esc(lp.title)}</div><div class="prose">${esc(lp.text)}</div></div>` : ''}
      ${psy ? `<div class="card"><div class="gold bold" style="font-size:15.5px;margin-bottom:6px">ფსიქოენერგეტიკა: ${esc(psy.title)}</div><div class="prose">${esc(psy.text)}</div></div>` : ''}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">წყარო: tragos.ru/numerology (პითაგორას კვადრატი, ბედის რიცხვი, ფსიქოენერგეტიკა)</div>
    `;
  } else if (state.numTab === 'compat') {
    const rep = calcCompatibility(state.birth1, state.birth2);
    const scColor = rep.overall >= 80 ? 'var(--green)' : rep.overall >= 68 ? 'var(--gold)' : 'var(--coral)';
    body = `
      <div class="card">
        <div class="bold" style="font-size:14px;margin-bottom:6px">პირველი ადამიანი</div>
        <div class="input-row">
          <input class="field" id="n-d1" type="number" value="${state.birth1.d}" />
          <input class="field" id="n-m1" type="number" value="${state.birth1.m}" />
          <input class="field" id="n-y1" type="number" value="${state.birth1.y}" />
        </div>
      </div>
      <div class="card">
        <div class="bold" style="font-size:14px;margin-bottom:6px">მეორე ადამიანი</div>
        <div class="input-row">
          <input class="field" id="n-d2" type="number" value="${state.birth2.d}" />
          <input class="field" id="n-m2" type="number" value="${state.birth2.m}" />
          <input class="field" id="n-y2" type="number" value="${state.birth2.y}" />
        </div>
      </div>
      <div class="card card-elev" style="text-align:center;border-color:${scColor}">
        <div class="muted" style="font-size:12.5px">საერთო შეთავსებადობა</div>
        <div class="bold" style="font-size:36px;color:${scColor}">${rep.overall}%</div>
        <div class="bold" style="font-size:14.5px">${rep.verdict}</div>
      </div>
      ${rep.dims.map((dm) => {
        const c = dm.score >= 82 ? 'var(--green)' : dm.score >= 70 ? 'var(--gold)' : 'var(--coral)';
        return `<div class="card">
          <div class="row-between"><span class="bold" style="font-size:14px">${dm.titleKa}</span><span class="bold" style="color:${c}">${dm.score}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${dm.score}%;background:${c}"></div></div>
          <div class="muted" style="font-size:13px;margin-top:6px">${dm.summaryKa}</div>
        </div>`;
      }).join('')}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">გამოთვლა: ალექსანდროვის ფსიქომატრიცის წესებით (არ არის გადმოტანილი tragos.ru-ს ტექსტიდან)</div>
    `;
  } else {
    const dmData = await loadJson('destiny_matrix_ka.json');
    const isCompat = state.dmMode === 'compat';
    const dm = isCompat
      ? calcDestinyMatrixCompat(state.birth1.y, state.birth1.m, state.birth1.d, state.birth2.y, state.birth2.m, state.birth2.d)
      : calcDestinyMatrix(state.birth1.y, state.birth1.m, state.birth1.d, now);

    const blk = (lbl, txt, color = 'var(--gold-dim)') => txt
      ? `<div style="margin:6px 0"><div class="bold" style="font-size:12px;color:${color}">${lbl}</div><div class="prose" style="font-size:13px">${esc(txt)}</div></div>`
      : '';
    const collCard = (key, title, sub, inner) => {
      const open = !!state.dmOpenSections[key];
      return `<div class="card">
        <div class="row-between clickable" data-dm-sec="${key}">
          <div><div class="gold bold" style="font-size:14.5px">${esc(title)}</div><div class="muted" style="font-size:11.5px">${esc(sub)}</div></div>
          <span class="gold">${open ? '▴' : '▾'}</span>
        </div>
        ${open ? `<div style="margin-top:10px">${inner}</div>` : ''}
      </div>`;
    };

    const selId = state.dmSelectedNode;
    const selVal = dm.nodes[selId] ?? dm.E;
    const selArc = dmData.arcana[String(selVal)];
    const selZone = dmData.zones[selId];
    const tail = dmData.karmicTails[dm.karmicTailCode];
    const chakraById = Object.fromEntries((dmData.chakras || []).map((c) => [c.id, c]));

    const profiles2Html = (isCompat && profiles.length) ? `
      <div class="muted" style="font-size:11.5px;margin:2px 0 4px">მეორე პარტნიორი (პროფილიდან):</div>
      <div class="chips">${profiles.map((p) => {
        const [py, pm, pd] = p.birthDate.split('-');
        return `<span class="chip ${isProfile2Active(p) ? 'active' : ''}" data-pick2="${p.id}">${esc(p.name)} (${pd}.${pm}.${py})</span>`;
      }).join('')}</div>` : '';

    const tailInner = tail
      ? `${blk('წარსული გამოცდილება (ფესვი)', tail.pastLife)}${blk('გამოვლინება ამ ცხოვრებაში', tail.manifestation)}${blk('დამუშავება და გასაღები', tail.resolution, 'var(--green)')}`
      : `<div class="muted" style="font-size:12.5px;margin-bottom:6px">${isCompat
          ? `წყვილის კარმული კუდი (${dm.karmicTailCode}) შედგება სამი გაერთიანებული არკანისგან (26 კლასიკურ პირად პროგრამაში ზუსტი სახელწოდება არ გააჩნია).`
          : `კარმული კუდის (${dm.karmicTailCode}) არკანები:`}</div>` +
        [...new Set([dm.D2, dm.D1, dm.D])].map((n) => {
          const a = dmData.arcana[String(n)];
          return a ? blk(`${n} — ${a.title}`, a.karmic) : '';
        }).join('');

    const loveArc = dmData.arcana[String(dm.lovePoint)];
    const moneyArc = dmData.arcana[String(dm.moneyPoint)];
    const juncArc = dmData.arcana[String(dm.junction)];
    const channelInner = `
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:10px">
        ${[['D2','კარიბჭე',dm.D2],['lovePoint','♥ სიყვ.',dm.lovePoint],['junction','ბალანსი',dm.junction],['moneyPoint','$ ფული',dm.moneyPoint],['C2','შემოს.',dm.C2]].map(([id,lbl,num]) =>
          `<div class="matrix-cell clickable" data-dm-node="${id}" style="padding:7px 2px"><div class="gold bold" style="font-size:16px">${num}</div><div class="muted" style="font-size:9.5px">${lbl}</div></div>`
        ).join('')}
      </div>
      ${loveArc ? blk(`♥ სიყვარულის არხი (${dm.lovePoint} — ${loveArc.title})`, loveArc.love, 'var(--coral)') : ''}
      ${moneyArc ? blk(`$ ფულის არხი (${dm.moneyPoint} — ${moneyArc.title})`, moneyArc.money, 'var(--green)') : ''}
      ${(dm.junction !== dm.lovePoint && dm.junction !== dm.moneyPoint && juncArc) ? blk(`⚖ ბალანსის წერტილი (${dm.junction} — ${juncArc.title})`, juncArc.advice, 'var(--gold)') : ''}
    `;

    const lineageInner = `
      <div class="gold bold" style="font-size:12.5px;margin-bottom:4px">თანდაყოლილი ნიჭების ტრიადა (B • B1 • B2)</div>
      ${[['B', dm.B], ['B1', dm.B1], ['B2', dm.B2]].map(([id, num]) => {
        const a = dmData.arcana[String(num)];
        return a ? `<div class="clickable" data-dm-node="${id}" style="font-size:12.5px;padding:3px 0">• <b>${num} (${esc(a.title)}):</b> ${esc(a.talents)}</div>` : '';
      }).join('')}
      <div class="divider"></div>
      <div style="font-size:12px;color:var(--blue);font-weight:700">მამის ხაზი: ცა ${dm.F}-${dm.F1}-${dm.F2} • მიწა ${dm.H}-${dm.H1}-${dm.H2} (კოდი: ${dm.maleLineTriad.join('-')})</div>
      ${dmData.arcana[String(dm.maleLineTriad[2])] ? `<div class="muted" style="font-size:12px;margin:3px 0 8px">${esc(dmData.arcana[String(dm.maleLineTriad[2])].ancestral)}</div>` : ''}
      <div style="font-size:12px;color:var(--coral);font-weight:700">დედის ხაზი: ცა ${dm.G}-${dm.G1}-${dm.G2} • მიწა ${dm.I}-${dm.I1}-${dm.I2} (კოდი: ${dm.femaleLineTriad.join('-')})</div>
      ${dmData.arcana[String(dm.femaleLineTriad[2])] ? `<div class="muted" style="font-size:12px;margin-top:3px">${esc(dmData.arcana[String(dm.femaleLineTriad[2])].ancestral)}</div>` : ''}
    `;

    const purposeRows = [
      ['1. პირადი დანიშნულება (20–40 წ.)', `ცა: ${dm.skyPurpose} + მიწა: ${dm.earthPurpose}`, dm.personalPurpose],
      ['2. სოციალური დანიშნულება (40–60 წ.)', `მამაკაც.: ${dm.malePurpose} + ქალ.: ${dm.femalePurpose}`, dm.socialPurpose],
      ['3. სულიერი დანიშნულება (60+ წ.)', 'პირადი + სოციალური', dm.spiritualPurpose],
      ['4. პლანეტარული დანიშნულება', 'სოციალური + სულიერი', dm.planetaryPurpose]
    ].map(([t, f, v]) => {
      const a = dmData.arcana[String(v)];
      return `<div style="background:var(--surface-elev);border-radius:10px;padding:10px;margin-bottom:6px">
        <div class="row-between"><div><div class="bold" style="font-size:13px">${t}</div><div class="muted" style="font-size:11px">${f}</div></div><span class="gold bold" style="font-size:19px">${v}</span></div>
        ${a ? `<div class="muted" style="font-size:12px;margin-top:4px">${esc(a.title)} — ${esc(a.advice)}</div>` : ''}
      </div>`;
    }).join('');

    const chakrasInner = isCompat ? '' : `
      <div style="display:grid;grid-template-columns:1.8fr .7fr .7fr .7fr;font-size:11px;color:var(--muted);font-weight:700;padding:0 6px 6px">
        <span>ჩაკრა</span><span style="text-align:center">ფიზ.</span><span style="text-align:center">ენერგ.</span><span style="text-align:center">ემოც.</span>
      </div>
      ${dm.chakras.map((row) => {
        const ci = chakraById[row.id];
        const col = DM_CHAKRA_COLORS[row.id] || '#F2CE82';
        const open = state.dmSelectedChakra === row.id;
        const eArc = dmData.arcana[String(row.emotion)];
        return `<div class="clickable" data-dm-chk="${row.id}" style="background:${open ? 'rgba(9,14,28,0.75)' : 'var(--surface-elev)'};border-radius:8px;padding:7px 8px;margin-bottom:4px">
          <div style="display:grid;grid-template-columns:1.8fr .7fr .7fr .7fr;align-items:center;font-size:12.5px">
            <span class="row" style="gap:6px"><span class="dot" style="background:${col}"></span><b>${row.id}. ${esc(ci?.name || '')}</b></span>
            <span class="bold" style="text-align:center">${row.physics}</span>
            <span class="bold" style="text-align:center">${row.energy}</span>
            <span class="gold bold" style="text-align:center">${row.emotion}</span>
          </div>
          ${open && ci ? `<div style="margin-top:6px;font-size:12px">
            <div class="gold">ორგანოები: ${esc(ci.organs)}</div>
            <div style="margin-top:3px">${esc(ci.meaning)}</div>
            <div class="muted" style="font-size:11.5px;margin-top:3px">${esc(ci.imbalance)}</div>
            ${eArc ? `<div style="color:${col};font-size:11.5px;margin-top:4px">არკანი ${row.emotion} (${esc(eArc.title)}): ${esc(eArc.health)}</div>` : ''}
          </div>` : ''}
        </div>`;
      }).join('')}
      <div style="display:grid;grid-template-columns:1.8fr .7fr .7fr .7fr;align-items:center;background:rgba(242,206,130,0.14);border-radius:8px;padding:7px 8px;font-size:13px;font-weight:700;color:var(--gold)">
        <span>ჯამი (საერთო)</span><span style="text-align:center">${dm.physTotal}</span><span style="text-align:center">${dm.energyTotal}</span><span style="text-align:center">${dm.emotionTotal}</span>
      </div>
    `;

    const agesInner = isCompat ? '' : `
      ${dm.currentAgeYears !== null && dm.currentAgePoint ? `<div style="background:rgba(242,206,130,0.14);border:1px solid rgba(242,206,130,0.45);border-radius:10px;padding:10px;margin-bottom:8px">
        <div class="gold bold" style="font-size:13px">მიმდინარე პერიოდი (${dm.currentAgePoint.ageLabel}) — არკანი ${dm.currentAgePoint.arcana}</div>
        ${dmData.arcana[String(dm.currentAgePoint.arcana)] ? `<div style="font-size:12px;margin-top:3px"><b>${esc(dmData.arcana[String(dm.currentAgePoint.arcana)].title)}:</b> ${esc(dmData.arcana[String(dm.currentAgePoint.arcana)].plus)}</div>` : ''}
      </div>` : ''}
      ${dm.decades.map((dc) => {
        const cur = dm.currentAgeYears !== null && (dm.currentAgeYears % 80) >= dc.startAge && (dm.currentAgeYears % 80) < dc.endAge;
        return `<div style="background:${cur ? 'rgba(242,206,130,0.10)' : 'var(--surface-elev)'};border-radius:10px;padding:9px;margin-bottom:5px">
          <div class="row-between" style="font-size:12.5px"><b class="${cur ? 'gold' : ''}">${dc.startAge}–${dc.endAge} წელი</b><span class="muted" style="font-size:11.5px">${dc.startArcana} → ${dc.midArcana} → ${dc.endArcana}</span></div>
          <div style="font-size:11px;opacity:0.86;margin-top:4px">${dc.points.map((pt) => `${pt.ageLabel}: ${pt.arcana}`).join('  •  ')}</div>
        </div>`;
      }).join('')}
    `;

    body = `
      <div class="tabs" style="margin-bottom:10px">
        <button class="tab-btn ${!isCompat ? 'active' : ''}" data-dm-mode="personal">პირადი მატრიცა</button>
        <button class="tab-btn ${isCompat ? 'active' : ''}" data-dm-mode="compat">წყვილის თავსებადობა</button>
      </div>
      ${profilesHtml}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="bold" style="font-size:14.5px">${isCompat ? 'პირველი პარტნიორის თარიღი' : 'დაბადების თარიღი'}</span>
          ${!isCompat ? '<button class="chip active" id="btn-save-prof" style="padding:4px 9px">+ შენახვა</button>' : ''}
        </div>
        <div class="input-row">
          <input class="field" id="n-d1" type="number" min="1" max="31" value="${state.birth1.d}" placeholder="დღე" />
          <input class="field" id="n-m1" type="number" min="1" max="12" value="${state.birth1.m}" placeholder="თვე" />
          <input class="field" id="n-y1" type="number" min="1900" max="2046" value="${state.birth1.y}" placeholder="წელი" />
        </div>
      </div>
      ${isCompat ? `${profiles2Html}
        <div class="card">
          <div class="bold" style="font-size:14.5px;margin-bottom:8px">მეორე პარტნიორის თარიღი</div>
          <div class="input-row">
            <input class="field" id="n-d2" type="number" min="1" max="31" value="${state.birth2.d}" placeholder="დღე" />
            <input class="field" id="n-m2" type="number" min="1" max="12" value="${state.birth2.m}" placeholder="თვე" />
            <input class="field" id="n-y2" type="number" min="1900" max="2046" value="${state.birth2.y}" placeholder="წელი" />
          </div>
        </div>` : ''}

      <div class="card">
        <div class="row-between"><span class="gold bold" style="font-size:15px">${isCompat ? 'წყვილის ბედისწერის მატრიცა' : 'ბედისწერის მატრიცა'}</span><span class="muted" style="font-size:11.5px">შეეხეთ კვანძს</span></div>
        ${renderDestinyMatrixSvg(dm, selId)}
      </div>

      <div class="card card-elev" style="border-color:rgba(242,206,130,0.45)">
        <div class="row-between">
          <div>
            <div class="gold-dim bold" style="font-size:11.5px">${esc(selZone?.title || selId)}</div>
            <div class="gold bold" style="font-size:17px">${esc(selArc?.title || `არკანი ${selVal}`)}</div>
            ${selArc?.keywords ? `<div class="muted" style="font-size:12px">${esc(selArc.keywords)}</div>` : ''}
          </div>
          <div style="width:42px;height:42px;border-radius:50%;background:rgba(242,206,130,0.16);display:flex;align-items:center;justify-content:center;flex-shrink:0" class="gold bold">${selVal}</div>
        </div>
        ${selZone ? `<div style="font-size:13px;margin-top:8px">${esc(isCompat && selZone.compatDesc ? selZone.compatDesc : selZone.desc)}</div>` : ''}
        ${selArc ? `<div class="divider"></div>
          ${blk('+ პლუსში (ჰარმონიული გამოვლინება)', selArc.plus, 'var(--green)')}
          ${blk('− მინუსში (ბლოკი / ჩრდილი)', selArc.minus, 'var(--coral)')}
          ${state.dmFullArcana ? `<div style="margin-top:6px">
            ${blk('ნიჭები და ძალა', selArc.talents)}${blk('კომფორტის ზონა', selArc.comfort)}
            ${blk('სიყვარული და ურთიერთობა', selArc.love)}${blk('ფული და პროფესიები', selArc.money)}
            ${blk('კარმული ამოცანა', selArc.karmic)}${blk('საგვარეულო ამოცანა', selArc.ancestral)}
            ${blk('ჯანმრთელობა', selArc.health)}${blk('პრაქტიკული რჩევა', selArc.advice, 'var(--gold)')}
          </div>` : ''}
          <div class="gold bold clickable" id="btn-dm-full" style="text-align:center;font-size:12.5px;margin-top:8px">${state.dmFullArcana ? '▴ აკეცვა' : '▾ არკანის სრული განმარტება (ნიჭები, ფული, სიყვარული, რჩევა)'}</div>` : ''}
      </div>

      <div class="card">
        <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">მთავარი ენერგიები & შიდა ძალის კოდი</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:10px">
          ${[['A','პორტრეტი',dm.A],['B','ნიჭი',dm.B],['E','ცენტრი',dm.E],['C','ფული',dm.C],['D','კარმა',dm.D]].map(([id,lbl,num]) =>
            `<div class="matrix-cell clickable" data-dm-node="${id}" style="padding:8px 3px"><div class="gold bold" style="font-size:18px">${num}</div><div class="muted" style="font-size:10px">${lbl}</div></div>`
          ).join('')}
        </div>
        <div class="row-between" style="background:rgba(9,14,28,0.6);border-radius:10px;padding:9px 12px">
          <div><div class="bold" style="font-size:12.5px">საგვარეულო ძალა: ${dm.powerOfLineage}</div><div class="muted" style="font-size:11px">${esc(dmData.arcana[String(dm.powerOfLineage)]?.title || '')}</div></div>
          <span class="gold bold" style="font-size:13px">კოდი: ${dm.innerPowerCode.join('-')}</span>
        </div>
      </div>

      ${collCard('tail', `კარმული კუდი: ${dm.karmicTailCode}`, tail?.title || (isCompat ? 'წყვილის კარმული კვანძი' : '3-არკანიანი კარმული პროგრამა'), tailInner)}
      ${collCard('channel', 'ფულისა და სიყვარულის არხები', `სიყვარული: ${dm.lovePoint} • ბალანსი: ${dm.junction} • ფული: ${dm.moneyPoint}`, channelInner)}
      ${collCard('lineage', 'ნიჭები და საგვარეულო ხაზები', `ნიჭები: ${dm.B}-${dm.B1}-${dm.B2} • მამა: ${dm.maleLineTriad.join('-')} • დედა: ${dm.femaleLineTriad.join('-')}`, lineageInner)}
      ${collCard('purpose', 'დანიშნულებები (4 დონე)', `პირადი: ${dm.personalPurpose} • სოციალური: ${dm.socialPurpose} • სულიერი: ${dm.spiritualPurpose} • პლანეტ.: ${dm.planetaryPurpose}`, purposeRows)}
      ${!isCompat ? collCard('chakras', 'ჯანმრთელობის რუკა (7 ჩაკრა)', `ჯამი: ფიზიკა ${dm.physTotal} • ენერგია ${dm.energyTotal} • ემოციები ${dm.emotionTotal}`, chakrasInner) : ''}
      ${!isCompat ? collCard('ages', 'ასაკობრივი ენერგიები (0–80 წ.)', dm.currentAgeYears !== null && dm.currentAgePoint ? `ახლა (${Math.floor(dm.currentAgeYears)} წ.): არკანი ${dm.currentAgePoint.arcana}` : 'ასაკობრივი ციკლები', agesInner) : ''}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">ფორმულები: ნ. ლადინის 22 არკანის მეთოდი (beloesolnce.ru • matritsa-sudby.ru) • განმარტებები: gadalkindom.ru • beloesolnce.ru • matritsa-sudby.ru</div>
    `;
  }

  contentEl.innerHTML = `
    <div class="page-header">
      <div><h1 class="page-title">ნუმეროლოგია</h1><div class="subtitle">პითაგორა • ბედისწერის მატრიცა • შეთავსებადობა</div></div>
      <div class="row"><button class="giorgi-ask-chip" data-giorgi-ctx="numerology" title="ჰკითხე გიორგის">✨</button><button class="icon-btn" id="btn-num-pdf" title="PDF ექსპორტი">📄</button></div>
    </div>
    <div class="tabs">
      <button class="tab-btn ${state.numTab === 'personal' ? 'active' : ''}" data-nt="personal">პირადი</button>
      <button class="tab-btn ${state.numTab === 'compat' ? 'active' : ''}" data-nt="compat">შეთავსება</button>
      <button class="tab-btn ${state.numTab === 'matrix' ? 'active' : ''}" data-nt="matrix">ბედის მატრიცა</button>
    </div>
    ${body}
  `;

  document.getElementById('btn-num-pdf').onclick = async () => {
    const b1 = state.birth1;
    if (state.numTab === 'personal') {
      const p = calcNumerology(b1.y, b1.m, b1.d);
      const dw = calcDestinyWillGraph(b1.y, b1.m, b1.d, now);
      const cycles = calcPersonalCycles(b1, now);
      const bio = calcBiorhythms(b1, now);
      const lp = core.lifePath[p.lifePathKey];
      const psy = core.psychoTypes[p.psychoTypeId];
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `numerology_${b1.y}_${b1.m}_${b1.d}.pdf`,
        title: 'პითაგორას ნუმეროლოგია და ბედის გრაფიკი',
        subtitle: `დაბადების თარიღი: ${pad2(b1.d)}.${pad2(b1.m)}.${b1.y}`,
        svgMarkup: renderDestinyWillSvg(dw),
        sections: [
          { heading: 'პითაგორას კვადრატი', body: [1,2,3,4,5,6,7,8,9].map((d) => `${CELL_TITLES_KA[d]}: ${p.counts[d] ? String(d).repeat(p.counts[d]) : '—'}`).join(' | ') },
          { heading: 'ფსიქომატრიცის 8 ხაზი', body: p.lines.map((l) => `• ${l.titleKa}: ${l.strength} (${l.levelKa})`).join('\n') },
          { heading: 'პირადი ციკლები და ბიორიტმები', body: `პირადი წელი ${cycles.personalYear} (${cycles.yearThemeKa})\nპირადი თვე ${cycles.personalMonth} • პირადი დღე ${cycles.personalDay} (${cycles.dayThemeKa})\nბიორიტმები: ფიზიკური ${bio.today.physical}%, ემოციური ${bio.today.emotional}%, გონებრივი ${bio.today.intellectual}%\n${bio.summaryKa}` },
          ...(lp ? [{ heading: `ბედის რიცხვი: ${lp.title}`, body: lp.text }] : []),
          ...(psy ? [{ heading: `ფსიქოენერგეტიკა: ${psy.title}`, body: psy.text }] : [])
        ],
        footer: 'წყარო: tragos.ru/numerology • ალექსანდროვის ფსიქომატრიცა'
      }));
    } else if (state.numTab === 'compat') {
      const rep = calcCompatibility(b1, state.birth2);
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `numerology_compat_${b1.y}_${state.birth2.y}.pdf`,
        title: 'ნუმეროლოგიური შეთავსებადობა',
        subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y} ↔ ${pad2(state.birth2.d)}.${pad2(state.birth2.m)}.${state.birth2.y}`,
        sections: [
          { heading: 'საერთო შეფასება', body: `${rep.overall}% — ${rep.verdictKa}` },
          ...rep.dims.map((dm) => ({ heading: `${dm.titleKa} (${dm.score}%)`, body: dm.text }))
        ],
        footer: 'ალექსანდროვის ფსიქომატრიცის წესებით'
      }));
    } else {
      const dmData = await loadJson('destiny_matrix_ka.json');
      const isCompat = state.dmMode === 'compat';
      const dm = isCompat ? calcDestinyMatrixCompat(b1, state.birth2) : calcDestinyMatrix(b1, now);
      const tail = dmData.karmicTails[dm.karmicTailCode];
      const arcE = dmData.arcana[String(dm.E)];
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `destiny_matrix_${b1.y}_${b1.m}_${b1.d}.pdf`,
        title: isCompat ? 'წყვილის ბედისწერის მატრიცა' : 'ბედისწერის მატრიცა',
        subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y}`,
        svgMarkup: renderDestinyMatrixSvg(dm, state.dmSelectedNode || 'E'),
        sections: [
          { heading: `ცენტრალური არკანი (${dm.E}) და დანიშნულებები`, body: `პირადი: ${dm.personalPurpose} • სოციალური: ${dm.socialPurpose} • სულიერი: ${dm.spiritualPurpose}\n` + (arcE ? `${arcE.title}: ${arcE.plus}` : '') },
          { heading: `კარმული კუდი: ${dm.karmicTailCode}`, body: tail ? `${tail.title}\n${tail.pastLife}\n${tail.resolution}` : `კოდი: ${dm.karmicTailCode}` },
          { heading: `სიყვარული (${dm.lovePoint}) და ფული (${dm.moneyPoint})`, body: `${dmData.arcana[String(dm.lovePoint)]?.love || ''}\n\n${dmData.arcana[String(dm.moneyPoint)]?.money || ''}`.trim() }
        ],
        footer: 'ნ. ლადინის 22 არკანის ბედისწერის მატრიცა'
      }));
    }
  };

  contentEl.querySelectorAll('[data-nt]').forEach((b) => { b.onclick = () => { state.numTab = b.dataset.nt; render(); }; });
  contentEl.querySelectorAll('[data-cell]').forEach((el) => { el.onclick = () => { state.selCell = +el.dataset.cell; render(); }; });
  contentEl.querySelectorAll('[data-pick]').forEach((el) => {
    el.onclick = () => {
      const prof = profiles.find((pr) => pr.id === el.dataset.pick);
      if (prof) pickProfileAsActive(prof);
      render();
    };
  });
  contentEl.querySelectorAll('[data-pick2]').forEach((el) => {
    el.onclick = () => {
      const prof = profiles.find((pr) => pr.id === el.dataset.pick2);
      if (prof) {
        state.partner2ProfileId = prof.id;
        const [y, m, d] = prof.birthDate.split('-').map(Number);
        state.birth2 = { y, m, d };
      }
      render();
    };
  });
  contentEl.querySelectorAll('[data-def]').forEach((el) => { el.onclick = () => { Storage.setDefaultProfile(el.dataset.def); render(); }; });
  contentEl.querySelectorAll('[data-del]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.del;
      Storage.deleteProfile(id);
      if (state.activeProfileId === id) state.activeProfileId = null;
      if (state.partner2ProfileId === id) state.partner2ProfileId = null;
      render();
    };
  });
  contentEl.querySelectorAll('[data-dm-mode]').forEach((b) => { b.onclick = () => { state.dmMode = b.dataset.dmMode; render(); }; });
  contentEl.querySelectorAll('[data-dm-node]').forEach((el) => {
    el.onclick = () => { state.dmSelectedNode = el.dataset.dmNode; state.dmFullArcana = false; render(); };
  });
  contentEl.querySelectorAll('[data-dm-sec]').forEach((el) => {
    el.onclick = () => { const k = el.dataset.dmSec; state.dmOpenSections[k] = !state.dmOpenSections[k]; render(); };
  });
  contentEl.querySelectorAll('[data-dm-chk]').forEach((el) => {
    el.onclick = () => { const id = +el.dataset.dmChk; state.dmSelectedChakra = state.dmSelectedChakra === id ? null : id; render(); };
  });
  const dmFullBtn = document.getElementById('btn-dm-full');
  if (dmFullBtn) dmFullBtn.onclick = () => { state.dmFullArcana = !state.dmFullArcana; render(); };

  const bindDate = (prefix, targetKey) => {
    const dEl = document.getElementById(`${prefix}-d${targetKey === 'birth1' ? 1 : 2}`);
    const mEl = document.getElementById(`${prefix}-m${targetKey === 'birth1' ? 1 : 2}`);
    const yEl = document.getElementById(`${prefix}-y${targetKey === 'birth1' ? 1 : 2}`);
    if (!dEl) return;
    const onCh = () => {
      const parsed = parseDateInputs(dEl.value, mEl.value, yEl.value);
      if (parsed) {
        state[targetKey] = parsed;
        if (targetKey === 'birth1') { state.activeProfileId = null; persistActiveBirth(); }
        else state.partner2ProfileId = null;
        render();
      }
    };
    dEl.onchange = onCh; mEl.onchange = onCh; yEl.onchange = onCh;
  };
  bindDate('n', 'birth1');
  bindDate('n', 'birth2');

  const saveBtn = document.getElementById('btn-save-prof');
  if (saveBtn) saveBtn.onclick = () => openSaveProfileModal(state.birth1);
  const dwGuideBtn = document.getElementById('btn-dw-guide');
  if (dwGuideBtn) dwGuideBtn.onclick = () => { state.dwGuideOpen = !state.dwGuideOpen; render(); };
}

const NATAL_EL_COLORS = {
  fire: '#E68383',
  earth: '#5DD39E',
  air: '#F2CE82',
  water: '#7B93F5'
};

function renderNatalWheelSvg(chart) {
  const S = 360, cx = 180, cy = 180;
  const rOuter = 165, rZodIn = 133, rPl = 110, rAsp = 83;
  const ascLon = chart.houses[0]?.lonDeg ?? 0;
  const norm = (x) => ((x % 360) + 360) % 360;
  const sRad = (lon) => ((180 - norm(lon - ascLon)) * Math.PI) / 180;
  const pt = (lon, r) => {
    const a = sRad(lon);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };

  let segs = '';
  const elArr = ['fire', 'earth', 'air', 'water'];
  for (let s = 0; s < 12; s++) {
    const lon1 = s * 30, lon2 = lon1 + 30;
    const [ox1, oy1] = pt(lon1, rOuter), [ox2, oy2] = pt(lon2, rOuter);
    const [ix1, iy1] = pt(lon1, rZodIn), [ix2, iy2] = pt(lon2, rZodIn);
    const col = NATAL_EL_COLORS[elArr[s % 4]];
    segs += `<path d="M ${ox1.toFixed(1)} ${oy1.toFixed(1)} A ${rOuter} ${rOuter} 0 0 0 ${ox2.toFixed(1)} ${oy2.toFixed(1)} L ${ix2.toFixed(1)} ${iy2.toFixed(1)} A ${rZodIn} ${rZodIn} 0 0 1 ${ix1.toFixed(1)} ${iy1.toFixed(1)} Z" fill="${col}" fill-opacity="0.14" stroke="#263459" stroke-width="0.9" />`;
    const [mx, my] = pt(lon1 + 15, (rOuter + rZodIn) / 2);
    segs += `<text x="${mx.toFixed(1)}" y="${(my + 4.5).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="13">${ZODIAC_SYMBOLS[s]}</text>`;
  }

  let cusps = '';
  for (let i = 0; i < 12; i++) {
    const h = chart.houses[i], nh = chart.houses[(i + 1) % 12];
    const isAx = h.house === 1 || h.house === 4 || h.house === 7 || h.house === 10;
    const [x1, y1] = pt(h.lonDeg, rAsp), [x2, y2] = pt(h.lonDeg, rZodIn);
    cusps += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isAx ? 'rgba(242,206,130,0.75)' : 'rgba(38,52,89,0.85)'}" stroke-width="${isAx ? 1.8 : 0.9}" />`;
    const midLon = norm(h.lonDeg + norm(nh.lonDeg - h.lonDeg) / 2);
    const [hx, hy] = pt(midLon, rAsp - 11);
    cusps += `<text x="${hx.toFixed(1)}" y="${(hy + 3.2).toFixed(1)}" text-anchor="middle" fill="#99A7C9" font-size="9">${h.roman}</text>`;
  }

  const pMap = Object.fromEntries(chart.planets.map((p) => [p.id, p]));
  let asps = '';
  for (const asp of chart.aspects) {
    const p1 = pMap[asp.planet1Id], p2 = pMap[asp.planet2Id];
    if (!p1 || !p2) continue;
    const [x1, y1] = pt(p1.lonDeg, rAsp), [x2, y2] = pt(p2.lonDeg, rAsp);
    const col = asp.type.nature === 'harmonious' ? 'rgba(93,211,158,0.55)' : asp.type.nature === 'tense' ? 'rgba(230,131,131,0.55)' : 'rgba(242,206,130,0.65)';
    asps += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="1" />`;
  }

  const sorted = [...chart.planets].sort((a, b) => a.lonDeg - b.lonDeg);
  const disp = sorted.map((p) => p.lonDeg);
  for (let pass = 0; pass < 5; pass++) {
    for (let i = 0; i < sorted.length; i++) {
      const j = (i + 1) % sorted.length;
      const diff = norm(disp[j] - disp[i]);
      if (diff < 10.5) {
        const push = (10.5 - diff) / 2;
        disp[i] = norm(disp[i] - push);
        disp[j] = norm(disp[j] + push);
      }
    }
  }

  let glyphs = '';
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const [ex, ey] = pt(p.lonDeg, rZodIn), [dx, dy] = pt(disp[i], rPl);
    glyphs += `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${dx.toFixed(1)}" y2="${dy.toFixed(1)}" stroke="rgba(242,206,130,0.45)" stroke-width="0.8" />`;
    glyphs += `<text x="${dx.toFixed(1)}" y="${(dy + 4.5).toFixed(1)}" text-anchor="middle" fill="#F1F5FF" font-size="13.5" font-weight="700">${p.symbol}</text>`;
    if (p.isRetrograde && p.id !== 'northNode' && p.id !== 'southNode') {
      glyphs += `<text x="${(dx + 7).toFixed(1)}" y="${(dy + 5).toFixed(1)}" fill="#E68383" font-size="7.5">R</text>`;
    }
  }

  const [ax, ay] = pt(ascLon, rOuter + 8);
  const [mx, my] = pt(chart.houses[9]?.lonDeg ?? 0, rOuter + 8);
  return `<svg viewBox="0 0 ${S} ${S}" style="width:100%;max-width:380px;height:auto;display:block;margin:8px auto 0;user-select:none">
    ${segs}
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="none" stroke="#263459" stroke-width="1.4" />
    <circle cx="${cx}" cy="${cy}" r="${rZodIn}" fill="none" stroke="#263459" stroke-width="1.2" />
    <circle cx="${cx}" cy="${cy}" r="${rAsp}" fill="none" stroke="rgba(38,52,89,0.75)" stroke-width="1" />
    ${cusps}${asps}${glyphs}
    <text x="${ax.toFixed(1)}" y="${(ay + 3).toFixed(1)}" text-anchor="middle" fill="#F2CE82" font-size="8.5" font-weight="700">ASC</text>
    <text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle" fill="#F2CE82" font-size="8.5" font-weight="700">MC</text>
  </svg>`;
}

// ==================== 3. HOROSCOPES & LOVE CARDS TAB ====================
async function renderHoroscopes() {
  const now = getNowInCity(state.city);
  const profiles = Storage.getProfiles();
  let body = '';

  if (state.horoTopTab === 'five') {
    const [eastern, druid, mayan, runes, taro] = await Promise.all([
      loadJson('horo_eastern_ka.json'), loadJson('horo_druid_ka.json'),
      loadJson('horo_mayan_ka.json'), loadJson('horo_runes_ka.json'), loadJson('horo_taro_ka.json')
    ]);
    const res = calcHoroscopes(state.birth1.y, state.birth1.m, state.birth1.d);
    const entries = {
      eastern: {
        label: '🐉 აღმოსავლური',
        titleKa: 'აღმოსავლური ჰოროსკოპი',
        entry: res.easternIndex !== null ? eastern[res.easternIndex] : null,
        extra: res.easternIndex !== null ? `${EASTERN_SYMBOLS[res.easternIndex]} ${eastern[res.easternIndex]?.title} (${res.easternElementKa})` : '⚠ წყაროზე არ არის',
        error: res.easternErrorKa,
        source: 'წყარო: tragos.ru/horoscopes/eastern • სტიქია: კლასიკური 60-წლიანი ჩინური ციკლი'
      },
      druid: {
        label: '🌳 დრუიდები',
        titleKa: 'დრუიდების ჰოროსკოპი',
        entry: res.druidSlug !== null ? druid[res.druidSlug] : null,
        extra: res.druidSlug !== null ? druid[res.druidSlug]?.title : '⚠ წყაროზე არ არის (404)',
        error: res.druidErrorKa,
        source: 'წყარო: tragos.ru/horoscopes/druid'
      },
      mayan: {
        label: '☀ მაია',
        titleKa: 'მაიას ჰოროსკოპი',
        entry: res.mayanOffset !== null ? mayan[res.mayanOffset] : null,
        extra: res.mayanOffset !== null ? mayan[res.mayanOffset]?.title : '⚠ წყაროზე არ არის',
        error: res.mayanErrorKa,
        source: 'წყარო: tragos.ru/horoscopes/mayan'
      },
      runes: {
        label: `${res.runeSymbol || 'ᛟ'} რუნები`,
        titleKa: 'რუნების ჰოროსკოპი',
        entry: res.runeIndex !== null ? runes[res.runeIndex] : null,
        extra: res.runeIndex !== null ? `${res.runeSymbol} ${runes[res.runeIndex]?.title}` : '⚠ წყაროზე არ არის (404)',
        error: res.runeErrorKa,
        source: 'წყარო: tragos.ru/horoscopes/runes'
      },
      taro: {
        label: '🃏 ტარო',
        titleKa: 'ტაროს ჰოროსკოპი',
        entry: taro[res.taroIndex],
        extra: taro[res.taroIndex]?.title,
        error: null,
        source: 'წყარო: tragos.ru/horoscopes/taro'
      }
    };
    const active = entries[state.horoSys];

    body = `
      ${profiles.length ? `<div class="chips">${profiles.map((p) => `<button class="chip ${isProfile1Active(p) ? 'active' : ''}" data-hpick="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="bold" style="font-size:14px">დაბადების თარიღი</span>
          <button class="chip active" id="btn-h-save-prof" style="padding:4px 9px">+ შენახვა</button>
        </div>
        <div class="input-row">
          <input class="field" id="h-d1" type="number" value="${state.birth1.d}" />
          <input class="field" id="h-m1" type="number" value="${state.birth1.m}" />
          <input class="field" id="h-y1" type="number" value="${state.birth1.y}" />
        </div>
      </div>

      <div class="card card-elev">
        <div class="gold bold" style="font-size:14px;margin-bottom:8px">შენი 5 ნიშანი</div>
        ${Object.entries(entries).map(([k, v]) => {
          const isSel = state.horoSys === k;
          const isErr = !!v.error;
          const bg = (isSel && isErr) ? 'rgba(230,131,131,0.16)' : isSel ? 'rgba(242,206,130,0.16)' : 'var(--surface)';
          const brd = (isSel && isErr) ? 'var(--coral)' : isSel ? 'var(--gold)' : isErr ? 'rgba(230,131,131,0.45)' : 'var(--border)';
          const txtCls = isErr ? 'coral' : isSel ? 'gold' : '';
          return `
          <div class="row-between clickable" data-hsys="${k}" style="padding:8px 10px;border-radius:10px;margin-bottom:6px;background:${bg};border:1px solid ${brd}">
            <span class="muted" style="font-size:12.5px">${v.label}</span>
            <span class="${txtCls} bold" style="font-size:13px">${esc(v.extra)}</span>
          </div>`;
        }).join('')}
      </div>

      ${active?.error ? `
        <div class="card card-elev" style="border-color:rgba(230,131,131,0.65)">
          <div class="gold-dim bold" style="font-size:12px">${active.titleKa}</div>
          <div class="coral bold" style="font-size:17.5px;margin:3px 0 8px">⚠ წყაროს ხარვეზი — tragos.ru</div>
          <div class="prose">${esc(active.error)}</div>
          <div class="divider"></div>
          <a class="ext-link" href="https://tragos.ru/horoscopes/${state.horoSys}" target="_blank" rel="noopener">გახსნა: tragos.ru/horoscopes/${state.horoSys} ↗</a>
        </div>` : active?.entry ? `
        <div class="card">
          <div class="gold-dim bold" style="font-size:12px">${active.titleKa}</div>
          <div class="gold bold" style="font-size:18px;margin:3px 0 8px">${esc(active.extra)}</div>
          <div class="prose">${esc(active.entry.text)}</div>
          <div class="divider"></div>
          <div class="gold-dim" style="font-size:11.5px">${active.source}</div>
        </div>` : ''}
    `;
  } else if (state.horoTopTab === 'lovecards') {
    const cards = await loadJson('lovecards_ka.json');
    const bySv = Object.fromEntries(cards.map((c) => [c.sv, c]));
    const openCardModal = (sv) => {
      const c = bySv[sv];
      if (!c) return;
      openModal(`
        <div class="gold bold" style="font-size:18px">${esc(c.code)} — ${esc(c.title)}</div>
        ${c.subtitle ? `<div class="gold-dim bold" style="font-size:13px;margin:4px 0 8px">${esc(c.subtitle)}</div>` : ''}
        <div class="prose">${esc(c.text)}</div>
        <button class="btn-primary" style="margin-top:14px" id="m-close">დახურვა</button>
      `);
      document.getElementById('m-close').onclick = closeModal;
    };

    if (state.loveSubMode === 'personal') {
      const sp = calcLoveYearly(state.birth1, now);
      const bc = bySv[sp.birthSv], dc = bySv[sp.dailySv];
      body = `
        <div class="chips">
          <button class="chip active" data-lm="personal">პირადი & წელი</button>
          <button class="chip" data-lm="rel">ურთიერთობა</button>
        </div>
        <div class="grid-2" style="margin-bottom:12px">
          <div class="card card-elev clickable" data-lcard="${bc.sv}" style="text-align:center;margin:0">
            <div class="muted" style="font-size:11.5px">დაბადების ბარათი</div>
            <div class="bold" style="font-size:28px;color:${isRedSuit(bc.sv) ? 'var(--coral)' : 'var(--gold)'};margin:4px 0">${esc(bc.code)}</div>
            <div class="bold" style="font-size:13px">${esc(bc.title)}</div>
          </div>
          <div class="card card-elev clickable" data-lcard="${dc.sv}" style="text-align:center;margin:0">
            <div class="muted" style="font-size:11.5px">დღის ბარათი</div>
            <div class="bold" style="font-size:28px;color:${isRedSuit(dc.sv) ? 'var(--coral)' : 'var(--gold)'};margin:4px 0">${esc(dc.code)}</div>
            <div class="bold" style="font-size:13px">${esc(dc.title)}</div>
          </div>
        </div>
        <div class="card card-elev">
          <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">წლიური პროგნოზი (${sp.age} წლის ციკლი • 7 × 52 დღე)</div>
          ${sp.periods.map((pr) => {
            const pc = bySv[pr.cardSv];
            return `
              <div class="row clickable" data-lcard="${pr.cardSv}" style="padding:9px 10px;border-radius:11px;margin-bottom:6px;background:${pr.isCurrent ? 'rgba(242,206,130,0.16)' : 'var(--surface)'};border:1px solid ${pr.isCurrent ? 'var(--gold)' : 'var(--border)'}">
                <span class="bold" style="width:40px;font-size:17px;color:${isRedSuit(pr.cardSv) ? 'var(--coral)' : 'var(--gold)'}">${esc(pc?.code || '')}</span>
                <div class="col flex1">
                  <div class="bold ${pr.isCurrent ? 'gold' : ''}" style="font-size:13px">${pr.symbol} ${pr.nameKa} — ${esc(pc?.title || '')} ${pr.isCurrent ? '<span class="green" style="font-size:10.5px">ახლა</span>' : ''}</div>
                  <div class="muted" style="font-size:11.5px">${pr.startStr} – ${pr.endStr} • ${pr.themeKa}</div>
                </div>
              </div>`;
          }).join('')}
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:17px">${esc(bc.code)} — ${esc(bc.title)}</div>
          ${bc.subtitle ? `<div class="gold-dim bold" style="font-size:13px;margin:2px 0 8px">${esc(bc.subtitle)}</div>` : ''}
          <div class="prose">${esc(bc.text)}</div>
          <div class="divider"></div>
          <div class="gold-dim" style="font-size:11.5px">ბარათების ტექსტები: tragos.ru/lovecards • მატრიცა: Robert Camp / Olney Richmond</div>
        </div>
      `;
    } else {
      const rel = calcLoveRelationship(state.birth1, state.birth2);
      const c1 = bySv[rel.sv1], c2 = bySv[rel.sv2];
      body = `
        <div class="chips">
          <button class="chip" data-lm="personal">პირადი & წელი</button>
          <button class="chip active" data-lm="rel">ურთიერთობა</button>
        </div>
        <div class="card">
          <div class="bold" style="font-size:14px;margin-bottom:6px">მეორე ადამიანის თარიღი</div>
          <div class="input-row">
            <input class="field" id="l-d2" type="number" value="${state.birth2.d}" />
            <input class="field" id="l-m2" type="number" value="${state.birth2.m}" />
            <input class="field" id="l-y2" type="number" value="${state.birth2.y}" />
          </div>
        </div>
        <div class="grid-2" style="margin-bottom:12px">
          <div class="card card-elev clickable" data-lcard="${c1.sv}" style="text-align:center;margin:0">
            <div class="muted" style="font-size:11.5px">პირველი ბარათი</div>
            <div class="bold" style="font-size:28px;color:${isRedSuit(c1.sv) ? 'var(--coral)' : 'var(--gold)'}">${esc(c1.code)}</div>
            <div class="bold" style="font-size:13px">${esc(c1.title)}</div>
          </div>
          <div class="card card-elev clickable" data-lcard="${c2.sv}" style="text-align:center;margin:0">
            <div class="muted" style="font-size:11.5px">მეორე ბარათი</div>
            <div class="bold" style="font-size:28px;color:${isRedSuit(c2.sv) ? 'var(--coral)' : 'var(--gold)'}">${esc(c2.code)}</div>
            <div class="bold" style="font-size:13px">${esc(c2.title)}</div>
          </div>
        </div>
        <div class="card card-elev">
          <div class="row-between">
            <span class="gold bold" style="font-size:15px">${rel.symbol} ${rel.titleKa}</span>
            <span class="green bold" style="font-size:20px">${rel.score}%</span>
          </div>
          <div class="prose" style="margin-top:8px">${rel.text}</div>
          <div class="divider"></div>
          <div class="gold-dim" style="font-size:11.5px">ბარათების ტექსტები: tragos.ru/lovecards • ურთიერთობის შეფასება: Robert Camp-ის მატრიცული გამოთვლა</div>
        </div>
      `;
    }
    window.__openLoveCard = openCardModal;
  } else {
    const [ncData, fcData] = await Promise.all([
      loadJson('astro_seek_natal_ka.json'),
      loadJson('astro_seek_forecasts_ka.json')
    ]);
    const natalCity = CITIES.find((c) => c.id === state.natalCityId) || CITIES[0];
    const ch = calcNatalChart(state.birth1.y, state.birth1.m, state.birth1.d, state.natalTime.h, state.natalTime.min, natalCity, null, state.natalHouseSys, state.natalUnknownTime);
    const offLbl = formatOffsetLabel(ch.offsetHours);
    if (!state.transitDate) state.transitDate = { y: now.year, m: now.month, d: now.day };
    if (!state.solarYear) state.solarYear = now.year;

    const collCard = (key, title, sub, inner) => {
      const open = !!state.natalOpenSections[key];
      return `<div class="card">
        <div class="row-between clickable" data-nc-sec="${key}">
          <div><div class="gold bold" style="font-size:14.5px">${esc(title)}</div><div class="muted" style="font-size:11.5px">${esc(sub)}</div></div>
          <span class="gold">${open ? '▴' : '▾'}</span>
        </div>
        ${open ? `<div style="margin-top:10px">${inner}</div>` : ''}
      </div>`;
    };

    const hProfilesHtml = profiles.length
      ? `<div class="chips">${profiles.map((p) => `<button class="chip ${isProfile1Active(p) ? 'active' : ''}" data-hpick="${p.id}">${esc(p.name)}</button>`).join('')}</div>`
      : '';

    const modeChipsHtml = `
      <div class="chips" style="margin-bottom:8px">
        ${[['natal','ნატალური'],['transits','ტრანზიტები'],['forecasts','პროგნოზები'],['solar','დაბრუნებები'],['synastry','ურთიერთობა']].map(([k, lbl]) =>
          `<button class="chip ${state.natalMode === k ? 'active' : ''}" data-ncm="${k}">${lbl}</button>`
        ).join('')}
      </div>`;
    const advData = await loadJson('astro_seek_advanced_ka.json');
    const todayDateObj = { y: now.year, m: now.month, d: now.day };

    let modeBody = '';
    if (state.natalMode === 'natal') {
      const visiblePlanets = ch.unknownTime ? ch.planets.filter((p) => p.id !== 'fortune') : ch.planets;
      const planetsInner = visiblePlanets.map((p) => {
        const isSel = state.natalSelectedPlanet === p.id;
        const signName = `${ZODIAC_SYMBOLS[p.signIndex]} ${ZODIAC_KA[p.signIndex]}`;
        const houseLbl = ch.unknownTime ? '' : (p.nearNextHouse ? `${p.house} → ${p.nearNextHouse} სახლი` : `${p.house} სახლი`);
        const sk = p.id === 'southNode' ? 'northNode' : p.id;
        const ov = ncData.pointOverview?.[p.id];
        const signText = (p.id !== 'southNode' && p.id !== 'fortune') ? ncData.planetSigns?.[sk]?.[String(p.signIndex)] : '';
        const hText = (!ch.unknownTime && p.id !== 'southNode' && p.id !== 'fortune') ? ncData.planetHouses?.[sk]?.[String(p.house)] : '';
        const ho = (!ch.unknownTime && (p.id === 'southNode' || p.id === 'fortune')) ? ncData.housesOverview?.[String(p.house)] : null;
        return `<div class="clickable" data-nc-pl="${p.id}" style="background:${isSel ? 'rgba(9,14,28,0.78)' : 'var(--surface-elev)'};border-radius:10px;padding:9px 10px;margin-bottom:5px">
          <div class="row-between">
            <div class="row" style="gap:8px">
              <span class="gold" style="font-size:17px;width:22px;text-align:center">${p.symbol}</span>
              <div>
                <div class="bold" style="font-size:13.5px">${p.nameKa}${p.isRetrograde ? ' (R)' : ''}</div>
                <div class="muted" style="font-size:11.5px">${signName} ${p.formattedDeg}</div>
              </div>
            </div>
            ${houseLbl ? `<span class="bold ${isSel ? 'gold' : ''}" style="font-size:12px">${houseLbl}</span>` : ''}
          </div>
          ${isSel ? `<div class="divider"></div>
            ${ov ? `<div class="muted" style="font-size:12px;margin-bottom:6px">${esc(ov)}</div>` : ''}
            ${signText ? `<div class="gold bold" style="font-size:12.5px">${p.nameKa} ${ZODIAC_KA[p.signIndex]}-ში:</div><div class="prose" style="font-size:13px;margin:2px 0 8px">${esc(signText)}</div>` : ''}
            ${hText ? `<div class="gold bold" style="font-size:12.5px">${p.nameKa} ${p.house}-ე სახლში:</div><div class="prose" style="font-size:13px;margin-top:2px">${esc(hText)}</div>` : ''}
            ${!hText && ho ? `<div class="gold bold" style="font-size:12.5px">${esc(ho.title)}:</div><div style="font-size:12.5px;margin-top:2px">${esc(ho.desc)}</div>` : ''}
          ` : ''}
        </div>`;
      }).join('');

      const housesInner = ch.houses.map((h) => {
        const hm = ncData.housesOverview?.[String(h.house)];
        return `<div style="background:var(--surface-elev);border-radius:10px;padding:10px;margin-bottom:5px">
          <div class="row-between"><span class="gold bold" style="font-size:13px">${esc(hm?.title || `${h.roman} სახლი`)}</span><span style="font-size:12.5px">${ZODIAC_SYMBOLS[h.signIndex]} ${ZODIAC_KA[h.signIndex]} ${h.formattedDeg}</span></div>
          ${hm?.desc ? `<div class="muted" style="font-size:11.5px;margin-top:3px">${esc(hm.desc)}</div>` : ''}
        </div>`;
      }).join('');

      const aspectsInner = ch.aspects.length
        ? ch.aspects.map((a) => {
            const col = a.type.nature === 'harmonious' ? 'var(--green)' : a.type.nature === 'tense' ? 'var(--coral)' : 'var(--gold)';
            const m = ncData.natalAspects?.[a.lookupKey];
            const exp = state.natalAspSel === a.lookupKey;
            return `<div ${m ? `data-nc-asp="${a.lookupKey}" class="clickable"` : ''} style="background:var(--surface-elev);border-radius:8px;padding:7px 10px;margin-bottom:4px;font-size:12.5px">
              <div class="row-between">
                <span>${a.planet1Symbol} ${a.planet1NameKa} ${a.type.symbol} ${a.planet2Symbol} ${a.planet2NameKa}</span>
                <span class="bold" style="font-size:11.5px;color:${col}">${a.type.labelKa} ${a.formattedOrb}${a.isApplying ? ' ↗' : ''}${m ? ' ▾' : ''}</span>
              </div>
              ${exp && m ? `<div class="divider"></div><div class="prose" style="font-size:12.5px">${esc(m)}</div>` : ''}
            </div>`;
          }).join('')
        : '<div class="muted" style="font-size:13px">ამ კონფიგურაციაში ძირითადი ასპექტები არ ფიქსირდება.</div>';

      const elementsInner = `
        <div style="display:grid;grid-template-columns:1.35fr 1fr 1fr 1fr 1fr;font-size:10.5px;text-align:center;margin-bottom:5px">
          <span style="text-align:left;color:var(--muted)">ჯვარი</span>
          <span class="coral">🔥 ცეცხ.</span><span class="gold">💨 ჰაერ.</span><span style="color:var(--blue)">💧 წყალ.</span><span class="green">🌿 მიწა</span>
        </div>
        ${[['cardinal', 'კარდინალური'], ['fixed', 'ფიქსირებული'], ['mutable', 'მუტაბელური']].map(([k, lbl]) => `
          <div style="display:grid;grid-template-columns:1.35fr 1fr 1fr 1fr 1fr;align-items:center;background:var(--surface-elev);border-radius:8px;padding:6px 8px;margin-bottom:4px;font-size:12px;text-align:center">
            <span style="text-align:left">${lbl}</span>
            ${['fire', 'air', 'water', 'earth'].map((el) => {
              const c = ch.grid[k][el] || 0;
              return `<span class="${c > 0 ? 'bold' : 'muted'}">${c || '—'}</span>`;
            }).join('')}
          </div>`).join('')}
        <div class="gold bold" style="font-size:12.5px;margin:10px 0 4px">ტემპერამენტი ასაკობრივ პერიოდებში:</div>
        ${ch.ageTemperaments.map((st) => {
          const ti = ncData.temperaments?.[st.dominantId];
          return `<div style="background:var(--surface-elev);border-radius:8px;padding:7px 10px;margin-bottom:4px">
            <div class="row-between" style="font-size:12px"><b>${st.periodKa} (${st.planetsLabel})</b><b class="gold">${esc(ti?.title || st.dominantId)}</b></div>
            ${ti ? `<div class="muted" style="font-size:11.5px;margin-top:2px">${esc(ti.desc)}</div>` : ''}
          </div>`;
        }).join('')}
      `;

      const ascMeaning = ncData.ascendantSigns?.[String(ch.ascSignIndex)];
      modeBody = `
        <div class="card">
          <div class="row-between"><span class="gold bold" style="font-size:15px">ნატალური რუკის ბორბალი</span><span class="muted" style="font-size:11.5px">${esc(natalCity.nameKa)} • ${ch.unknownTime ? 'უცნობი დრო (12:00)' : `${pad2(ch.hour)}:${pad2(ch.minute)}`}</span></div>
          ${renderNatalWheelSvg(ch)}
        </div>
        <div class="card card-elev" style="border-color:rgba(242,206,130,0.4)">
          <div class="grid-2" style="gap:8px;margin-bottom:8px">
            <div class="card" style="margin:0;padding:9px"><div class="gold-dim bold" style="font-size:10.5px">☉ მზე</div><div class="bold" style="font-size:13px">${ZODIAC_SYMBOLS[ch.sunSignIndex]} ${ZODIAC_KA[ch.sunSignIndex]}</div></div>
            <div class="card" style="margin:0;padding:9px"><div class="gold-dim bold" style="font-size:10.5px">☽ მთვარე</div><div class="bold" style="font-size:13px">${ZODIAC_SYMBOLS[ch.moonSignIndex]} ${ZODIAC_KA[ch.moonSignIndex]}</div></div>
            ${!ch.unknownTime ? `
              <div class="card clickable" data-nc-sec="asc" style="margin:0;padding:9px"><div class="gold-dim bold" style="font-size:10.5px">ASC ასცენდენტი ▼</div><div class="bold" style="font-size:12.5px">${ZODIAC_SYMBOLS[ch.ascSignIndex]} ${ZODIAC_KA[ch.ascSignIndex]} ${ch.ascFormatted}</div></div>
              <div class="card" style="margin:0;padding:9px"><div class="gold-dim bold" style="font-size:10.5px">MC ზენიტი</div><div class="bold" style="font-size:12.5px">${ZODIAC_SYMBOLS[ch.mcSignIndex]} ${ZODIAC_KA[ch.mcSignIndex]} ${ch.mcFormatted}</div></div>
            ` : ''}
          </div>
          ${ch.unknownTime ? '<div class="muted" style="font-size:12px;margin-bottom:6px">დაბადების დრო უცნობია — ასცენდენტი, MC და 12 სახლი დაფარულია.</div>' : ''}
          ${!ch.unknownTime && state.natalOpenSections.asc && ascMeaning ? `<div class="prose" style="background:var(--bg);padding:9px;border-radius:10px;font-size:12.5px;margin-bottom:8px">${esc(ascMeaning)}</div>` : ''}
          <div class="muted" style="font-size:11.5px">სინთეზი: ${ZODIAC_SYMBOLS[ch.synthesisSignIndex]} ${ZODIAC_KA[ch.synthesisSignIndex]}${ch.unknownTime ? '' : ` • სახლები: ${ch.houseSystem}`}</div>
        </div>
        ${collCard('planets', `პლანეტები და წერტილები (${visiblePlanets.length} წერტილი)`, 'დააჭირეთ წერტილს სრული განმარტებისთვის', planetsInner)}
        ${!ch.unknownTime ? collCard('houses', `სახლების კუსპიდები (${ch.houseSystem}, I–XII)`, '12 ასტროლოგიური სახლი და ცხოვრების სფეროები', housesInner) : ''}
        ${collCard('aspects', `ასპექტები (${ch.aspects.length})`, 'დააჭირეთ ასპექტს Astro-Seek-ის განმარტებისთვის', aspectsInner)}
        ${collCard('elements', 'სტიქიები, ჯვრები და ტემპერამენტი', `ცეცხლი ${ch.elementTotals.fire} • ჰაერი ${ch.elementTotals.air} • წყალი ${ch.elementTotals.water} • მიწა ${ch.elementTotals.earth}`, elementsInner)}
        ${renderPatternsCardHtml(ch, advData, state.domModern ?? true, Boolean(state.clOpenPatterns))}
        ${renderClassicalCardHtml(ch, advData, Boolean(state.clModTree), Boolean(state.clOpenClassical))}
      `;
    } else if (state.natalMode === 'forecasts') {
      modeBody = renderForecastsTabHtml(ch, todayDateObj, natalCity, advData, state.forecastSubTab || 0);
    } else if (state.natalMode === 'transits') {
      const td = state.transitDate;
      const tr = calcTransits(ch, td.y, td.m, td.d, 12, 0, natalCity);
      const trSubTabs = `
        <div class="chips" style="margin-bottom:8px">
          <button class="chip ${state.transitSubTab === 'day' ? 'active' : ''}" data-tsub="day">დღის</button>
          <button class="chip ${state.transitSubTab === 'month' ? 'active' : ''}" data-tsub="month">თვის კალენდარი</button>
          <button class="chip ${state.transitSubTab === 'lunations' ? 'active' : ''}" data-tsub="lunations">ლუნაციები და ჩრდილი</button>
        </div>`;
      if (state.transitSubTab === 'lunations') {
        modeBody = `${trSubTabs}${renderLunationsShadowHtml(ch, todayDateObj, natalCity, advData)}`;
      } else if (state.transitSubTab === 'month') {
        const hits = calcMonthlyTransits(ch, td.y, td.m, natalCity);
        modeBody = `
          ${trSubTabs}
          <div class="card card-elev">
            <div class="row-between">
              <button class="icon-btn" id="tm-prev">‹</button>
              <div class="gold bold" style="font-size:15px">${MONTHS_KA[td.m - 1]} ${td.y}</div>
              <button class="icon-btn" id="tm-next">›</button>
            </div>
            <div class="muted" style="font-size:11.5px;margin-top:4px;text-align:center">ზუსტი ტრანზიტული ასპექტები ნატალურ პლანეტებთან (ორბისი ≤ 1°15′)</div>
          </div>
          <div class="card">
            <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">თვის პიკური ტრანზიტები (${hits.length})</div>
            ${hits.length ? hits.map((h) => {
              const a = h.aspect;
              const col = a.type.nature === 'harmonious' ? 'var(--green)' : a.type.nature === 'tense' ? 'var(--coral)' : 'var(--gold)';
              return `<div class="row-between" style="background:var(--surface-elev);border-radius:8px;padding:7px 10px;margin-bottom:4px;font-size:12px">
                <div>
                  <span class="gold bold">${pad2(h.d)}.${pad2(h.m)}</span> •
                  <span>${a.planet1Symbol} ${a.planet1NameKa} ${a.type.symbol} Nat. ${a.planet2Symbol} ${a.planet2NameKa}</span>
                </div>
                <span class="bold" style="color:${col}">${a.type.labelKa} ${a.formattedOrb}</span>
              </div>`;
            }).join('') : '<div class="muted" style="font-size:13px">ამ თვეში ზუსტი პიკური ტრანზიტი არ ფიქსირდება.</div>'}
          </div>
        `;
      } else {
        modeBody = `
          ${trSubTabs}
          <div class="card card-elev">
            <div class="gold bold" style="font-size:14px;margin-bottom:8px">ტრანზიტის თარიღი</div>
            <div class="input-row">
              <input class="field" id="tr-d" type="number" min="1" max="31" value="${td.d}" />
              <input class="field" id="tr-m" type="number" min="1" max="12" value="${td.m}" />
              <input class="field" id="tr-y" type="number" min="1900" max="2046" value="${td.y}" />
            </div>
          </div>
          <div class="card">
            <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">${ch.unknownTime ? 'ტრანზიტული პლანეტები ნიშნებში' : 'ტრანზიტული პლანეტები ნატალურ სახლებში'}</div>
            ${tr.transitingPlanets.map((tp) => {
              const isSel = state.transitSel === tp.id;
              const tm = !ch.unknownTime ? fcData.transitHouses?.[tp.id]?.[String(tp.natalHouse)] : '';
              return `<div class="${tm ? 'clickable' : ''}" data-tr-pl="${tp.id}" style="background:var(--surface-elev);border-radius:10px;padding:9px 10px;margin-bottom:5px">
                <div class="row-between">
                  <span class="bold" style="font-size:13px">${tp.symbol} ${tp.nameKa}${tp.isRetrograde ? ' (R)' : ''} — ${ZODIAC_SYMBOLS[tp.signIndex]} ${ZODIAC_KA[tp.signIndex]} ${tp.formattedDeg}</span>
                  ${!ch.unknownTime ? `<span class="gold bold" style="font-size:12px">${tp.natalHouse} სახლი</span>` : ''}
                </div>
                ${isSel && tm ? `<div class="divider"></div><div class="prose" style="font-size:12.5px">${esc(tm)}</div>` : ''}
              </div>`;
            }).join('')}
          </div>
          <div class="card">
            <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">აქტიური ტრანზიტული ასპექტები (${tr.aspects.length})</div>
            ${tr.aspects.length ? tr.aspects.map((a) => {
              const col = a.type.nature === 'harmonious' ? 'var(--green)' : a.type.nature === 'tense' ? 'var(--coral)' : 'var(--gold)';
              return `<div class="row-between" style="background:var(--surface-elev);border-radius:8px;padding:7px 10px;margin-bottom:4px;font-size:12px">
                <span>${a.planet1Symbol} ${a.planet1NameKa} ${a.type.symbol} ნატ. ${a.planet2Symbol} ${a.planet2NameKa}</span>
                <span class="bold" style="color:${col}">${a.type.labelKa} ${a.formattedOrb}</span>
              </div>`;
            }).join('') : '<div class="muted" style="font-size:13px">მკაცრ ორბისში ტრანზიტული ასპექტები არ ფიქსირდება.</div>'}
          </div>
        `;
      }
    } else if (state.natalMode === 'solar') {
      const rSub = state.returnSubTab || 0;
      const rChips = `<div class="chips" style="margin-bottom:8px">
        ${[[0,'სოლარი'],[1,'სატურნის დაბრუნება'],[2,'მთვარის დაბრუნება']].map(([i, l]) => `<button class="chip ${rSub === i ? 'active' : ''}" data-rsub="${i}">${l}</button>`).join('')}
      </div>`;
      if (rSub !== 0) {
        modeBody = `${rChips}${renderExtraReturnHtml(ch, todayDateObj, natalCity, advData, rSub, renderNatalWheelSvg)}`;
      } else {
      const sr = calcSolarReturn(ch, state.solarYear, natalCity);
      const sc = sr.chart;
      const sAsc = ncData.ascendantSigns?.[String(sc.ascSignIndex)];
      modeBody = `
        ${rChips}
        <div class="card card-elev">
          <div class="gold bold" style="font-size:14px;margin-bottom:8px">სოლარული დაბრუნების წელი (Solar Return)</div>
          <div class="chips">${[now.year - 1, now.year, now.year + 1, now.year + 2].map((yr) =>
            `<button class="chip ${state.solarYear === yr ? 'active' : ''}" data-sry="${yr}">${yr}</button>`
          ).join('')}</div>
          ${fcData.solarReturnOverview ? `<div class="muted" style="font-size:12px;margin-top:4px">${esc(fcData.solarReturnOverview)}</div>` : ''}
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:14px">ზუსტი დაბრუნება: ${pad2(sr.exactDate.d)}.${pad2(sr.exactDate.m)}.${sr.exactDate.y} • ${pad2(sr.exactHour)}:${pad2(sr.exactMinute)} (${esc(natalCity.nameKa)})</div>
          <div style="font-size:13px;margin:6px 0">ASC: ${ZODIAC_SYMBOLS[sc.ascSignIndex]} ${ZODIAC_KA[sc.ascSignIndex]} ${sc.ascFormatted} • MC: ${ZODIAC_SYMBOLS[sc.mcSignIndex]} ${ZODIAC_KA[sc.mcSignIndex]}</div>
          ${sAsc ? `<div class="prose" style="font-size:12.5px;margin-top:4px">${esc(sAsc)}</div>` : ''}
        </div>
        <div class="card">
          ${renderNatalWheelSvg(sc)}
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:14px;margin-bottom:6px">სოლარული პლანეტები</div>
          ${sc.planets.slice(0, 10).map((p) => `<div class="row-between" style="padding:4px 0;font-size:12.5px"><span>${p.symbol} ${p.nameKa} — ${ZODIAC_SYMBOLS[p.signIndex]} ${ZODIAC_KA[p.signIndex]} ${p.formattedDeg}</span><span class="gold bold">${p.house} სახლი</span></div>`).join('')}
        </div>
      `;
      }
    } else {
      const relSub = state.relSubTab || 0;
      const relChips = `<div class="chips" style="margin-bottom:8px">
        ${[[0,'სინასტრია'],[1,'კომპოზიტი'],[2,'დევისონი']].map(([i, l]) => `<button class="chip ${relSub === i ? 'active' : ''}" data-relsub="${i}">${l}</button>`).join('')}
      </div>`;
      const p2City = CITIES.find((c) => c.id === state.partner2CityId) || CITIES[0];
      const p2Ch = calcNatalChart(state.birth2.y, state.birth2.m, state.birth2.d, state.partner2Time.h, state.partner2Time.min, p2City);
      const sy = calcSynastry(ch, p2Ch);
      modeBody = `
        ${relChips}
        <div class="card">
          <div class="gold bold" style="font-size:14px;margin-bottom:6px">მეორე პირი — პარტნიორი</div>
          ${profiles.length ? `<div class="chips">${profiles.map((p) => `<button class="chip ${isProfile2Active(p) ? 'active' : ''}" data-p2pick="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
          <div class="input-row" style="margin-bottom:8px">
            <input class="field" id="s2-d" type="number" min="1" max="31" value="${state.birth2.d}" />
            <input class="field" id="s2-m" type="number" min="1" max="12" value="${state.birth2.m}" />
            <input class="field" id="s2-y" type="number" min="1900" max="2046" value="${state.birth2.y}" />
          </div>
          <div style="display:grid;grid-template-columns:0.8fr 0.8fr 1.6fr;gap:8px;align-items:center">
            <input class="field" id="s2-hr" type="number" min="0" max="23" value="${state.partner2Time.h}" />
            <input class="field" id="s2-mn" type="number" min="0" max="59" value="${state.partner2Time.min}" />
            <button class="city-pill" id="btn-s2-city" style="height:40px;width:100%;text-align:left">📍 ${esc(p2City.nameKa)}</button>
          </div>
        </div>
        ${relSub !== 0 ? renderCompositeDavisonHtml(ch, p2Ch, state.natalHouseSystem || 'Placidus', advData, relSub === 2, renderNatalWheelSvg) : `
        <div class="card card-elev">
          <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">სინასტრიული შეჯამება</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center">
            <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">☌ შეერთება</div><div class="gold bold" style="font-size:18px">${sy.conjunctionCount}</div></div>
            <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">△ ჰარმონია</div><div class="green bold" style="font-size:18px">${sy.harmoniousCount}</div></div>
            <div class="card" style="margin:0;padding:8px"><div class="muted" style="font-size:10.5px">□ დაძაბულ.</div><div class="coral bold" style="font-size:18px">${sy.tenseCount}</div></div>
          </div>
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">სინასტრიული ასპექტები (${sy.aspects.length})</div>
          ${sy.aspects.map((a) => {
            const col = a.type.nature === 'harmonious' ? 'var(--green)' : a.type.nature === 'tense' ? 'var(--coral)' : 'var(--gold)';
            const fk = `${a.planet1Id}_${a.type.keySlug}_${a.planet2Id}`;
            const rk = `${a.planet2Id}_${a.type.keySlug}_${a.planet1Id}`;
            const m = fcData.synastryAspects?.[fk] || fcData.synastryAspects?.[rk]
              || (a.type.keySlug === 'sextile' ? 'ჰარმონიული ასპექტი (60°) — astro-seek.com-ზე სექსტილის ცალკე ტექსტური აღწერა არ იძებნება.' : null);
            const exp = state.synAspSel === fk;
            return `<div ${m ? `data-syn-asp="${fk}" class="clickable"` : ''} style="background:var(--surface-elev);border-radius:8px;padding:7px 10px;margin-bottom:4px;font-size:12px">
              <div class="row-between">
                <span>A ${a.planet1Symbol} ${a.planet1NameKa} ${a.type.symbol} B ${a.planet2Symbol} ${a.planet2NameKa}</span>
                <span class="bold" style="color:${col}">${a.type.labelKa} ${a.formattedOrb}${m ? ' ▾' : ''}</span>
              </div>
              ${exp && m ? `<div class="divider"></div><div class="prose" style="font-size:12.5px">${esc(m)}</div>` : ''}
            </div>`;
          }).join('')}
        </div>
        <div class="card">
          <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">პარტნიორის პლანეტები თქვენს სახლებში</div>
          ${sy.overlays.map((ov) => `<div class="row-between" style="padding:4px 0;font-size:12.5px"><span>${ov.partner2Symbol} ${ov.partner2NameKa} (${ZODIAC_SYMBOLS[ov.signIndex]} ${ov.formattedDeg})</span><span class="gold bold">→ ${ov.inPartner1House} სახლი</span></div>`).join('')}
        </div>`}
      `;
    }

    body = `
      ${modeChipsHtml}
      ${hProfilesHtml}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="bold" style="font-size:14.5px">${state.natalMode === 'synastry' ? 'პირველი პირი — დაბადების მონაცემები' : 'დაბადების მონაცემები'}</span>
          <button class="chip active" id="btn-h-save-prof" style="padding:4px 9px">+ შენახვა</button>
        </div>
        <div class="input-row" style="margin-bottom:8px">
          <input class="field" id="h-d1" type="number" min="1" max="31" value="${state.birth1.d}" placeholder="დღე" />
          <input class="field" id="h-m1" type="number" min="1" max="12" value="${state.birth1.m}" placeholder="თვე" />
          <input class="field" id="h-y1" type="number" min="1900" max="2046" value="${state.birth1.y}" placeholder="წელი" />
        </div>
        <div style="display:grid;grid-template-columns:0.8fr 0.8fr 1.6fr;gap:8px;align-items:center">
          <input class="field" id="nc-hr" type="number" min="0" max="23" value="${state.natalTime.h}" ${state.natalUnknownTime ? 'disabled style="opacity:0.45"' : ''} placeholder="სთ" />
          <input class="field" id="nc-mn" type="number" min="0" max="59" value="${state.natalTime.min}" ${state.natalUnknownTime ? 'disabled style="opacity:0.45"' : ''} placeholder="წთ" />
          <button class="city-pill" id="btn-nc-city" style="height:40px;width:100%;text-align:left">📍 ${esc(natalCity.nameKa)} • ${offLbl}</button>
        </div>
        <label class="row" style="gap:8px;margin-top:9px;font-size:12.5px;cursor:pointer">
          <input type="checkbox" id="nc-unk" ${state.natalUnknownTime ? 'checked' : ''} />
          <span>დაბადების დრო უცნობია (სახლები და ASC იმალება)</span>
        </label>
        ${!state.natalUnknownTime ? `
          <div class="chips" style="margin-top:8px;margin-bottom:0">
            ${['Placidus', 'Whole Sign', 'Equal House'].map((hs) =>
              `<button class="chip ${state.natalHouseSys === hs ? 'active' : ''}" data-nhsys="${hs}" style="padding:4px 9px;font-size:11px">${hs}</button>`
            ).join('')}
          </div>
        ` : ''}
      </div>
      ${modeBody}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">განმარტებები: astro-seek.com • ეფემერიდები: JPL J2000 / NASA SBDB (ქირონი)${ch.unknownTime ? ' • დრო უცნობია' : ` • ${ch.houseSystem}`}</div>
    `;
  }

  contentEl.innerHTML = `
    <div class="page-header">
      <div><h1 class="page-title">ჰოროსკოპი და ბარათები</h1><div class="subtitle">5 ჰოროსკოპი • ბედის ბარათები • ნატალური რუკა</div></div>
      <div class="row"><button class="giorgi-ask-chip" data-giorgi-ctx="horoscopes" title="ჰკითხე გიორგის">✨</button><button class="icon-btn" id="btn-horo-pdf" title="PDF ექსპორტი">📄</button></div>
    </div>
    <div class="tabs">
      <button class="tab-btn ${state.horoTopTab === 'five' ? 'active' : ''}" data-ht="five" style="font-size:12px">5 ჰოროსკოპი</button>
      <button class="tab-btn ${state.horoTopTab === 'lovecards' ? 'active' : ''}" data-ht="lovecards" style="font-size:12px">ბედის ბარათები</button>
      <button class="tab-btn ${state.horoTopTab === 'natal' ? 'active' : ''}" data-ht="natal" style="font-size:12px">ნატალური რუკა</button>
    </div>
    ${body}
  `;

  document.getElementById('btn-horo-pdf').onclick = async () => {
    const b1 = state.birth1;
    if (state.horoTopTab === 'five') {
      const [eastern, druid, mayan, runes, taro] = await Promise.all([
        loadJson('horo_eastern_ka.json'), loadJson('horo_druid_ka.json'),
        loadJson('horo_mayan_ka.json'), loadJson('horo_runes_ka.json'), loadJson('horo_taro_ka.json')
      ]);
      const r = calcHoroscopes(b1.y, b1.m, b1.d);
      openPdfExportModal(openModal, closeModal, () => ({
        fileName: `horoscopes_${b1.y}_${b1.m}_${b1.d}.pdf`,
        title: `5 ჰოროსკოპი — ${pad2(b1.d)}.${pad2(b1.m)}.${b1.y}`,
        subtitle: 'აღმოსავლური • დრუიდები • მაია • რუნები • ტარო',
        sections: [
          { heading: '🐉 აღმოსავლური', body: r.easternErrorKa || `${eastern[r.easternIndex]?.title || ''}\n\n${eastern[r.easternIndex]?.text || ''}` },
          { heading: '🌳 დრუიდები', body: r.druidErrorKa || `${druid[r.druidSlug]?.title || ''}\n\n${druid[r.druidSlug]?.text || ''}` },
          { heading: '☀ მაია', body: r.mayanErrorKa || `${mayan[r.mayanOffset]?.title || ''}\n\n${mayan[r.mayanOffset]?.text || ''}` },
          { heading: 'ᛟ რუნები', body: r.runeErrorKa || `${runes[r.runeIndex]?.title || ''}\n\n${runes[r.runeIndex]?.text || ''}` },
          { heading: '🃏 ტარო', body: `${taro[r.taroIndex]?.title || ''}\n\n${taro[r.taroIndex]?.text || ''}` }
        ],
        footer: 'წყარო: tragos.ru/horoscopes • მთვარის კალენდარი'
      }));
    } else if (state.horoTopTab === 'lovecards') {
      const cards = await loadJson('lovecards_ka.json');
      const bySv = Object.fromEntries(cards.map((c) => [c.sv, c]));
      openPdfExportModal(openModal, closeModal, () => {
        if (state.loveSubMode === 'personal') {
          const sp = calcLoveYearly(b1, now);
          const bc = bySv[sp.birthSv], dc = bySv[sp.dailySv];
          return {
            fileName: `lovecards_${b1.y}_${b1.m}_${b1.d}.pdf`,
            title: 'ბედის და სიყვარულის ბარათები',
            subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y}`,
            sections: [
              { heading: `დაბადების ბარათი: ${bc.code} — ${bc.title}`, body: bc.text },
              { heading: `დღის ბარათი: ${dc.code} — ${dc.title}`, body: dc.text },
              { heading: 'წლის 52-დღიანი პერიოდები', body: sp.periods.map((pr) => `• ${pr.nameKa} (${pr.startStr}–${pr.endStr}): ${bySv[pr.cardSv]?.code || ''} ${bySv[pr.cardSv]?.title || ''}`).join('\n') }
            ],
            footer: 'წყარო: tragos.ru/lovecards • Robert Camp'
          };
        }
        const rel = calcLoveRelationship(b1, state.birth2);
        const c1 = bySv[rel.sv1], c2 = bySv[rel.sv2];
        return {
          fileName: `lovecards_rel_${b1.y}.pdf`,
          title: `ურთიერთობის ბარათები (${rel.score}%)`,
          subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y} ↔ ${pad2(state.birth2.d)}.${pad2(state.birth2.m)}.${state.birth2.y}`,
          sections: [{ heading: `${rel.titleKa} (${c1.code} ↔ ${c2.code})`, body: rel.text }],
          footer: 'წყარო: tragos.ru/lovecards • Robert Camp'
        };
      });
    } else {
      const [ncData, fcData] = await Promise.all([
        loadJson('astro_seek_natal_ka.json'),
        loadJson('astro_seek_forecasts_ka.json')
      ]);
      const natalCity = CITIES.find((c) => c.id === state.natalCityId) || CITIES[0];
      const ch = calcNatalChart(b1.y, b1.m, b1.d, state.natalTime.h, state.natalTime.min, natalCity, null, state.natalHouseSys, state.natalUnknownTime);
      openPdfExportModal(openModal, closeModal, () => {
        if (state.natalMode === 'natal') {
          const visPl = ch.unknownTime ? ch.planets.filter((p) => p.id !== 'fortune') : ch.planets;
          return {
            fileName: `natal_${b1.y}_${b1.m}_${b1.d}.pdf`,
            title: 'ნატალური რუკა (Astro-Seek)',
            subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y} ${ch.unknownTime ? '(უცნობი დრო)' : `${pad2(ch.hour)}:${pad2(ch.minute)}`} (${natalCity.nameKa})`,
            svgMarkup: renderNatalWheelSvg(ch),
            sections: [
              { heading: 'ძირითადი პოზიციები', body: `☉ მზე: ${ZODIAC_KA[ch.sunSignIndex]}\n☽ მთვარე: ${ZODIAC_KA[ch.moonSignIndex]}` + (ch.unknownTime ? '' : `\nASC: ${ZODIAC_KA[ch.ascSignIndex]} ${ch.ascFormatted}\nMC: ${ZODIAC_KA[ch.mcSignIndex]} ${ch.mcFormatted}\nსახლები: ${ch.houseSystem}`) },
              ...(!ch.unknownTime && ncData.ascendantSigns?.[String(ch.ascSignIndex)] ? [{ heading: `ასცენდენტი ${ZODIAC_KA[ch.ascSignIndex]}-ში`, body: ncData.ascendantSigns[String(ch.ascSignIndex)] }] : []),
              ...visPl.map((p) => {
                const sk = p.id === 'southNode' ? 'northNode' : p.id;
                const st = (p.id !== 'southNode' && p.id !== 'fortune') ? ncData.planetSigns?.[sk]?.[String(p.signIndex)] : '';
                const ht = (!ch.unknownTime && p.id !== 'southNode' && p.id !== 'fortune') ? ncData.planetHouses?.[sk]?.[String(p.house)] : '';
                return { heading: `${p.symbol} ${p.nameKa} (${ZODIAC_KA[p.signIndex]} ${p.formattedDeg}${ch.unknownTime ? '' : `, ${p.house} სახლი`})`, body: [st, ht].filter(Boolean).join('\n\n') };
              })
            ],
            footer: `წყარო: astro-seek.com • ${ch.unknownTime ? 'JPL J2000' : `${ch.houseSystem} / JPL J2000`}`
          };
        }
        if (state.natalMode === 'transits') {
          const td = state.transitDate || { y: now.year, m: now.month, d: now.day };
          if (state.transitSubTab === 'month') {
            const hits = calcMonthlyTransits(ch, td.y, td.m, natalCity);
            return {
              fileName: `transits_month_${td.y}_${td.m}.pdf`,
              title: `თვის პიკური ტრანზიტები — ${MONTHS_KA[td.m - 1]} ${td.y}`,
              subtitle: `დაბადება: ${pad2(b1.d)}.${pad2(b1.m)}.${b1.y}`,
              sections: [{ heading: 'ზუსტი ტრანზიტული ასპექტები', body: hits.map((h) => `• ${pad2(h.d)}.${pad2(h.m)}: ${h.aspect.planet1NameKa} ${h.aspect.type.labelKa} Nat. ${h.aspect.planet2NameKa} (${h.aspect.formattedOrb})`).join('\n') || '—' }],
              footer: 'წყარო: astro-seek.com • მთვარის კალენდარი'
            };
          }
          const tr = calcTransits(ch, td.y, td.m, td.d, 12, 0, natalCity);
          return {
            fileName: `transits_${td.y}_${td.m}_${td.d}.pdf`,
            title: 'ასტროლოგიური ტრანზიტები',
            subtitle: `თარიღი: ${pad2(td.d)}.${pad2(td.m)}.${td.y}`,
            sections: [
              { heading: ch.unknownTime ? 'ტრანზიტული პლანეტები' : 'ტრანზიტული პლანეტები სახლებში', body: tr.transitingPlanets.map((tp) => `• ${tp.nameKa} (${ZODIAC_KA[tp.signIndex]} ${tp.formattedDeg})${ch.unknownTime ? '' : ` → ${tp.natalHouse} სახლი\n${fcData.transitHouses?.[tp.id]?.[String(tp.natalHouse)] || ''}`}`).join('\n\n') },
              { heading: 'აქტიური ასპექტები', body: tr.aspects.map((a) => `• ${a.planet1NameKa} ${a.type.labelKa} ნატ. ${a.planet2NameKa} (${a.formattedOrb})`).join('\n') }
            ],
            footer: 'წყარო: astro-seek.com • მთვარის კალენდარი'
          };
        }
        if (state.natalMode === 'solar') {
          const sr = calcSolarReturn(ch, state.solarYear || now.year, natalCity);
          return {
            fileName: `solar_${sr.targetYear}.pdf`,
            title: `სოლარული დაბრუნება ${sr.targetYear}`,
            subtitle: `${pad2(sr.exactDate.d)}.${pad2(sr.exactDate.m)}.${sr.exactDate.y} ${pad2(sr.exactHour)}:${pad2(sr.exactMinute)}`,
            svgMarkup: renderNatalWheelSvg(sr.chart),
            sections: [
              { heading: `სოლარული ASC: ${ZODIAC_KA[sr.chart.ascSignIndex]}`, body: ncData.ascendantSigns?.[String(sr.chart.ascSignIndex)] || '' },
              { heading: 'სოლარული პლანეტები', body: sr.chart.planets.slice(0, 10).map((p) => `• ${p.nameKa}: ${ZODIAC_KA[p.signIndex]} ${p.formattedDeg} • ${p.house} სახლი`).join('\n') }
            ],
            footer: 'წყარო: astro-seek.com • მთვარის კალენდარი'
          };
        }
        const p2City = CITIES.find((c) => c.id === state.partner2CityId) || CITIES[0];
        const p2Ch = calcNatalChart(state.birth2.y, state.birth2.m, state.birth2.d, state.partner2Time.h, state.partner2Time.min, p2City);
        const sy = calcSynastry(ch, p2Ch);
        return {
          fileName: `synastry_${b1.y}_${state.birth2.y}.pdf`,
          title: 'სინასტრია — წყვილის თავსებადობა',
          subtitle: `${pad2(b1.d)}.${pad2(b1.m)}.${b1.y} ↔ ${pad2(state.birth2.d)}.${pad2(state.birth2.m)}.${state.birth2.y}`,
          sections: [
            { heading: 'შეჯამება', body: `☌ ${sy.conjunctionCount} • △ ${sy.harmoniousCount} • □ ${sy.tenseCount}` },
            { heading: 'სინასტრიული ასპექტები', body: sy.aspects.map((a) => `• A ${a.planet1NameKa} ${a.type.labelKa} B ${a.planet2NameKa} (${a.formattedOrb})`).join('\n') }
          ],
          footer: 'წყარო: astro-seek.com • მთვარის კალენდარი'
        };
      });
    }
  };

  contentEl.querySelectorAll('[data-ht]').forEach((b) => { b.onclick = () => { state.horoTopTab = b.dataset.ht; render(); }; });
  contentEl.querySelectorAll('[data-ncm]').forEach((b) => { b.onclick = () => { state.natalMode = b.dataset.ncm; render(); }; });
  contentEl.querySelectorAll('[data-hsys]').forEach((el) => { el.onclick = () => { state.horoSys = el.dataset.hsys; render(); }; });
  contentEl.querySelectorAll('[data-cl-tog]').forEach((el) => {
    el.onclick = () => {
      if (el.dataset.clTog === 'patterns') state.clOpenPatterns = !state.clOpenPatterns;
      else state.clOpenClassical = !state.clOpenClassical;
      render();
    };
  });
  contentEl.querySelectorAll('[data-domm]').forEach((b) => { b.onclick = () => { state.domModern = b.dataset.domm === '1'; render(); }; });
  contentEl.querySelectorAll('[data-dtree]').forEach((b) => { b.onclick = () => { state.clModTree = b.dataset.dtree === '1'; render(); }; });
  contentEl.querySelectorAll('[data-fsub]').forEach((b) => { b.onclick = () => { state.forecastSubTab = +b.dataset.fsub; render(); }; });
  contentEl.querySelectorAll('[data-rsub]').forEach((b) => { b.onclick = () => { state.returnSubTab = +b.dataset.rsub; render(); }; });
  contentEl.querySelectorAll('[data-relsub]').forEach((b) => { b.onclick = () => { state.relSubTab = +b.dataset.relsub; render(); }; });
  contentEl.querySelectorAll('[data-hpick]').forEach((b) => {
    b.onclick = () => {
      const prof = profiles.find((pr) => pr.id === b.dataset.hpick);
      if (prof) pickProfileAsActive(prof);
      render();
    };
  });
  contentEl.querySelectorAll('[data-p2pick]').forEach((b) => {
    b.onclick = () => {
      const prof = profiles.find((pr) => pr.id === b.dataset.p2pick);
      if (prof) {
        state.partner2ProfileId = prof.id;
        const [py, pm, pd] = prof.birthDate.split('-').map(Number);
        state.birth2 = { y: py, m: pm, d: pd };
        state.partner2Time = { h: prof.birthHour ?? 12, min: prof.birthMinute ?? 0 };
        state.partner2CityId = prof.birthCityId || 'tbilisi';
      }
      render();
    };
  });
  contentEl.querySelectorAll('[data-lm]').forEach((b) => { b.onclick = () => { state.loveSubMode = b.dataset.lm; render(); }; });
  contentEl.querySelectorAll('[data-lcard]').forEach((el) => { el.onclick = () => window.__openLoveCard?.(+el.dataset.lcard); });
  contentEl.querySelectorAll('[data-nc-sec]').forEach((el) => {
    el.onclick = () => { const k = el.dataset.ncSec; state.natalOpenSections[k] = !state.natalOpenSections[k]; render(); };
  });
  contentEl.querySelectorAll('[data-nc-pl]').forEach((el) => {
    el.onclick = () => { const id = el.dataset.ncPl; state.natalSelectedPlanet = state.natalSelectedPlanet === id ? '' : id; render(); };
  });
  contentEl.querySelectorAll('[data-nc-asp]').forEach((el) => {
    el.onclick = () => { const k = el.dataset.ncAsp; state.natalAspSel = state.natalAspSel === k ? null : k; render(); };
  });
  contentEl.querySelectorAll('[data-tr-pl]').forEach((el) => {
    el.onclick = () => { const k = el.dataset.trPl; state.transitSel = state.transitSel === k ? '' : k; render(); };
  });
  contentEl.querySelectorAll('[data-sry]').forEach((b) => {
    b.onclick = () => { state.solarYear = +b.dataset.sry; render(); };
  });
  contentEl.querySelectorAll('[data-syn-asp]').forEach((el) => {
    el.onclick = () => { const k = el.dataset.synAsp; state.synAspSel = state.synAspSel === k ? null : k; render(); };
  });

  const trD = document.getElementById('tr-d');
  if (trD) {
    const trM = document.getElementById('tr-m'), trY = document.getElementById('tr-y');
    const onTr = () => { const p = parseDateInputs(trD.value, trM.value, trY.value); if (p) { state.transitDate = p; render(); } };
    trD.onchange = onTr; trM.onchange = onTr; trY.onchange = onTr;
  }

  const ncHr = document.getElementById('nc-hr'), ncMn = document.getElementById('nc-mn');
  if (ncHr && ncMn) {
    const onT = () => {
      const hh = parseInt(ncHr.value, 10), mm = parseInt(ncMn.value, 10);
      if (!Number.isNaN(hh) && hh >= 0 && hh <= 23 && !Number.isNaN(mm) && mm >= 0 && mm <= 59) {
        state.activeProfileId = null;
        state.natalTime = { h: hh, min: mm };
        persistActiveBirth();
        render();
      }
    };
    ncHr.onchange = onT; ncMn.onchange = onT;
  }
  const ncUnk = document.getElementById('nc-unk');
  if (ncUnk) ncUnk.onchange = () => { state.natalUnknownTime = ncUnk.checked; render(); };
  contentEl.querySelectorAll('[data-nhsys]').forEach((b) => { b.onclick = () => { state.natalHouseSys = b.dataset.nhsys; render(); }; });
  contentEl.querySelectorAll('[data-tsub]').forEach((b) => { b.onclick = () => { state.transitSubTab = b.dataset.tsub; render(); }; });
  const shiftTrMonth = (delta) => {
    const td = state.transitDate || { y: now.year, m: now.month, d: now.day };
    let nm = td.m + delta, ny = td.y;
    if (nm < 1) { nm = 12; ny--; }
    if (nm > 12) { nm = 1; ny++; }
    if (ny >= 1900 && ny <= 2046) { state.transitDate = { y: ny, m: nm, d: 15 }; render(); }
  };
  const tmPrev = document.getElementById('tm-prev'), tmNext = document.getElementById('tm-next');
  if (tmPrev) tmPrev.onclick = () => shiftTrMonth(-1);
  if (tmNext) tmNext.onclick = () => shiftTrMonth(1);
  const openCityModalFor = (onPick) => {
    const renderNcList = (q) => {
      const s = (q || '').trim().toLowerCase();
      return CITIES.filter((c) => !s || c.nameKa.toLowerCase().includes(s) || c.id.toLowerCase().includes(s)).map((c) =>
        `<div class="row-between clickable" data-ncc="${c.id}" style="padding:10px;border-radius:10px;margin-bottom:4px">
          <span>${esc(c.nameKa)}</span>
        </div>`
      ).join('');
    };
    openModal(`
      <div class="bold" style="font-size:17px;margin-bottom:8px">დაბადების ქალაქი</div>
      <input class="field" id="nc-city-search" type="search" placeholder="ქალაქის ძებნა..." style="margin-bottom:8px" />
      <div id="nc-city-list" style="max-height:55vh;overflow-y:auto">${renderNcList('')}</div>
      <button class="btn-primary" style="margin-top:10px" id="m-close">დახურვა</button>
    `);
    const bindNcClicks = () => {
      modalBox.querySelectorAll('[data-ncc]').forEach((el) => {
        el.onclick = () => { onPick(el.dataset.ncc); closeModal(); render(); };
      });
    };
    bindNcClicks();
    document.getElementById('nc-city-search').oninput = (e) => {
      document.getElementById('nc-city-list').innerHTML = renderNcList(e.target.value);
      bindNcClicks();
    };
    document.getElementById('m-close').onclick = closeModal;
  };
  const ncCityBtn = document.getElementById('btn-nc-city');
  if (ncCityBtn) ncCityBtn.onclick = () => openCityModalFor((cid) => { state.activeProfileId = null; state.natalCityId = cid; persistActiveBirth(); });
  const s2CityBtn = document.getElementById('btn-s2-city');
  if (s2CityBtn) s2CityBtn.onclick = () => openCityModalFor((cid) => { state.partner2ProfileId = null; state.partner2CityId = cid; });

  const s2d = document.getElementById('s2-d');
  if (s2d) {
    const s2m = document.getElementById('s2-m'), s2y = document.getElementById('s2-y');
    const s2h = document.getElementById('s2-hr'), s2mn = document.getElementById('s2-mn');
    const onS2D = () => { const p = parseDateInputs(s2d.value, s2m.value, s2y.value); if (p) { state.partner2ProfileId = null; state.birth2 = p; render(); } };
    s2d.onchange = onS2D; s2m.onchange = onS2D; s2y.onchange = onS2D;
    const onS2T = () => {
      const hh = parseInt(s2h.value, 10), mm = parseInt(s2mn.value, 10);
      if (!Number.isNaN(hh) && hh >= 0 && hh <= 23 && !Number.isNaN(mm) && mm >= 0 && mm <= 59) {
        state.partner2ProfileId = null;
        state.partner2Time = { h: hh, min: mm };
        render();
      }
    };
    s2h.onchange = onS2T; s2mn.onchange = onS2T;
  }

  const hSaveBtn = document.getElementById('btn-h-save-prof');
  if (hSaveBtn) hSaveBtn.onclick = () => openSaveProfileModal(state.birth1);

  const hd = document.getElementById('h-d1');
  if (hd) {
    const hm = document.getElementById('h-m1'), hy = document.getElementById('h-y1');
    const onCh = () => { const p = parseDateInputs(hd.value, hm.value, hy.value); if (p) { state.activeProfileId = null; state.birth1 = p; persistActiveBirth(); render(); } };
    hd.onchange = onCh; hm.onchange = onCh; hy.onchange = onCh;
  }
  const ld = document.getElementById('l-d2');
  if (ld) {
    const lm = document.getElementById('l-m2'), ly = document.getElementById('l-y2');
    const onCh = () => { const p = parseDateInputs(ld.value, lm.value, ly.value); if (p) { state.partner2ProfileId = null; state.birth2 = p; render(); } };
    ld.onchange = onCh; lm.onchange = onCh; ly.onchange = onCh;
  }
}

// ==================== 4. ORACLES TAB ====================
function hexVisualHtml(linesBottomToTop, changingSet = new Set()) {
  let out = '<div class="hex-visual">';
  for (let i = linesBottomToTop.length - 1; i >= 0; i--) {
    const yang = linesBottomToTop[i] === 1;
    const ch = changingSet.has(i) ? ' hex-changing' : '';
    out += `<div class="hex-line">${yang ? `<div class="hex-yang${ch}"></div>` : `<div class="hex-yin-wrap"><div class="hex-yin${ch}"></div><div class="hex-yin${ch}"></div></div>`}${ch ? '<span class="green" style="font-size:11px">✦</span>' : ''}</div>`;
  }
  return out + '</div>';
}

async function renderOracles() {
  const now = getNowInCity(state.city);
  const decks = [
    ['iching', '☯ ი-ძინი'], ['lenormand', '⚜ ლენორმანი'],
    ['angels', '🕊 ანგელოზები'], ['osho', '🪷 ოშო ძენ ტარო']
  ];

  let body = '';
  if (state.oracleDeck === 'iching') {
    const hexes = await loadJson('iching_ka.json');
    const byPat = Object.fromEntries(hexes.map((h) => [h.lines.join(''), h]));
    const byNum = Object.fromEntries(hexes.map((h) => [h.number, h]));
    const tossOne = () => (Math.random() < 0.5 ? 2 : 3) + (Math.random() < 0.5 ? 2 : 3) + (Math.random() < 0.5 ? 2 : 3);
    const primBit = (v) => (v === 7 || v === 9 ? 1 : 0);
    const secBit = (v) => (v === 6 ? 1 : v === 9 ? 0 : v === 7 ? 1 : 0);

    let subBody = '';
    if (state.ichingSubTab === 'cast') {
      const pHex = state.ichingTosses.length === 6 ? byPat[state.ichingTosses.map(primBit).join('')] : null;
      const hasCh = state.ichingTosses.length === 6 && state.ichingTosses.some((v) => v === 6 || v === 9);
      const sHex = hasCh ? byPat[state.ichingTosses.map(secBit).join('')] : null;
      if (pHex && !state.ichingSaved) {
        Storage.addIChing({ date: `${now.year}-${pad2(now.month)}-${pad2(now.day)}`, question: state.ichingQuestion, tosses: state.ichingTosses, primaryNumber: pHex.number, secondaryNumber: sHex?.number || null });
        state.ichingSaved = true;
      }
      const chSet = new Set(state.ichingTosses.map((v, i) => (v === 6 || v === 9 ? i : -1)).filter((i) => i >= 0));
      subBody = `
        <div class="card card-elev">
          <input class="field" id="ic-q" value="${esc(state.ichingQuestion)}" placeholder="ჩაიფიქრე კითხვა (არასავალდებულო)..." />
          ${state.ichingTosses.length ? hexVisualHtml(state.ichingTosses.map(primBit), chSet) : '<div class="muted" style="text-align:center;padding:14px 0;font-size:13px">ააგდე 3 მონეტა 6-ჯერ ჰექსაგრამის ასაგებად</div>'}
          ${state.ichingTosses.length < 6 ? `
            <div class="input-row">
              <button class="btn-primary" id="ic-toss">აგდება (${state.ichingTosses.length}/6)</button>
              <button class="btn-outline" id="ic-fast">სწრაფი გაშლა</button>
            </div>` : `<button class="btn-outline" id="ic-reset">↻ ახალი კითხვა</button>`}
        </div>
        ${pHex ? `<div class="card"><div class="gold-dim bold" style="font-size:12px">ძირითადი ჰექსაგრამა</div><div class="gold bold" style="font-size:17px;margin:2px 0 8px">№ ${pHex.number} — ${esc(pHex.title)}</div><div class="muted" style="font-size:13px;margin-bottom:8px">${esc(pHex.meaning)}</div><div class="divider"></div><div class="gold bold" style="font-size:14px;margin-bottom:4px">წინასწარმეტყველება</div><div class="prose">${esc(pHex.prediction)}</div></div>` : ''}
        ${sHex && sHex.number !== pHex?.number ? `<div class="card"><div class="gold-dim bold" style="font-size:12px">გარდამავალი ჰექსაგრამა</div><div class="gold bold" style="font-size:17px;margin:2px 0 8px">№ ${sHex.number} — ${esc(sHex.title)}</div><div class="prose">${esc(sHex.prediction)}</div></div>` : ''}
      `;
    } else if (state.ichingSubTab === 'library') {
      const renderIcLib = (qStr) => {
        const q = qStr.trim().toLowerCase();
        const filt = q ? hexes.filter((h) => h.title.toLowerCase().includes(q) || String(h.number) === q) : hexes;
        return filt.map((h) => `<div class="card clickable" data-hexnum="${h.number}"><div class="bold" style="font-size:14.5px">№ ${h.number} — ${esc(h.title)}</div><div class="muted" style="font-size:12px;margin-top:2px">${esc(h.meaning.slice(0, 80))}…</div></div>`).join('');
      };
      subBody = `
        <input class="field" id="ic-search" value="${esc(state.ichingSearch)}" placeholder="ძიება ნომრით ან სახელით..." style="margin-bottom:10px" />
        <div id="ic-lib-list">${renderIcLib(state.ichingSearch)}</div>
      `;
      window.__renderIcLib = renderIcLib;
    } else {
      const hist = Storage.getIChingHistory();
      subBody = hist.length === 0 ? '<div class="card"><span class="muted">ჯერ გაშლილი კითხვები არ არის</span></div>' : hist.map((r) => {
        const ph = byNum[r.primaryNumber], sh = r.secondaryNumber ? byNum[r.secondaryNumber] : null;
        return `<div class="card row-between">
          <div class="flex1 clickable" data-openrec="${r.id}">
            <div class="gold-dim" style="font-size:11.5px">${r.date}</div>
            ${r.question ? `<div class="bold" style="font-size:14px">${esc(r.question)}</div>` : ''}
            <div class="gold" style="font-size:13px">№ ${r.primaryNumber} ${esc(ph?.title || '')}${sh && sh.number !== r.primaryNumber ? ` → № ${sh.number}` : ''}</div>
          </div>
          <button class="icon-btn" data-delrec="${r.id}">✕</button>
        </div>`;
      }).join('');
    }

    body = `
      <div class="tabs">
        <button class="tab-btn ${state.ichingSubTab === 'cast' ? 'active' : ''}" data-ist="cast">ი-ძინი</button>
        <button class="tab-btn ${state.ichingSubTab === 'library' ? 'active' : ''}" data-ist="library">64 ჰექსაგრამა</button>
        <button class="tab-btn ${state.ichingSubTab === 'history' ? 'active' : ''}" data-ist="history">ისტორია</button>
      </div>
      ${subBody}
    `;
    window.__icToss = tossOne;
    window.__icByNum = byNum;
  } else {
    const fileMap = { lenormand: 'oracle_lenormand_ka.json', angels: 'oracle_angels_ka.json', osho: 'oracle_osho_ka.json' };
    const iconMap = { lenormand: '⚜', angels: '🕊', osho: '🪷' };
    const nameMap = { lenormand: 'ლენორმანი', angels: 'ანგელოზები', osho: 'ოშო ძენ ტარო' };
    const cards = await loadJson(fileMap[state.oracleDeck]);
    const dayKey = `${state.oracleDeck}-${now.year}-${now.month}-${now.day}`;
    const seed = Math.floor(Date.UTC(now.year, now.month - 1, now.day) / 86400000) * 31 + state.oracleDeck.length * 997;
    const dailyCard = cards[((seed % cards.length) + cards.length) % cards.length];
    const revealed = !!state.dailyRevealed[dayKey];

    const modeTabsHtml = `
      <div class="chips">
        <button class="chip ${state.cardMode === 'daily' ? 'active' : ''}" data-cm="daily">დღის ბარათი</button>
        <button class="chip ${state.cardMode === 'three' ? 'active' : ''}" data-cm="three">3-ბარათიანი გაშლა</button>
        <button class="chip ${state.cardMode === 'history' ? 'active' : ''}" data-cm="history">ისტორია</button>
      </div>`;

    if (state.cardMode === 'daily') {
      body = `
        ${modeTabsHtml}
        ${!revealed ? `
          <div class="card card-elev clickable" id="btn-rev-daily" style="text-align:center;padding:44px 16px">
            <div style="font-size:44px">${iconMap[state.oracleDeck]}</div>
            <div class="gold bold" style="font-size:17px;margin-top:10px">დღის ბარათი • ${nameMap[state.oracleDeck]}</div>
            <div class="muted" style="font-size:13px;margin-top:6px">დააჭირე ბარათის გასახსნელად</div>
          </div>` : `
          <div class="card card-elev">
            <div class="gold-dim bold" style="font-size:12px">${iconMap[state.oracleDeck]} დღის ბარათი • ${pad2(now.day)}.${pad2(now.month)}.${now.year}</div>
            <div class="gold bold" style="font-size:19px;margin-top:4px">${esc(dailyCard.title)}</div>
            ${dailyCard.image ? `<img class="card-art" src="./assets/${dailyCard.image}" alt="${esc(dailyCard.title)}" />` : ''}
            <div class="divider"></div>
            <div class="prose">${esc(dailyCard.text)}</div>
            <button class="btn-outline" id="btn-or-save-daily" style="margin-top:12px">${state.oracleSavedMsg ? '✓ ისტორიაში შენახულია' : '💾 ისტორიაში შენახვა'}</button>
          </div>`}
      `;
    } else if (state.cardMode === 'three') {
      const drawn = state.threeCards[state.oracleDeck] || [];
      const revSet = state.threeRevealed[state.oracleDeck] || new Set();
      const posNames = ['1. წარსული (მიზეზი)', '2. აწმყო (მიმდინარე მდგომარეობა)', '3. მომავალი (განვითარება და რჩევა)'];
      body = `
        ${modeTabsHtml}
        <div class="card card-elev">
          <input class="field" id="or-q" value="${esc(state.oracleQuestion)}" placeholder="ჩაიფიქრე კითხვა ან თემა (არასავალდებულო)..." style="margin-bottom:8px" />
          <div class="input-row">
            <button class="btn-primary" id="btn-draw-3">↻ ${drawn.length ? 'თავიდან გაშლა' : '3 ბარათის გაშლა'}</button>
            ${drawn.length === 3 && revSet.size < 3 ? '<button class="btn-outline" id="btn-rev-all">ყველას გახსნა</button>' : ''}
          </div>
          ${drawn.length === 3 && revSet.size === 3 ? `<button class="btn-outline" id="btn-or-save-3" style="margin-top:8px">${state.oracleSavedMsg ? '✓ გაშლა შენახულია' : '💾 გაშლის შენახვა'}</button>` : ''}
        </div>
        ${drawn.map((c, i) => `
          <div class="card clickable ${revSet.has(i) ? '' : 'card-elev'}" data-rev3="${i}">
            <div class="gold-dim bold" style="font-size:12px">${posNames[i]}</div>
            ${!revSet.has(i) ? `<div class="gold bold" style="font-size:15px;margin-top:8px">${iconMap[state.oracleDeck]} დააჭირე გასახსნელად</div>` : `
              <div class="gold bold" style="font-size:17px;margin-top:6px">${esc(c.title)}</div>
              ${c.image ? `<img class="card-art" src="./assets/${c.image}" alt="${esc(c.title)}" />` : ''}
              <div class="prose" style="margin-top:8px">${esc(c.text)}</div>
            `}
          </div>`).join('')}
      `;
      window.__drawThree = () => {
        const copy = [...cards];
        for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
        state.threeCards[state.oracleDeck] = copy.slice(0, 3);
        state.threeRevealed[state.oracleDeck] = new Set();
        state.oracleSavedMsg = false;
        render();
      };
    } else {
      const hist = Storage.getOracleHistory();
      body = `
        ${modeTabsHtml}
        ${hist.length === 0 ? '<div class="card"><span class="muted">ჯერ შენახული ბარათები ან გაშლები არ არის.</span></div>' : hist.map((h) => `
          <div class="card row-between">
            <div class="flex1">
              <div class="gold-dim" style="font-size:11.5px">${esc(h.date)} • ${esc(h.deckTitleKa)} • ${h.mode === 'three' ? '3-ბარათიანი' : 'დღის ბარათი'}</div>
              ${h.question ? `<div class="bold" style="font-size:13.5px;margin-top:2px">„${esc(h.question)}“</div>` : ''}
              <div style="font-size:13px;margin-top:3px">${esc(h.cardsSummary)}</div>
            </div>
            <button class="icon-btn" data-delor="${h.id}">✕</button>
          </div>`).join('')}
      `;
    }
    window.__dayKey = dayKey;
    window.__oracleMeta = { deckId: state.oracleDeck, deckTitleKa: nameMap[state.oracleDeck], date: `${now.year}-${pad2(now.month)}-${pad2(now.day)}`, dailyCard };
  }

  contentEl.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">ორაკულები</h1><div class="subtitle">ი-ძინი • ლენორმანი • ანგელოზები • ოშო ძენ ტარო</div><div class="gold-dim" style="font-size:11px;margin-top:2px">წყარო: tragos.ru/gadaniya (ტექსტები და ილუსტრაციები)</div></div><button class="giorgi-ask-chip" data-giorgi-ctx="oracles" title="ჰკითხე გიორგის">✨</button></div>
    <div class="chips">${decks.map(([id, lbl]) => `<button class="chip ${state.oracleDeck === id ? 'active' : ''}" data-od="${id}">${lbl}</button>`).join('')}</div>
    ${body}
  `;

  contentEl.querySelectorAll('[data-od]').forEach((b) => { b.onclick = () => { state.oracleDeck = b.dataset.od; state.oracleSavedMsg = false; render(); }; });
  contentEl.querySelectorAll('[data-ist]').forEach((b) => { b.onclick = () => { state.ichingSubTab = b.dataset.ist; render(); }; });
  contentEl.querySelectorAll('[data-cm]').forEach((b) => { b.onclick = () => { state.cardMode = b.dataset.cm; state.oracleSavedMsg = false; render(); }; });

  const iq = document.getElementById('ic-q');
  if (iq) iq.oninput = () => { state.ichingQuestion = iq.value; };
  const itoss = document.getElementById('ic-toss');
  if (itoss) itoss.onclick = () => { state.ichingTosses = [...state.ichingTosses, window.__icToss()]; render(); };
  const ifast = document.getElementById('ic-fast');
  if (ifast) ifast.onclick = () => { while (state.ichingTosses.length < 6) state.ichingTosses.push(window.__icToss()); render(); };
  const ires = document.getElementById('ic-reset');
  if (ires) ires.onclick = () => { state.ichingTosses = []; state.ichingSaved = false; render(); };
  const bindHexClicks = (root) => {
    root.querySelectorAll('[data-hexnum]').forEach((el) => {
      el.onclick = () => {
        const h = window.__icByNum[+el.dataset.hexnum];
        openModal(`<div class="gold bold" style="font-size:17px">№ ${h.number} — ${esc(h.title)}</div>${hexVisualHtml(h.lines)}<div class="muted" style="font-size:13px;margin-bottom:8px">${esc(h.meaning)}</div><div class="divider"></div><div class="prose">${esc(h.prediction)}</div><button class="btn-primary" style="margin-top:14px" id="m-close">დახურვა</button>`);
        document.getElementById('m-close').onclick = closeModal;
      };
    });
  };
  bindHexClicks(contentEl);
  const isearch = document.getElementById('ic-search');
  if (isearch) isearch.oninput = () => {
    state.ichingSearch = isearch.value;
    const listEl = document.getElementById('ic-lib-list');
    if (listEl && window.__renderIcLib) {
      listEl.innerHTML = window.__renderIcLib(state.ichingSearch);
      bindHexClicks(listEl);
    }
  };
  contentEl.querySelectorAll('[data-openrec]').forEach((el) => {
    el.onclick = () => {
      const r = Storage.getIChingHistory().find((x) => x.id === el.dataset.openrec);
      if (r) { state.ichingQuestion = r.question; state.ichingTosses = r.tosses; state.ichingSaved = true; state.ichingSubTab = 'cast'; render(); }
    };
  });
  contentEl.querySelectorAll('[data-delrec]').forEach((el) => { el.onclick = () => { Storage.deleteIChing(el.dataset.delrec); render(); }; });

  const revD = document.getElementById('btn-rev-daily');
  if (revD) revD.onclick = () => { state.dailyRevealed[window.__dayKey] = true; render(); };
  const orQ = document.getElementById('or-q');
  if (orQ) orQ.oninput = () => { state.oracleQuestion = orQ.value; };
  const saveDaily = document.getElementById('btn-or-save-daily');
  if (saveDaily && window.__oracleMeta) {
    saveDaily.onclick = () => {
      const m = window.__oracleMeta;
      Storage.addOracleHistory({ deckId: m.deckId, deckTitleKa: m.deckTitleKa, date: m.date, mode: 'daily', question: '', cardsSummary: m.dailyCard.title });
      state.oracleSavedMsg = true; render();
    };
  }
  const save3 = document.getElementById('btn-or-save-3');
  if (save3 && window.__oracleMeta) {
    save3.onclick = () => {
      const m = window.__oracleMeta;
      const drawn = state.threeCards[state.oracleDeck] || [];
      Storage.addOracleHistory({
        deckId: m.deckId, deckTitleKa: m.deckTitleKa, date: m.date, mode: 'three',
        question: state.oracleQuestion.trim(),
        cardsSummary: drawn.map((c, i) => `${i + 1}) ${c.title}`).join(' • ')
      });
      state.oracleSavedMsg = true; render();
    };
  }
  contentEl.querySelectorAll('[data-delor]').forEach((el) => { el.onclick = () => { Storage.deleteOracleHistory(el.dataset.delor); render(); }; });
  const draw3 = document.getElementById('btn-draw-3');
  if (draw3) draw3.onclick = () => window.__drawThree();
  const revAll = document.getElementById('btn-rev-all');
  if (revAll) revAll.onclick = () => { state.threeRevealed[state.oracleDeck] = new Set([0, 1, 2]); render(); };
  contentEl.querySelectorAll('[data-rev3]').forEach((el) => {
    el.onclick = () => {
      const set = state.threeRevealed[state.oracleDeck] || new Set();
      set.add(+el.dataset.rev3);
      state.threeRevealed[state.oracleDeck] = set;
      render();
    };
  });
}

// ==================== 5. DREAMS TAB ====================
async function renderDreams() {
  const now = getNowInCity(state.city);
  const lunarInfo = computeLunarDay(now.year, now.month, now.day, state.city);
  const ld = lunarInfo.transitions.length ? lunarInfo.transitions[lunarInfo.transitions.length - 1].lunarDay : lunarInfo.startLunarDay;
  const [lunarDreams, symbols] = await Promise.all([loadJson('dreams_lunar_ka.json'), loadJson('dreams_dictionary_ka.json')]);
  const ldDream = lunarDreams.lunarDays.find((x) => x.day === ld);
  const wkDream = lunarDreams.weekdays[String(lunarInfo.isoDow)];
  const cats = ['ყველა', 'ბუნება', 'ცხოველები', 'ადამიანი', 'საგნები', 'მოქმედება', 'ადგილები'];

  let body = '';
  if (state.dreamsTab === 'dict') {
    const renderDreamList = (qStr) => {
      const q = qStr.trim().toLowerCase();
      const filt = symbols.filter((s) => (state.dreamCat === 'ყველა' || s.category === state.dreamCat) && (!q || s.word.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q)));
      return filt.map((s) => {
        const exp = state.expandedDream === s.word;
        return `<div class="card clickable" data-dword="${esc(s.word)}">
          <div class="row-between">
            <div><div class="bold ${exp ? 'gold' : ''}" style="font-size:15px">${esc(s.word)}</div><div class="muted" style="font-size:11.5px">${esc(s.category)}</div></div>
            <span class="muted">${exp ? '▴' : '▾'}</span>
          </div>
          ${exp ? `<div class="divider"></div><div class="prose">${esc(s.text)}</div>` : ''}
        </div>`;
      }).join('');
    };
    window.__renderDreamList = renderDreamList;
    body = `
      <div class="card card-elev">
        <div class="gold bold" style="font-size:14.5px">დღევანდელი სიზმრების მნიშვნელობა</div>
        ${ldDream ? `<div class="bold" style="font-size:13.5px;margin-top:6px">☽ მთვარის ${formatLunarDayOrdinal(ld)} — ${esc(ldDream.verdict)}</div><div class="muted" style="font-size:12.5px">${esc(ldDream.text)}</div>` : ''}
        ${wkDream ? `<div class="bold" style="font-size:13px;margin-top:8px">✦ ${esc(wkDream.nameKa)} (${esc(wkDream.planetKa)})</div><div class="muted" style="font-size:12.5px">${esc(wkDream.text)}</div>` : ''}
      </div>
      <input class="field" id="dr-search" value="${esc(state.dreamSearch)}" placeholder="ძიება სიმბოლოთი (წყალი, ფრენა, გველი...)" style="margin-bottom:10px" />
      <div class="chips">${cats.map((c) => `<button class="chip ${state.dreamCat === c ? 'active' : ''}" data-dcat="${c}">${c}</button>`).join('')}</div>
      <div id="dr-dict-list">${renderDreamList(state.dreamSearch)}</div>
    `;
  } else {
    const entries = Storage.getDreams();
    body = `
      <button class="btn-primary" id="btn-add-dream" style="margin-bottom:12px">+ ახალი სიზმრის ჩაწერა</button>
      ${entries.length === 0 ? '<div class="card"><span class="muted" style="font-size:13.5px">სიზმრების დღიური ჯერ ცარიელია. ყოველ ჩანაწერს ავტომატურად მიებმება მთვარის დღე.</span></div>' : entries.map((e) => `
        <div class="card">
          <div class="row-between">
            <div>
              <div class="gold bold" style="font-size:12px">${e.date} • მთვარის ${formatLunarDayOrdinal(e.lunarDay)}</div>
              ${e.lunarVerdict ? `<div class="blue" style="font-size:11.5px">${esc(e.lunarVerdict)}</div>` : ''}
            </div>
            <button class="icon-btn" data-deldr="${e.id}">✕</button>
          </div>
          <div class="bold" style="font-size:15.5px;margin-top:6px">${esc(e.title)}</div>
          ${e.notes ? `<div class="prose" style="margin-top:4px;font-size:13.5px">${esc(e.notes)}</div>` : ''}
        </div>`).join('')}
    `;
  }

  contentEl.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">სიზმრები</h1><div class="subtitle">120 სიმბოლოს ლექსიკონი • მთვარის სიზმრების დღიური</div><div class="gold-dim" style="font-size:11px;margin-top:2px">წყარო: კლასიკური სიზმრების სიმბოლიკის ოფლაინ-კრებული (არ არის გადმოტანილი tragos.ru/sonnik-დან)</div></div><button class="giorgi-ask-chip" data-giorgi-ctx="dreams" title="ჰკითხე გიორგის">✨</button></div>
    <div class="tabs">
      <button class="tab-btn ${state.dreamsTab === 'dict' ? 'active' : ''}" data-drt="dict">ლექსიკონი</button>
      <button class="tab-btn ${state.dreamsTab === 'journal' ? 'active' : ''}" data-drt="journal">სიზმრების დღიური</button>
    </div>
    ${body}
  `;

  const bindDreamClicks = (root) => {
    root.querySelectorAll('[data-dword]').forEach((el) => {
      el.onclick = () => { state.expandedDream = state.expandedDream === el.dataset.dword ? null : el.dataset.dword; render(); };
    });
  };
  contentEl.querySelectorAll('[data-drt]').forEach((b) => { b.onclick = () => { state.dreamsTab = b.dataset.drt; render(); }; });
  contentEl.querySelectorAll('[data-dcat]').forEach((b) => { b.onclick = () => { state.dreamCat = b.dataset.dcat; render(); }; });
  bindDreamClicks(contentEl);
  contentEl.querySelectorAll('[data-deldr]').forEach((b) => { b.onclick = () => { Storage.deleteDream(b.dataset.deldr); render(); }; });

  const ds = document.getElementById('dr-search');
  if (ds) ds.oninput = () => {
    state.dreamSearch = ds.value;
    const listEl = document.getElementById('dr-dict-list');
    if (listEl && window.__renderDreamList) {
      listEl.innerHTML = window.__renderDreamList(state.dreamSearch);
      bindDreamClicks(listEl);
    }
  };
  const addDr = document.getElementById('btn-add-dream');
  if (addDr) addDr.onclick = () => {
    openModal(`
      <div class="gold bold" style="font-size:17px;margin-bottom:4px">ახალი სიზმრის ჩაწერა</div>
      <div class="muted" style="font-size:12px;margin-bottom:10px">${pad2(now.day)}.${pad2(now.month)}.${now.year} • მთვარის ${formatLunarDayOrdinal(ld)}</div>
      <input class="field" id="m-dr-title" placeholder="სათაური (მაგ. ზღვაზე ფრენა)" style="margin-bottom:8px" />
      <textarea class="field" id="m-dr-notes" rows="4" placeholder="რაც დაგესიზმრა..." style="margin-bottom:12px"></textarea>
      <div class="input-row">
        <button class="btn-outline" id="m-cancel">გაუქმება</button>
        <button class="btn-primary" id="m-save">შენახვა</button>
      </div>
    `);
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('m-save').onclick = () => {
      const t = document.getElementById('m-dr-title').value.trim();
      const n = document.getElementById('m-dr-notes').value.trim();
      if (t || n) {
        Storage.addDream({ date: `${now.year}-${pad2(now.month)}-${pad2(now.day)}`, title: t || 'უსათაურო სიზმარი', notes: n, lunarDay: ld, lunarVerdict: ldDream?.verdict || '' });
        closeModal(); render();
      }
    };
  };
}

// ==================== MODALS (City, Save Profile, Backup) ====================
function openCityModal() {
  const renderCityRows = (q) => {
    const s = (q || '').trim().toLowerCase();
    return CITIES.filter((c) => !s || c.nameKa.toLowerCase().includes(s) || c.id.toLowerCase().includes(s)).map((c) => `
      <div class="row-between clickable" data-selcity="${c.id}" style="padding:10px 12px;border-radius:10px;margin-bottom:6px;background:${c.id === state.city.id ? 'rgba(242,206,130,0.2)' : 'var(--surface)'};border:1px solid ${c.id === state.city.id ? 'var(--gold)' : 'var(--border)'}">
        <span class="${c.id === state.city.id ? 'gold bold' : ''}">${c.nameKa}</span>
        <span class="muted" style="font-size:12px">${cityDisplayTitle(c).split('(')[1].replace(')', '')}</span>
      </div>`).join('');
  };
  openModal(`
    <div class="gold bold" style="font-size:18px;margin-bottom:8px">აირჩიე ქალაქი / დრო</div>
    <input class="field" id="city-search" type="search" placeholder="ქალაქის ძებნა..." style="margin-bottom:8px" />
    <div id="city-list" style="max-height:55vh;overflow-y:auto">${renderCityRows('')}</div>
    <button class="btn-outline" id="m-close" style="margin-top:8px">დახურვა</button>
  `);
  const bindCityRows = () => {
    modalBox.querySelectorAll('[data-selcity]').forEach((el) => {
      el.onclick = () => {
        const c = CITIES.find((x) => x.id === el.dataset.selcity);
        if (c) { Storage.setCity(c); state.city = c; clearAstroCaches(); closeModal(); render(); }
      };
    });
  };
  bindCityRows();
  document.getElementById('city-search').oninput = (e) => {
    document.getElementById('city-list').innerHTML = renderCityRows(e.target.value);
    bindCityRows();
  };
  document.getElementById('m-close').onclick = closeModal;
}

function openSaveProfileModal(birth) {
  const cObj = CITIES.find((c) => c.id === state.natalCityId) || state.city;
  openModal(`
    <div class="gold bold" style="font-size:17px;margin-bottom:6px">პროფილის შენახვა</div>
    <div class="muted" style="font-size:13px;margin-bottom:10px">თარიღი: ${pad2(birth.d)}.${pad2(birth.m)}.${birth.y} • ${pad2(state.natalTime.h)}:${pad2(state.natalTime.min)} • ${esc(cObj.nameKa)}</div>
    <input class="field" id="m-prof-name" placeholder="სახელი (მაგ. ჩემი, ნინო...)" style="margin-bottom:12px" />
    <div class="input-row">
      <button class="btn-outline" id="m-cancel">გაუქმება</button>
      <button class="btn-primary" id="m-save">შენახვა</button>
    </div>
  `);
  document.getElementById('m-cancel').onclick = closeModal;
  document.getElementById('m-save').onclick = () => {
    const nm = document.getElementById('m-prof-name').value.trim();
    if (nm) {
      const list = Storage.addProfile(nm, `${birth.y}-${pad2(birth.m)}-${pad2(birth.d)}`, state.natalTime.h, state.natalTime.min, state.natalCityId);
      state.activeProfileId = list[list.length - 1]?.id || null;
      persistActiveBirth();
      closeModal(); render();
    }
  };
}

function openProfilesModal(editingId = null) {
  const profiles = Storage.getProfiles();
  const defId = Storage.getDefaultProfileId();
  if (editingId !== null) {
    const p = editingId === 'new' ? null : profiles.find((x) => x.id === editingId);
    const [py, pm, pd] = p ? p.birthDate.split('-').map(Number) : [state.birth1.y, state.birth1.m, state.birth1.d];
    const hh = p ? (p.birthHour ?? 12) : state.natalTime.h;
    const mm = p ? (p.birthMinute ?? 0) : state.natalTime.min;
    const cid = p ? (p.birthCityId || 'tbilisi') : state.natalCityId;
    openModal(`
      <div class="gold bold" style="font-size:17px;margin-bottom:8px">${p ? 'პროფილის რედაქტირება' : 'ახალი პროფილი'}</div>
      <input class="field" id="ep-name" value="${esc(p?.name || '')}" placeholder="სახელი" style="margin-bottom:8px" />
      <div class="input-row" style="margin-bottom:8px">
        <input class="field" id="ep-d" type="number" min="1" max="31" value="${pd}" placeholder="დღე" />
        <input class="field" id="ep-m" type="number" min="1" max="12" value="${pm}" placeholder="თვე" />
        <input class="field" id="ep-y" type="number" min="1900" max="2046" value="${py}" placeholder="წელი" />
      </div>
      <div class="input-row" style="margin-bottom:8px">
        <input class="field" id="ep-hr" type="number" min="0" max="23" value="${hh}" placeholder="სთ" />
        <input class="field" id="ep-mn" type="number" min="0" max="59" value="${mm}" placeholder="წთ" />
      </div>
      <select class="field" id="ep-city" style="margin-bottom:12px">
        ${CITIES.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.nameKa)}</option>`).join('')}
      </select>
      <div class="input-row">
        <button class="btn-outline" id="ep-back">უკან</button>
        <button class="btn-primary" id="ep-save">შენახვა</button>
      </div>
    `);
    document.getElementById('ep-back').onclick = () => openProfilesModal(null);
    document.getElementById('ep-save').onclick = () => {
      const nm = document.getElementById('ep-name').value.trim();
      const dt = parseDateInputs(document.getElementById('ep-d').value, document.getElementById('ep-m').value, document.getElementById('ep-y').value);
      const nh = Math.max(0, Math.min(23, parseInt(document.getElementById('ep-hr').value, 10) || 0));
      const nmn = Math.max(0, Math.min(59, parseInt(document.getElementById('ep-mn').value, 10) || 0));
      const nc = document.getElementById('ep-city').value || 'tbilisi';
      if (!nm || !dt) return;
      const bStr = `${dt.y}-${pad2(dt.m)}-${pad2(dt.d)}`;
      if (p) Storage.updateProfile(p.id, nm, bStr, nh, nmn, nc);
      else Storage.addProfile(nm, bStr, nh, nmn, nc);
      openProfilesModal(null);
      render();
    };
    return;
  }

  openModal(`
    <div class="row-between" style="margin-bottom:10px">
      <div class="gold bold" style="font-size:17px">პროფილების მართვა</div>
      <button class="chip active" id="pm-add">+ დამატება</button>
    </div>
    <div style="max-height:55vh;overflow-y:auto">
      ${profiles.length === 0 ? '<div class="muted" style="font-size:13px;padding:10px 0">შენახული პროფილები ჯერ არ არის.</div>' : profiles.map((p) => {
        const isDef = p.id === defId;
        const [py, pm, pd] = p.birthDate.split('-');
        const cName = CITIES.find((c) => c.id === p.birthCityId)?.nameKa || 'თბილისი';
        return `<div class="card" style="padding:10px;margin-bottom:6px">
          <div class="row-between">
            <div class="flex1 clickable" data-pmuse="${p.id}">
              <div class="bold" style="font-size:14px">${isDef ? '★ ' : ''}${esc(p.name)}</div>
              <div class="muted" style="font-size:11.5px">${pd}.${pm}.${py} • ${pad2(p.birthHour ?? 12)}:${pad2(p.birthMinute ?? 0)} • ${esc(cName)}</div>
            </div>
            <div class="row" style="gap:4px">
              <button class="icon-btn" data-pmdef="${p.id}" title="მთავარი">☆</button>
              <button class="icon-btn" data-pmedit="${p.id}" title="რედაქტირება">✎</button>
              <button class="icon-btn" data-pmdel="${p.id}" title="წაშლა">✕</button>
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <button class="btn-outline" id="m-close" style="margin-top:8px">დახურვა</button>
  `);
  document.getElementById('pm-add').onclick = () => openProfilesModal('new');
  document.getElementById('m-close').onclick = closeModal;
  modalBox.querySelectorAll('[data-pmuse]').forEach((el) => {
    el.onclick = () => { pickProfileAsActive(profiles.find((p) => p.id === el.dataset.pmuse)); closeModal(); render(); };
  });
  modalBox.querySelectorAll('[data-pmdef]').forEach((el) => {
    el.onclick = () => { Storage.setDefaultProfile(el.dataset.pmdef); openProfilesModal(null); render(); };
  });
  modalBox.querySelectorAll('[data-pmedit]').forEach((el) => {
    el.onclick = () => openProfilesModal(el.dataset.pmedit);
  });
  modalBox.querySelectorAll('[data-pmdel]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.pmdel;
      Storage.deleteProfile(id);
      if (state.activeProfileId === id) state.activeProfileId = null;
      if (state.partner2ProfileId === id) state.partner2ProfileId = null;
      openProfilesModal(null); render();
    };
  });
}

function openBackupModal() {
  openModal(`
    <div class="gold bold" style="font-size:17px;margin-bottom:6px">სარეზერვო ასლი (Backup)</div>
    <div class="muted" style="font-size:13px;margin-bottom:12px">თავსებადია Android აპლიკაციის სარეზერვო JSON ფაილთანაც.</div>
    <button class="btn-primary" id="m-exp" style="margin-bottom:8px">ექსპორტი (გადმოწერა JSON)</button>
    <label class="btn-outline" style="display:block;text-align:center;cursor:pointer;margin-bottom:8px">
      იმპორტი (აღდგენა ფაილიდან)
      <input type="file" id="m-imp" accept="application/json,.json" style="display:none" />
    </label>
    <div id="m-bstat" class="green" style="font-size:12.5px;margin-bottom:8px"></div>
    <button class="btn-outline" id="m-close">დახურვა</button>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-exp').onclick = () => {
    const blob = new Blob([Storage.exportBackupJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mtvaris-kalendari-backup.json';
    a.click();
    document.getElementById('m-bstat').textContent = 'ფაილი გადმოიწერა!';
  };
  document.getElementById('m-imp').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const r = Storage.importBackupJson(await f.text());
      state.city = Storage.getCity();
      clearAstroCaches();
      document.getElementById('m-bstat').textContent = `აღდგა: ${r.profiles} პროფილი, ${r.dreams} სიზმარი, ${r.iching} ი-ძინი, ${r.oracleHistory || 0} ორაკული, ${r.dayNotes || 0} შენიშვნა`;
      render();
    } catch {
      document.getElementById('m-bstat').textContent = 'ფაილის წაკითხვა ვერ მოხერხდა.';
    }
  };
}

initGiorgiChat({ openModal, closeModal });

contentEl.addEventListener('click', (e) => {
  const gBtn = e.target.closest('[data-giorgi-ctx]');
  if (!gBtn) return;
  const kind = gBtn.dataset.giorgiCtx;
  const b = state.birth1;
  const bStr = b ? `${b.y}-${pad2(b.m)}-${pad2(b.d)}` : '';
  const dStr = `${state.selYear}-${pad2(state.selMonth)}-${pad2(state.selDay)}`;
  const ctxMap = {
    daydetail: { screenNameKa: `დღის დეტალები (${dStr})`, summaryText: `არჩეული თარიღი: ${dStr}, ქალაქი: ${state.city.nameKa}`, suggestedPrompt: `გამიანალიზე ${dStr}-ის მთვარის დღე და მისი ენერგია ჩემთვის.` },
    myday: { screenNameKa: 'ჩემი დღე', summaryText: `აქტიური დაბადების თარიღი: ${bStr}`, suggestedPrompt: 'რა მელის დღეს ჩემი მთვარის დღისა და პირადი ციკლების მიხედვით?' },
    medical: { screenNameKa: 'სამედიცინო ასტროლოგია', summaryText: `სამედიცინო ასტროლოგიის შემოწმება (${state.city.nameKa})`, suggestedPrompt: 'რომელი დღეებია უახლოეს პერიოდში უკეთესი სამედიცინო და სტომატოლოგიური პროცედურებისთვის?' },
    numerology: { screenNameKa: 'ნუმეროლოგია და ბედის მატრიცა', summaryText: `დაბადება: ${bStr}`, suggestedPrompt: 'გამიანალიზე ჩემი პითაგორას კვადრატი, ბედისწერისა და ნების გრაფიკი და ბედის მატრიცა.' },
    horoscopes: { screenNameKa: 'ჰოროსკოპი / ნატალური რუკა', summaryText: `დაბადება: ${bStr}`, suggestedPrompt: 'გამიანალიზე ჩემი ნატალური რუკა და მიმდინარე ტრანზიტები.' },
    oracles: { screenNameKa: 'ორაკულები', summaryText: `დასტა: ${state.oracleDeck}`, suggestedPrompt: 'დამეხმარე ორაკულის პასუხის გააზრებაში.' },
    dreams: { screenNameKa: 'სიზმრები', summaryText: 'სიზმრების განყოფილება', suggestedPrompt: 'ამიხსენი ჩემი ბოლო სიზმარი მთვარის დღის გათვალისწინებით.' }
  };
  openGiorgiChat(ctxMap[kind] || null);
});

render();
