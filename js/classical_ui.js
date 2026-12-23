import { ZODIAC_KA, ZODIAC_SYMBOLS, pad2 } from './engines.js';
import {
  calcAnnualProfection, calcClassicalAnalysis, calcSecondaryProgressions,
  calcSaturnReturns, calcLunarReturn, calcPatternsAndDominants,
  calcCompositeChart, calcDavisonChart, calcHellenisticLots,
  calcMercuryRetroshades, mercuryShadowStatusOn, calcPersonalLunations
} from './classical_engine.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderMercuryBadgeHtml(dateObj, city) {
  const st = mercuryShadowStatusOn(dateObj, city);
  const col = st.state === 'RETROGRADE' ? '#E68383' : st.state !== 'NONE' ? '#E6C27A' : '#5DD39E';
  return `<div style="margin:8px 0;padding:8px 12px;border-radius:10px;background:${col}22;border:1px solid ${col}66;color:${col};font-size:12px;font-weight:600">${esc(st.labelKa)}</div>`;
}

export function renderPatternsCardHtml(ch, advData, domModern, expanded) {
  const res = calcPatternsAndDominants(ch);
  const shapeText = advData.chartShapes?.[res.chartShape.key];
  const domList = domModern ? res.dominantMod : res.dominantTrad;
  const inner = expanded ? `
    <div class="divider"></div>
    <div style="background:var(--surface-elev);border-radius:10px;padding:10px;margin-bottom:8px">
      <div class="gold bold" style="font-size:13px">რუკის ფორმა: ${esc(shapeText?.title || res.chartShape.key)}</div>
      <div class="muted" style="font-size:11.5px;margin:2px 0">მაქს. შუალედი: ${res.chartShape.maxGapDeg.toFixed(1)}° • რკალი: ${res.chartShape.spanDeg.toFixed(1)}°${res.chartShape.highlightPlanetKa ? ` • ${esc(res.chartShape.highlightPlanetKa)}` : ''}</div>
      ${shapeText ? `<div style="font-size:12px;margin-top:4px">${esc(shapeText.summary)}</div><div class="prose" style="font-size:11.5px;margin-top:4px;opacity:0.9">${esc(shapeText.desc)}</div>` : ''}
    </div>
    <div class="gold bold" style="font-size:12.5px;margin-bottom:5px">ასპექტური ფიგურები (${res.patterns.length})</div>
    ${res.patterns.length ? res.patterns.map((p) => {
      const ov = advData.aspectPatternsOverview?.[p.key];
      return `<div style="background:var(--surface-elev);border-radius:8px;padding:8px;margin-bottom:4px">
        <div class="bold" style="font-size:12px">${esc(p.titleKa)}</div>
        <div class="gold" style="font-size:11.5px">${esc(p.membersKa)}${p.extraKa ? ` • ${esc(p.extraKa)}` : ''}</div>
        ${ov ? `<div class="muted" style="font-size:11px;margin-top:2px">${esc(ov.desc)}</div>` : ''}
      </div>`;
    }).join('') : '<div class="muted" style="font-size:12px;margin-bottom:6px">მკაცრ ორბისში დახურული ფიგურები არ ფიქსირდება.</div>'}
    <div class="row-between" style="margin:8px 0 4px">
      <span class="gold bold" style="font-size:12.5px">დომინანტი პლანეტები</span>
      <div class="chips" style="margin:0">
        <button class="chip ${!domModern ? 'active' : ''}" data-domm="0" style="padding:3px 8px;font-size:10.5px">7 კლას.</button>
        <button class="chip ${domModern ? 'active' : ''}" data-domm="1" style="padding:3px 8px;font-size:10.5px">10 მოდ.</button>
      </div>
    </div>
    ${domList.map((d) => `
      <div style="margin-bottom:5px">
        <div class="row-between" style="font-size:12px"><span>${d.symbol} ${esc(d.nameKa)}</span><b class="gold">${d.percent.toFixed(1)}%</b></div>
        <div style="height:5px;border-radius:4px;background:var(--surface-elev);overflow:hidden;margin-top:2px"><div style="height:100%;width:${Math.min(100, (d.percent / 35) * 100).toFixed(1)}%;background:var(--gold)"></div></div>
      </div>`).join('')}
    <div class="muted" style="font-size:11.5px;margin-top:4px">ხელმოწერის ნიშანი: ${ZODIAC_SYMBOLS[res.signatureSignIndex]} ${ZODIAC_KA[res.signatureSignIndex]}</div>
  ` : '';
  return `<div class="card">
    <div class="row-between clickable" data-cl-tog="patterns">
      <div><div class="gold bold" style="font-size:14.5px">ასპექტური ფიგურები, ფორმა და დომინანტები</div><div class="muted" style="font-size:11.5px">${esc(shapeText?.title || res.chartShape.key)} • ${res.patterns.length} ფიგურა</div></div>
      <span class="muted">${expanded ? '▴' : '▾'}</span>
    </div>${inner}</div>`;
}

