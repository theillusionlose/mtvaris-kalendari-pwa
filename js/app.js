import { CITIES, Storage, cityDisplayTitle, getNowInCity } from './storage.js';
import {
  MONTHS_KA, ZODIAC_KA, ZODIAC_SYMBOLS, CELL_TITLES_KA, CELL_SHORT_KA,
  RUNE_SYMBOLS, EASTERN_SYMBOLS, FAV_LABEL, FAV_COLOR,
  daysInMonth, formatLunarDayOrdinal, formatLunarDayShort, fmtTime, pad2,
  clearAstroCaches, computeLunarMonth, computeLunarDay,
  haircutRating, gardenRating,
  computePlanetarySchedule, getCurrentPlanetarySlot, computeAstroEvents,
  calcNumerology, calcCompatibility, calcDestinyWillGraph, calcHoroscopes,
  calcLoveYearly, calcLoveRelationship, isRedSuit, moonPhaseSvg
} from './engines.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const jsonCache = new Map();
async function loadJson(file) {
  if (jsonCache.has(file)) return jsonCache.get(file);
  const res = await fetch(`./assets/${file}`);
  const data = await res.json();
  jsonCache.set(file, data);
  return data;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = {
  tab: 'calendar',
  city: Storage.getCity(),
  // Calendar sub-navigation
  calView: 'years', // years | months | days | detail
  showAllYears: false,
  selYear: null,
  selMonth: null,
  selDay: null,
  detailTab: 'desc', // desc | hours | astro
  detailLunarDay: null,
  dayFilter: 'all', // all | haircut | garden
  expandedHour: null,
  expandedRetro: null,
  // Numerology
  numTab: 'personal', // personal | compat
  birth1: (() => {
    const p = Storage.getDefaultProfile();
    if (p) { const [y, m, d] = p.birthDate.split('-').map(Number); return { y, m, d }; }
    return { y: 1990, m: 5, d: 15 };
  })(),
  birth2: { y: 1992, m: 8, d: 22 },
  selCell: 1,
  dwGuideOpen: false,
  // Horoscopes
  horoTopTab: 'five', // five | lovecards
  horoSys: 'eastern',
  loveSubMode: 'personal', // personal | rel
  // Oracles
  oracleDeck: 'iching', // iching | lenormand | angels | osho
  ichingSubTab: 'cast', // cast | library | history
  ichingQuestion: '',
  ichingTosses: [],
  ichingSaved: false,
  ichingSearch: '',
  cardMode: 'daily', // daily | three
  dailyRevealed: {},
  threeCards: {},
  threeRevealed: {},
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

// Live 30s refresh when on Calendar home or Day Detail
setInterval(() => {
  if (state.tab === 'calendar' && (state.calView === 'years' || (state.calView === 'detail' && state.detailTab === 'hours'))) {
    render();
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
        <button class="icon-btn" id="btn-backup" title="სარეზერვო ასლი">☁</button>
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
    document.getElementById('btn-backup').onclick = openBackupModal;
    document.getElementById('btn-today').onclick = () => {
      state.selYear = now.year; state.selMonth = now.month; state.selDay = now.day;
      state.detailTab = 'desc'; state.detailLunarDay = null; state.calView = 'detail';
      window.scrollTo(0, 0); render();
    };
    document.getElementById('yr-recent').onclick = () => { state.showAllYears = false; render(); };
    document.getElementById('yr-all').onclick = () => { state.showAllYears = true; render(); };
    contentEl.querySelectorAll('[data-year]').forEach((el) => {
      el.onclick = () => { state.selYear = +el.dataset.year; state.calView = 'months'; window.scrollTo(0, 0); render(); };
    });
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
      el.onclick = () => { state.selDay = +el.dataset.day; state.detailTab = 'desc'; state.detailLunarDay = null; state.calView = 'detail'; window.scrollTo(0, 0); render(); };
    });
    return;
  }

  // DETAIL VIEW
  const y = state.selYear, m = state.selMonth, d = state.selDay;
  const info = computeLunarDay(y, m, d, state.city);
  const isToday = y === now.year && m === now.month && d === now.day;
  const nowMin = now.hour * 60 + now.minute;

  if (!state.detailLunarDay || !info.allLunarDays.includes(state.detailLunarDay)) {
    state.detailLunarDay = info.transitions.length ? info.transitions[info.transitions.length - 1].lunarDay : info.startLunarDay;
  }

  let bodyHtml = '';
  if (state.detailTab === 'desc') {
    const lunarDays = await loadJson('lunar_days_ka.json');
    const desc = lunarDays.find((x) => x.day === state.detailLunarDay);
    const hc = haircutRating(info), gd = gardenRating(info);
    bodyHtml = `
      <div class="card card-elev">
        <div class="row">
          ${moonPhaseSvg(info.phaseAngleDeg, 56)}
          <div class="col flex1">
            <div class="gold bold" style="font-size:15px">${info.phaseNameKa} • ${info.illuminationPercent}%</div>
            <div style="font-size:13.5px;margin-top:3px">ზოდიაქო: ${ZODIAC_SYMBOLS[info.zodiacSignIndexAtNoon]} ${ZODIAC_KA[info.zodiacSignIndexAtNoon]}</div>
            ${info.zodiacTransition ? `<div class="muted" style="font-size:12px">${fmtTime(info.zodiacTransition.minutes)}-დან → ${ZODIAC_SYMBOLS[info.zodiacTransition.signIndex]} ${ZODIAC_KA[info.zodiacTransition.signIndex]}</div>` : ''}
          </div>
        </div>
        <div class="row" style="margin-top:12px">
          <div class="pill-badge" style="background:${FAV_COLOR[hc]}22;border:1px solid ${FAV_COLOR[hc]}66;color:${FAV_COLOR[hc]}">✂ თმის შეჭრა<br>${FAV_LABEL[hc]}</div>
          <div class="pill-badge" style="background:${FAV_COLOR[gd]}22;border:1px solid ${FAV_COLOR[gd]}66;color:${FAV_COLOR[gd]}">🌱 მებაღეობა<br>${FAV_LABEL[gd]}</div>
        </div>
        <div class="muted" style="font-size:10.5px;margin-top:6px;line-height:1.35">შეფასება: ზოგადი მთვარის ასტროლოგიის წესებით (მთვარის დღე + ზოდიაქო + ფაზა; tragos.ru-ს კონკრეტული დღის ტექსტი არ არის)</div>
        <div class="divider"></div>
        <div class="muted" style="font-size:12px;margin-bottom:4px">მთვარის დღეების განრიგი (${esc(state.city.nameKa)}):</div>
        <div style="font-size:13.5px">• 00:00-დან — მთვარის ${formatLunarDayOrdinal(info.startLunarDay)}</div>
        ${info.transitions.map((t) => `<div class="gold bold" style="font-size:13.5px;margin-top:2px">• ${fmtTime(t.minutes)}-დან — მთვარის ${formatLunarDayOrdinal(t.lunarDay)}${t.isNewMoon ? ' (ახალი მთვარე)' : ''}</div>`).join('')}
      </div>

      ${info.allLunarDays.length > 1 ? `
        <div class="chips">
          ${info.allLunarDays.map((ld) => `<button class="chip ${ld === state.detailLunarDay ? 'active' : ''}" data-ld="${ld}">მთვარის ${formatLunarDayOrdinal(ld)}</button>`).join('')}
        </div>` : ''}

      ${desc ? `
        <div class="gold bold" style="font-size:17px;margin:4px 0 8px">მთვარის ${formatLunarDayOrdinal(desc.day)} — განმარტება</div>
        <img class="banner-img" src="./assets/img/lunar/${desc.day}.jpg" alt="მთვარის ${desc.day} დღე" loading="lazy" />
        <div class="card">
          ${desc.symbols ? `<div class="gold-dim bold" style="font-size:12px">სიმბოლოები</div><div style="font-size:14px;margin-bottom:8px">${esc(desc.symbols)}</div>` : ''}
          ${desc.stones ? `<div class="gold-dim bold" style="font-size:12px">ქვები</div><div style="font-size:14px">${esc(desc.stones)}</div>` : ''}
        </div>
        ${desc.sections.map((s) => `
          <div class="card">
            <div class="gold bold" style="font-size:15.5px;margin-bottom:6px">${esc(s.title)}</div>
            <div class="prose">${esc(s.text)}</div>
          </div>`).join('')}
        <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">განმარტება: tragos.ru/lunar-calendar • დროები: Jean Meeus (ELP-2000)</div>
      ` : ''}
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
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">განმარტებები: tragos.ru/astrology • ეფემერიდები: JPL J2000 (Standish 1992)</div>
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

  document.getElementById('btn-back').onclick = () => { state.calView = 'days'; render(); };
  const shiftDay = (delta) => {
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    const ny = dt.getUTCFullYear();
    if (ny < 1801 || ny > 2046) return;
    state.selYear = ny; state.selMonth = dt.getUTCMonth() + 1; state.selDay = dt.getUTCDate();
    state.detailLunarDay = null; state.expandedHour = null; state.expandedRetro = null;
    render();
  };
  document.getElementById('day-prev').onclick = () => shiftDay(-1);
  document.getElementById('day-next').onclick = () => shiftDay(1);
  contentEl.querySelectorAll('[data-dt]').forEach((b) => { b.onclick = () => { state.detailTab = b.dataset.dt; render(); }; });
  contentEl.querySelectorAll('[data-ld]').forEach((b) => { b.onclick = () => { state.detailLunarDay = +b.dataset.ld; render(); }; });
  contentEl.querySelectorAll('[data-hr]').forEach((el) => { el.onclick = () => { const i = +el.dataset.hr; state.expandedHour = state.expandedHour === i ? null : i; render(); }; });
  contentEl.querySelectorAll('[data-retro]').forEach((el) => { el.onclick = () => { const id = el.dataset.retro; state.expandedRetro = state.expandedRetro === id ? null : id; render(); }; });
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
        const [py, pm, pd] = p.birthDate.split('-');
        return `<span class="chip ${isDef ? 'active' : ''}">
          <span data-def="${p.id}">${isDef ? '★' : '☆'}</span>
          <span data-pick="${p.birthDate}">${esc(p.name)} (${pd}.${pm}.${py})</span>
          <span data-del="${p.id}" style="opacity:0.7">✕</span>
        </span>`;
      }).join('')}
    </div>` : '';

  let body = '';
  if (state.numTab === 'personal') {
    const p = calcNumerology(state.birth1.y, state.birth1.m, state.birth1.d);
    const dw = calcDestinyWillGraph(state.birth1.y, state.birth1.m, state.birth1.d, now);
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

      ${lp ? `<div class="card"><div class="gold bold" style="font-size:15.5px;margin-bottom:6px">ბედის რიცხვი: ${esc(lp.title)}</div><div class="prose">${esc(lp.text)}</div></div>` : ''}
      ${psy ? `<div class="card"><div class="gold bold" style="font-size:15.5px;margin-bottom:6px">ფსიქოენერგეტიკა: ${esc(psy.title)}</div><div class="prose">${esc(psy.text)}</div></div>` : ''}
      <div class="gold-dim" style="font-size:11.5px;margin:4px 0 8px">წყარო: tragos.ru/numerology (პითაგორას კვადრატი, ბედის რიცხვი, ფსიქოენერგეტიკა)</div>
    `;
  } else {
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
  }

  contentEl.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">ნუმეროლოგია</h1><div class="subtitle">პითაგორას კვადრატი • ბედის რიცხვი • შეთავსებადობა</div></div></div>
    <div class="tabs">
      <button class="tab-btn ${state.numTab === 'personal' ? 'active' : ''}" data-nt="personal">პირადი ანალიზი</button>
      <button class="tab-btn ${state.numTab === 'compat' ? 'active' : ''}" data-nt="compat">შეთავსებადობა</button>
    </div>
    ${body}
  `;

  contentEl.querySelectorAll('[data-nt]').forEach((b) => { b.onclick = () => { state.numTab = b.dataset.nt; render(); }; });
  contentEl.querySelectorAll('[data-cell]').forEach((el) => { el.onclick = () => { state.selCell = +el.dataset.cell; render(); }; });
  contentEl.querySelectorAll('[data-pick]').forEach((el) => {
    el.onclick = () => { const [y, m, d] = el.dataset.pick.split('-').map(Number); state.birth1 = { y, m, d }; render(); };
  });
  contentEl.querySelectorAll('[data-def]').forEach((el) => { el.onclick = () => { Storage.setDefaultProfile(el.dataset.def); render(); }; });
  contentEl.querySelectorAll('[data-del]').forEach((el) => { el.onclick = () => { Storage.deleteProfile(el.dataset.del); render(); }; });

  const bindDate = (prefix, targetKey) => {
    const dEl = document.getElementById(`${prefix}-d${targetKey === 'birth1' ? 1 : 2}`);
    const mEl = document.getElementById(`${prefix}-m${targetKey === 'birth1' ? 1 : 2}`);
    const yEl = document.getElementById(`${prefix}-y${targetKey === 'birth1' ? 1 : 2}`);
    if (!dEl) return;
    const onCh = () => {
      const parsed = parseDateInputs(dEl.value, mEl.value, yEl.value);
      if (parsed) { state[targetKey] = parsed; render(); }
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
      ${profiles.length ? `<div class="chips">${profiles.map((p) => `<button class="chip" data-hpick="${p.birthDate}">${esc(p.name)}</button>`).join('')}</div>` : ''}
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
  } else {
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
  }

  contentEl.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">ჰოროსკოპი და ბარათები</h1><div class="subtitle">5 ჰოროსკოპი • 53 ბედის ბარათი</div></div></div>
    <div class="tabs">
      <button class="tab-btn ${state.horoTopTab === 'five' ? 'active' : ''}" data-ht="five">5-ერთში ჰოროსკოპი</button>
      <button class="tab-btn ${state.horoTopTab === 'lovecards' ? 'active' : ''}" data-ht="lovecards">ბედის ბარათები</button>
    </div>
    ${body}
  `;

  contentEl.querySelectorAll('[data-ht]').forEach((b) => { b.onclick = () => { state.horoTopTab = b.dataset.ht; render(); }; });
  contentEl.querySelectorAll('[data-hsys]').forEach((el) => { el.onclick = () => { state.horoSys = el.dataset.hsys; render(); }; });
  contentEl.querySelectorAll('[data-hpick]').forEach((b) => { b.onclick = () => { const [y, m, d] = b.dataset.hpick.split('-').map(Number); state.birth1 = { y, m, d }; render(); }; });
  contentEl.querySelectorAll('[data-lm]').forEach((b) => { b.onclick = () => { state.loveSubMode = b.dataset.lm; render(); }; });
  contentEl.querySelectorAll('[data-lcard]').forEach((el) => { el.onclick = () => window.__openLoveCard?.(+el.dataset.lcard); });

  const hSaveBtn = document.getElementById('btn-h-save-prof');
  if (hSaveBtn) hSaveBtn.onclick = () => openSaveProfileModal(state.birth1);

  const hd = document.getElementById('h-d1');
  if (hd) {
    const hm = document.getElementById('h-m1'), hy = document.getElementById('h-y1');
    const onCh = () => { const p = parseDateInputs(hd.value, hm.value, hy.value); if (p) { state.birth1 = p; render(); } };
    hd.onchange = onCh; hm.onchange = onCh; hy.onchange = onCh;
  }
  const ld = document.getElementById('l-d2');
  if (ld) {
    const lm = document.getElementById('l-m2'), ly = document.getElementById('l-y2');
    const onCh = () => { const p = parseDateInputs(ld.value, lm.value, ly.value); if (p) { state.birth2 = p; render(); } };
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

    if (state.cardMode === 'daily') {
      body = `
        <div class="chips">
          <button class="chip active" data-cm="daily">დღის ბარათი</button>
          <button class="chip" data-cm="three">3-ბარათიანი გაშლა</button>
        </div>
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
          </div>`}
      `;
    } else {
      const drawn = state.threeCards[state.oracleDeck] || [];
      const revSet = state.threeRevealed[state.oracleDeck] || new Set();
      const posNames = ['1. წარსული (მიზეზი)', '2. აწმყო (მიმდინარე მდგომარეობა)', '3. მომავალი (განვითარება და რჩევა)'];
      body = `
        <div class="chips">
          <button class="chip" data-cm="daily">დღის ბარათი</button>
          <button class="chip active" data-cm="three">3-ბარათიანი გაშლა</button>
        </div>
        <div class="card card-elev">
          <div class="input-row">
            <button class="btn-primary" id="btn-draw-3">↻ ${drawn.length ? 'თავიდან გაშლა' : '3 ბარათის გაშლა'}</button>
            ${drawn.length === 3 && revSet.size < 3 ? '<button class="btn-outline" id="btn-rev-all">ყველას გახსნა</button>' : ''}
          </div>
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
        render();
      };
    }
    window.__dayKey = dayKey;
  }

  contentEl.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">ორაკულები</h1><div class="subtitle">ი-ძინი • ლენორმანი • ანგელოზები • ოშო ძენ ტარო</div><div class="gold-dim" style="font-size:11px;margin-top:2px">წყარო: tragos.ru/gadaniya (ტექსტები და ილუსტრაციები)</div></div></div>
    <div class="chips">${decks.map(([id, lbl]) => `<button class="chip ${state.oracleDeck === id ? 'active' : ''}" data-od="${id}">${lbl}</button>`).join('')}</div>
    ${body}
  `;

  contentEl.querySelectorAll('[data-od]').forEach((b) => { b.onclick = () => { state.oracleDeck = b.dataset.od; render(); }; });
  contentEl.querySelectorAll('[data-ist]').forEach((b) => { b.onclick = () => { state.ichingSubTab = b.dataset.ist; render(); }; });
  contentEl.querySelectorAll('[data-cm]').forEach((b) => { b.onclick = () => { state.cardMode = b.dataset.cm; render(); }; });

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
    <div class="page-header"><div><h1 class="page-title">სიზმრები</h1><div class="subtitle">120 სიმბოლოს ლექსიკონი • მთვარის სიზმრების დღიური</div><div class="gold-dim" style="font-size:11px;margin-top:2px">წყარო: კლასიკური სიზმრების სიმბოლიკის ოფლაინ-კრებული (არ არის გადმოტანილი tragos.ru/sonnik-დან)</div></div></div>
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
  openModal(`
    <div class="gold bold" style="font-size:18px;margin-bottom:10px">აირჩიე ქალაქი / დრო</div>
    ${CITIES.map((c) => `
      <div class="row-between clickable" data-selcity="${c.id}" style="padding:10px 12px;border-radius:10px;margin-bottom:6px;background:${c.id === state.city.id ? 'rgba(242,206,130,0.2)' : 'var(--surface)'};border:1px solid ${c.id === state.city.id ? 'var(--gold)' : 'var(--border)'}">
        <span class="${c.id === state.city.id ? 'gold bold' : ''}">${c.nameKa}</span>
        <span class="muted" style="font-size:12px">${cityDisplayTitle(c).split('(')[1].replace(')', '')}</span>
      </div>`).join('')}
    <button class="btn-outline" id="m-close" style="margin-top:8px">დახურვა</button>
  `);
  document.getElementById('m-close').onclick = closeModal;
  modalBox.querySelectorAll('[data-selcity]').forEach((el) => {
    el.onclick = () => {
      const c = CITIES.find((x) => x.id === el.dataset.selcity);
      if (c) { Storage.setCity(c); state.city = c; clearAstroCaches(); closeModal(); render(); }
    };
  });
}

function openSaveProfileModal(birth) {
  openModal(`
    <div class="gold bold" style="font-size:17px;margin-bottom:6px">პროფილის შენახვა</div>
    <div class="muted" style="font-size:13px;margin-bottom:10px">თარიღი: ${pad2(birth.d)}.${pad2(birth.m)}.${birth.y}</div>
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
      Storage.addProfile(nm, `${birth.y}-${pad2(birth.m)}-${pad2(birth.d)}`);
      closeModal(); render();
    }
  };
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
      document.getElementById('m-bstat').textContent = `აღდგა: ${r.profiles} პროფილი, ${r.dreams} სიზმარი, ${r.iching} ი-ძინი`;
      render();
    } catch {
      document.getElementById('m-bstat').textContent = 'ფაილის წაკითხვა ვერ მოხერხდა.';
    }
  };
}

render();