export function renderClassicalCardHtml(ch, advData, modTree, expanded) {
  const ca = calcClassicalAnalysis(ch);
  const lots = calcHellenisticLots(ch);
  const edges = modTree ? ca.modDispositorEdges : ca.tradDispositorEdges;
  const finalD = modTree ? ca.modFinalDispositorKa : ca.tradFinalDispositorKa;
  const inner = expanded ? `
    <div class="divider"></div>
    <div style="background:var(--surface-elev);border-radius:10px;padding:9px;margin-bottom:8px">
      <div class="gold bold" style="font-size:13px">${esc(ca.sectLabelKa)}</div>
      ${ca.isDayChart !== null ? `<div style="font-size:11.5px;margin-top:2px">სექტის მნათობი: ${esc(ca.sectLightKa)} • კეთილმყოფელი: ${esc(ca.beneficOfSectKa)} • მავნებელი: ${esc(ca.maleficOfSectKa)}</div>` : ''}
    </div>
    <div class="gold bold" style="font-size:12.5px;margin-bottom:5px">ესენციური ღირსებები (7 კლასიკური პლანეტა)</div>
    ${ca.rows.map((r) => {
      const col = r.score >= 3 ? 'var(--green)' : r.score < 0 ? 'var(--coral)' : 'var(--text)';
      return `<div style="background:var(--surface-elev);border-radius:8px;padding:8px;margin-bottom:4px">
        <div class="row-between" style="font-size:12px"><b>${r.symbol} ${esc(r.nameKa)} — ${ZODIAC_SYMBOLS[r.signIndex]} ${ZODIAC_KA[r.signIndex]} ${r.formattedDeg}</b><b style="color:${col}">${r.score > 0 ? '+' : ''}${r.score}</b></div>
        <div class="muted" style="font-size:11px;margin-top:2px">${esc(r.tagsKa.join(' • '))}</div>
        ${r.solarConditionKa ? `<div class="gold-dim bold" style="font-size:10.5px">☉ ${esc(r.solarConditionKa)}</div>` : ''}
      </div>`;
    }).join('')}
    ${ca.mutualReceptions.length ? `<div class="green bold" style="font-size:12.5px;margin:8px 0 4px">ურთიერთმიღებები</div>${ca.mutualReceptions.map((m) => `<div style="font-size:12px">⇄ ${m.planet1Symbol} ${esc(m.planet1NameKa)} ↔ ${m.planet2Symbol} ${esc(m.planet2NameKa)} (${esc(m.typeKa)})</div>`).join('')}` : ''}
    <div class="row-between" style="margin:8px 0 4px">
      <span class="gold bold" style="font-size:12.5px">დისპოზიტორთა ხე</span>
      <div class="chips" style="margin:0">
        <button class="chip ${!modTree ? 'active' : ''}" data-dtree="0" style="padding:3px 8px;font-size:10.5px">კლას. 7</button>
        <button class="chip ${modTree ? 'active' : ''}" data-dtree="1" style="padding:3px 8px;font-size:10.5px">მოდ. 10</button>
      </div>
    </div>
    <div style="font-size:12px;margin-bottom:4px">ფინალური დისპოზიტორი: <b>${esc(finalD || 'ერთიანი არ არის')}</b></div>
    <div style="background:var(--surface-elev);border-radius:8px;padding:8px;margin-bottom:8px">${edges.map((e) => `<div class="muted" style="font-size:11.5px">${esc(e)}</div>`).join('')}</div>
    <div class="gold bold" style="font-size:12.5px;margin-bottom:5px">7 კლასიკური ჰერმეტული წილი</div>
    ${lots.length ? lots.map((l) => `<div class="row-between" style="background:var(--surface-elev);border-radius:8px;padding:7px 9px;margin-bottom:4px;font-size:11.5px"><div><b>${esc(l.nameKa)}</b><div class="muted" style="font-size:10px">${esc(l.formulaKa)}</div></div><b class="gold">${ZODIAC_SYMBOLS[l.signIndex]} ${ZODIAC_KA[l.signIndex]} ${l.formattedDeg} • ${l.house} ს.</b></div>`).join('') : '<div class="muted" style="font-size:12px">დაბადების დრო უცნობია — არაბული წილებისთვის საჭიროა ზუსტი ASC.</div>'}
    ${advData.methodNotes?.dignities ? `<div class="gold-dim" style="font-size:10.5px;margin-top:6px">${esc(advData.methodNotes.dignities)}</div>` : ''}
  ` : '';
  return `<div class="card">
    <div class="row-between clickable" data-cl-tog="classical">
      <div><div class="gold bold" style="font-size:14.5px">კლასიკური ღირსებები, სექტი და 7 წილი</div><div class="muted" style="font-size:11.5px">${esc(ca.sectLabelKa)}</div></div>
      <span class="muted">${expanded ? '▴' : '▾'}</span>
    </div>${inner}</div>`;
}

export function renderLunationsShadowHtml(ch, todayObj, natalCity, advData) {
  const st = mercuryShadowStatusOn(todayObj, natalCity);
  const periods = calcMercuryRetroshades(todayObj.y, natalCity);
  const lunations = calcPersonalLunations(ch, todayObj, 6, natalCity);
  const stCol = st.state === 'RETROGRADE' ? 'var(--coral)' : st.state !== 'NONE' ? 'var(--gold)' : 'var(--green)';
  return `
    <div class="card card-elev">
      <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">☿ მერკურის ჩრდილის პერიოდები (${todayObj.y})</div>
      <div style="font-size:12.5px;font-weight:600;color:${stCol};margin-bottom:8px">${esc(st.labelKa)}</div>
      ${periods.map((p) => `<div style="background:var(--surface);border-radius:8px;padding:8px;margin-bottom:5px;font-size:11.5px">
        <div>წინა: ${pad2(p.preShadowStart.d)}.${pad2(p.preShadowStart.m)} → ℞ ${pad2(p.stationRetro.d)}.${pad2(p.stationRetro.m)} (${ZODIAC_KA[p.retroSignIndex]} ${p.retroDegFormatted})</div>
        <div class="muted">D ${pad2(p.stationDirect.d)}.${pad2(p.stationDirect.m)} (${ZODIAC_KA[p.directSignIndex]} ${p.directDegFormatted}) → უკანა: ${pad2(p.postShadowEnd.d)}.${pad2(p.postShadowEnd.m)}</div>
      </div>`).join('')}
    </div>
    <div class="card">
      <div class="gold bold" style="font-size:14px;margin-bottom:6px">უახლოესი ახალ/სავსემთვარეობები (6 თვე)</div>
      ${ch.unknownTime ? '<div class="muted" style="font-size:11.5px;margin-bottom:6px">დაბადების დრო უცნობია — ნაჩვენებია ზოდიაქოს გრძედი და ასპექტები.</div>' : ''}
      ${lunations.map((l) => `<div style="background:${l.eclipseLabelKa ? 'rgba(230,131,131,0.14)' : 'var(--surface-elev)'};border-radius:8px;padding:8px;margin-bottom:5px;font-size:12px">
        <div class="row-between"><b>${l.isFullMoon ? '🌕 სავსემთვარეობა' : '🌑 ახალმთვარეობა'} • ${pad2(l.date.d)}.${pad2(l.date.m)}.${l.date.y}</b><b class="gold">${ZODIAC_SYMBOLS[l.signIndex]} ${ZODIAC_KA[l.signIndex]} ${l.formattedDeg}${l.natalHouse ? ` • ${l.natalHouse} ს.` : ''}</b></div>
        ${l.eclipseLabelKa ? `<div class="coral bold" style="font-size:11px">⚠ ${esc(l.eclipseLabelKa)}</div>` : ''}
        ${l.natalContactsKa.length ? `<div class="green" style="font-size:11px">ნატალური კონტაქტი: ${esc(l.natalContactsKa.join(' • '))}</div>` : ''}
      </div>`).join('')}
      ${advData.methodNotes?.retroshade ? `<div class="gold-dim" style="font-size:10.5px;margin-top:6px">${esc(advData.methodNotes.retroshade)}</div>` : ''}
    </div>`;
}

export function renderForecastsTabHtml(ch, todayObj, natalCity, advData, forecastTab) {
  const chips = `<div class="chips" style="margin-bottom:8px">
    <button class="chip ${forecastTab === 0 ? 'active' : ''}" data-fsub="0">წლიური პროფექცია</button>
    <button class="chip ${forecastTab === 1 ? 'active' : ''}" data-fsub="1">მეორადი პროგრესია</button>
  </div>`;
  if (forecastTab === 0) {
    const prof = calcAnnualProfection(ch, todayObj, natalCity);
    if (prof.requiresBirthTime) return `${chips}<div class="card card-elev"><div class="coral" style="font-size:13px">დაბადების ზუსტი საათი აუცილებელია წლიური პროფექციისთვის (გამორთეთ „დრო უცნობია“).</div></div>`;
    return `${chips}<div class="card card-elev">
      <div class="gold bold" style="font-size:14.5px">ელინისტური წლიური პროფექცია (Whole Sign)</div>
      <div class="muted" style="font-size:12px;margin:4px 0 8px">ასაკი: ${prof.age} წ. (${pad2(prof.startDate.d)}.${pad2(prof.startDate.m)}.${prof.startDate.y} – ${pad2(prof.endDate.d)}.${pad2(prof.endDate.m)}.${prof.endDate.y})</div>
      <div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:8px">
        <div class="gold bold" style="font-size:13.5px">გააქტიურებული სახლი: ${prof.house} სახლი (${ZODIAC_SYMBOLS[prof.signIndex]} ${ZODIAC_KA[prof.signIndex]})</div>
        <div style="font-size:12.5px;margin-top:3px">წლის მმართველი: ${prof.lordSymbol} ${esc(prof.lordNameKa)}${prof.lordIsRetro ? ' (R)' : ''} • ნატალურად: ${ZODIAC_KA[prof.lordNatalSignIndex]}, ${prof.lordNatalHouse} სახლი</div>
        ${prof.planetsInHouse.length ? `<div class="green" style="font-size:12px;margin-top:3px">პლანეტები სახლში: ${prof.planetsInHouse.map((p) => `${p.symbol} ${p.nameKa}`).join(', ')}</div>` : ''}
      </div>
      ${prof.lordTransits.length ? `<div class="gold bold" style="font-size:13px;margin-bottom:4px">წლის მმართველის ტრანზიტები (${prof.lordTransits.length})</div>${prof.lordTransits.map((t) => `<div class="row-between" style="background:var(--surface);border-radius:8px;padding:6px 9px;margin-bottom:3px;font-size:11.5px"><span>${pad2(t.date.d)}.${pad2(t.date.m)}.${t.date.y} • ${t.transitSymbol} ${t.transitNameKa} ${t.aspect.symbol} ${prof.lordSymbol}</span><b class="gold">${t.aspect.labelKa} ${t.formattedOrb}</b></div>`).join('')}` : ''}
      <div class="gold bold" style="font-size:13px;margin:8px 0 4px">12-წლიანი გრაფიკი</div>
      ${prof.timeline.map((ti) => `<div class="row-between" style="background:${ti.isCurrent ? 'rgba(242,206,130,0.2)' : 'var(--surface)'};border-radius:6px;padding:5px 9px;margin-bottom:2px;font-size:11.5px"><span class="${ti.isCurrent ? 'gold bold' : ''}">${ti.age} წ. (${ti.year}) — ${ti.house} სახლი</span><span class="muted">${ZODIAC_SYMBOLS[ti.signIndex]} ${ti.lordSymbol} ${esc(ti.lordNameKa)}</span></div>`).join('')}
      ${advData.methodNotes?.profections ? `<div class="gold-dim" style="font-size:10.5px;margin-top:6px">${esc(advData.methodNotes.profections)}</div>` : ''}
    </div>`;
  }
  const sp = calcSecondaryProgressions(ch, todayObj, natalCity);
  const pSun = sp.planets[0], pMoon = sp.planets[1];
  const lp = advData.progressedLunationPhases?.[String(sp.lunationPhaseIndex)];
  return `${chips}<div class="card card-elev">
    <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">მეორადი პროგრესიები (ასაკი: ${sp.ageYears.toFixed(2)} წ.)</div>
    <div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:8px;font-size:12px">
      <div class="gold bold">პროგრ. ლუნაციის ფაზა: ${esc(lp?.title || `${sp.lunationPhaseIndex + 1}/8`)} (${sp.lunationAngleDeg.toFixed(1)}°)</div>
      <div style="margin-top:3px">☽ პროგრ. მთვარე ${ZODIAC_KA[pMoon.signIndex]}-ში: ${pad2(sp.progMoonSignEnter.d)}.${pad2(sp.progMoonSignEnter.m)}.${sp.progMoonSignEnter.y} – ${pad2(sp.progMoonSignExit.d)}.${pad2(sp.progMoonSignExit.m)}.${sp.progMoonSignExit.y}</div>
      ${sp.progAscSignIndex !== null ? `<div class="muted" style="margin-top:2px">ნაიბოდის ASC: ${ZODIAC_SYMBOLS[sp.progAscSignIndex]} ${sp.progAscFormatted} • MC: ${ZODIAC_SYMBOLS[sp.progMcSignIndex]} ${sp.progMcFormatted}</div>` : ''}
    </div>
    ${advData.progressedSunSigns?.[String(pSun.signIndex)] ? `<div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:8px"><div class="gold bold" style="font-size:13px;margin-bottom:4px">☉ პროგრ. მზე ${ZODIAC_KA[pSun.signIndex]}-ში (${pSun.formattedDeg})</div><div class="prose" style="font-size:12px">${esc(advData.progressedSunSigns[String(pSun.signIndex)])}</div></div>` : ''}
    ${advData.progressedMoonSigns?.[String(pMoon.signIndex)] ? `<div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:8px"><div class="gold bold" style="font-size:13px;margin-bottom:4px">☽ პროგრ. მთვარე ${ZODIAC_KA[pMoon.signIndex]}-ში (${pMoon.formattedDeg})</div><div class="prose" style="font-size:12px">${esc(advData.progressedMoonSigns[String(pMoon.signIndex)])}</div></div>` : ''}
    ${!ch.unknownTime && advData.progressedMoonHouses?.[String(pMoon.natalHouse)] ? `<div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:8px"><div class="gold bold" style="font-size:13px;margin-bottom:4px">☽ პროგრ. მთვარე ${pMoon.natalHouse} ნატალურ სახლში</div><div class="prose" style="font-size:12px">${esc(advData.progressedMoonHouses[String(pMoon.natalHouse)])}</div></div>` : ''}
    <div class="gold bold" style="font-size:13px;margin-bottom:4px">აქტიური პროგრესირებული ასპექტები (≤1°30′)</div>
    ${sp.aspects.length ? sp.aspects.map((a) => `<div class="row-between" style="background:var(--surface);border-radius:8px;padding:6px 9px;margin-bottom:3px;font-size:11.5px"><span>P.${a.progSymbol} ${esc(a.progNameKa)} ${a.type.symbol} N.${a.natalSymbol} ${esc(a.natalNameKa)}</span><b class="gold">${a.type.labelKa} ${a.formattedOrb}</b></div>`).join('') : '<div class="muted" style="font-size:12px">მჭიდრო პროგრესირებული ასპექტები არ ფიქსირდება.</div>'}
    ${advData.methodNotes?.progressions ? `<div class="gold-dim" style="font-size:10.5px;margin-top:6px">${esc(advData.methodNotes.progressions)}</div>` : ''}
  </div>`;
}

export function renderExtraReturnHtml(ch, todayObj, natalCity, advData, returnSubTab, renderWheelSvg) {
  if (returnSubTab === 1) {
    const passes = calcSaturnReturns(ch, natalCity);
    return `<div class="card card-elev">
      <div class="gold bold" style="font-size:14.5px;margin-bottom:8px">♄ სატურნის დაბრუნება (Saturn Return)</div>
      ${[1, 2, 3].map((c) => {
        const list = passes.filter((x) => x.cycleNumber === c);
        if (!list.length) return '';
        return `<div style="background:var(--surface);border-radius:10px;padding:10px;margin-bottom:6px">
          <div class="gold bold" style="font-size:13px;margin-bottom:4px">მე-${c} სატურნის დაბრუნება (${list.length} შეხება)</div>
          ${list.map((p) => `<div style="font-size:12px">• ${pad2(p.d)}.${pad2(p.m)}.${p.y} ${pad2(p.h)}:${pad2(p.min)} — ${ZODIAC_KA[p.signIndex]} ${p.formattedDeg} ${p.isRetrograde ? '(R რეტროგრადული)' : '(პირდაპირი)'}</div>`).join('')}
        </div>`;
      }).join('')}
      ${advData.methodNotes?.returns ? `<div class="gold-dim" style="font-size:10.5px">${esc(advData.methodNotes.returns)}</div>` : ''}
    </div>`;
  }
  const lr = calcLunarReturn(ch, todayObj, natalCity);
  return `<div class="card card-elev">
    <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">☽ მთვარის დაბრუნება (Lunar Return)</div>
    <div class="muted" style="font-size:12px">წინა: ${pad2(lr.prevDate.d)}.${pad2(lr.prevDate.m)}.${lr.prevDate.y} ${pad2(lr.prevDate.h)}:${pad2(lr.prevDate.min)}</div>
    <div class="gold bold" style="font-size:13px;margin:3px 0">შემდეგი: ${pad2(lr.nextDate.d)}.${pad2(lr.nextDate.m)}.${lr.nextDate.y} ${pad2(lr.nextDate.h)}:${pad2(lr.nextDate.min)} (${esc(natalCity.nameKa)})</div>
    <div style="font-size:12px">ASC: ${ZODIAC_SYMBOLS[lr.chart.ascSignIndex]} ${ZODIAC_KA[lr.chart.ascSignIndex]} ${lr.chart.ascFormatted} • MC: ${ZODIAC_SYMBOLS[lr.chart.mcSignIndex]} ${ZODIAC_KA[lr.chart.mcSignIndex]}</div>
  </div><div class="card">${renderWheelSvg(lr.chart)}</div>`;
}

export function renderCompositeDavisonHtml(p1, p2, houseSys, advData, isDavison, renderWheelSvg) {
  const rc = isDavison ? calcDavisonChart(p1, p2, houseSys) : calcCompositeChart(p1, p2, houseSys);
  const bd = rc.birth;
  return `<div class="card card-elev">
    <div class="gold bold" style="font-size:14.5px;margin-bottom:6px">${isDavison ? 'დევისონის რუკა (დრო-სივრცის შუაწერტილი)' : 'კომპოზიტური რუკა (წრიული შუაწერტილები)'}</div>
    ${isDavison && bd ? `<div style="font-size:12px;margin-bottom:4px">შუა თარიღი: ${pad2(bd.d)}.${pad2(bd.m)}.${bd.y} ${pad2(rc.hour)}:${pad2(rc.minute)} UTC • ${esc(rc.city.nameKa)}</div>` : ''}
    <div class="gold" style="font-size:12px;margin-bottom:6px">ASC: ${ZODIAC_SYMBOLS[rc.ascSignIndex]} ${ZODIAC_KA[rc.ascSignIndex]} ${rc.ascFormatted} • MC: ${ZODIAC_SYMBOLS[rc.mcSignIndex]} ${ZODIAC_KA[rc.mcSignIndex]}</div>
    ${renderWheelSvg(rc)}
    <div class="gold bold" style="font-size:13px;margin:8px 0 4px">ურთიერთობის პლანეტები</div>
    ${rc.planets.slice(0, 10).map((p) => `<div class="row-between" style="padding:3px 0;font-size:12px"><span>${p.symbol} ${esc(p.nameKa)} — ${ZODIAC_SYMBOLS[p.signIndex]} ${ZODIAC_KA[p.signIndex]} ${p.formattedDeg}</span>${rc.unknownTime ? '' : `<b class="gold">${p.house} სახლი</b>`}</div>`).join('')}
    <div class="gold bold" style="font-size:13px;margin:8px 0 4px">ასპექტები (${rc.aspects.length})</div>
    ${rc.aspects.slice(0, 14).map((a) => `<div class="row-between" style="background:var(--surface);border-radius:8px;padding:6px 9px;margin-bottom:3px;font-size:11.5px"><span>${a.planet1Symbol} ${esc(a.planet1NameKa)} ${a.type.symbol} ${a.planet2Symbol} ${esc(a.planet2NameKa)}</span><b class="gold">${a.type.labelKa} ${a.formattedOrb}</b></div>`).join('')}
    ${advData.methodNotes?.composite_davison ? `<div class="gold-dim" style="font-size:10.5px;margin-top:6px">${esc(advData.methodNotes.composite_davison)}</div>` : ''}
  </div>`;
}
