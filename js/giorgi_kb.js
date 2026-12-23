// Georgian BM25 + Mkhedruli/Mtavruli normalization + stemmer + 3-gram tie-breaker
// Indexes all 21 JSON knowledge bases + hardcoded engine rules. Browser & Node compatible.

const K1 = 1.5;
const B = 0.75;

const KA_SUFFIXES = [
  'ებისთვის', 'ებისგან', 'ებისკენ', 'ებთან', 'ებში', 'ების', 'ებით',
  'ები', 'თვის', 'თან', 'დან', 'გან', 'კენ', 'ში', 'ზე', 'ის', 'ით', 'მა', 'ს', 'ი'
];

const STOP_WORDS = new Set([
  'და', 'ან', 'რომ', 'არის', 'იყო', 'არ', 'ვერ', 'თუ', 'რა', 'ვინ', 'სად', 'როგორ',
  'როდის', 'რატომ', 'ეს', 'ის', 'ამ', 'იმ', 'ჩემი', 'შენი', 'მისი', 'ჩვენი', 'მათი',
  'the', 'and', 'or', 'is', 'are', 'of', 'to', 'in', 'for', 'a', 'an', 'on', 'at', 'with', 'what', 'how'
]);

const SYNONYMS = {
  'მზე': ['sun', 'solar'], sun: ['მზე'],
  'მთვარ': ['moon', 'lunar'], moon: ['მთვარ'],
  'მერკურ': ['mercury'], mercury: ['მერკურ'],
  'ვენერ': ['venus'], venus: ['ვენერ'],
  'მარს': ['mars'], mars: ['მარს'],
  'იუპიტერ': ['jupiter'], jupiter: ['იუპიტერ'],
  'სატურნ': ['saturn'], saturn: ['სატურნ'],
  'ურან': ['uranus'], uranus: ['ურან'],
  'ნეპტუნ': ['neptune'], neptune: ['ნეპტუნ'],
  'პლუტონ': ['pluto'], pluto: ['პლუტონ'],
  'ქირონ': ['chiron'], chiron: ['ქირონ'],
  'ლილიტ': ['lilith'], lilith: ['ლილიტ'],
  'ასცენდენტ': ['ascendant', 'asc'], ascendant: ['ასცენდენტ'],
  'ტრანზიტ': ['transit'], transit: ['ტრანზიტ'],
  'პროფექც': ['profection'], profection: ['პროფექც'],
  'პროგრეს': ['progression', 'progressed'], progression: ['პროგრეს'],
  'რეტროგრად': ['retrograde'], retrograde: ['რეტროგრად'],
  'დაბნელებ': ['eclipse'], eclipse: ['დაბნელებ'],
  'სინასტრ': ['synastry', 'შეთავსებ'], synastry: ['სინასტრ'],
  'ვოკ': ['void', 'course', 'კურს'],
  'კბილ': ['dental', 'სტომატოლოგ'], 'სტომატოლოგ': ['dental', 'კბილ'],
  'ოპერაცი': ['surgery', 'ქირურგ'], 'ქირურგ': ['surgery', 'ოპერაცი'],
  'მატრიც': ['matrix', 'ბედ'], 'არკან': ['arcana'],
  'პითაგორ': ['pythagoras', 'psychomatrix'], 'ფსიქომატრიც': ['pythagoras', 'პითაგორ'],
  'რუნ': ['rune'], 'დრუიდ': ['druid'], 'მაი': ['mayan'],
  'აღმოსავლ': ['eastern'], 'ტარ': ['taro', 'tarot'],
  'ლენორმან': ['lenormand'], 'ოშ': ['osho', 'zen'], 'ანგელოზ': ['angel'],
  'იძინ': ['iching', 'ჰექსაგრამ'], 'ჰექსაგრამ': ['iching', 'იძინ'],
  'სიზმარ': ['dream'], 'სიზმრ': ['dream', 'სიზმარ'],
  'კარმ': ['karma', 'karmic'], 'ჩაკრ': ['chakra']
};

export const ASSET_FILES = [
  'lunar_days_ka.json', 'planetary_hours_ka.json', 'astro_events_ka.json',
  'numerology_core_ka.json', 'pythagoras_ka.json', 'destiny_matrix_ka.json',
  'horo_eastern_ka.json', 'horo_druid_ka.json', 'horo_mayan_ka.json',
  'horo_runes_ka.json', 'horo_taro_ka.json', 'astro_seek_natal_ka.json',
  'astro_seek_forecasts_ka.json', 'astro_seek_advanced_ka.json',
  'lovecards_ka.json', 'iching_ka.json', 'oracle_lenormand_ka.json',
  'oracle_angels_ka.json', 'oracle_osho_ka.json', 'dreams_lunar_ka.json',
  'dreams_dictionary_ka.json'
];

export function normalizeKa(input) {
  const s = String(input || '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0x1C90 && code <= 0x1CBF) out += String.fromCharCode(code - 0x1C90 + 0x10D0);
    else if (code >= 65 && code <= 90) out += String.fromCharCode(code + 32);
    else if ((code >= 0x10D0 && code <= 0x10FF) || (code >= 97 && code <= 122) || (code >= 48 && code <= 57)) out += s[i];
    else out += ' ';
  }
  return out;
}

export function stemKa(tok) {
  if (tok.length <= 3) return tok;
  for (const sfx of KA_SUFFIXES) {
    if (tok.endsWith(sfx) && tok.length - sfx.length >= 3) {
      return tok.slice(0, -sfx.length);
    }
  }
  return tok;
}

function tokenize(norm) {
  const out = [];
  for (const raw of norm.split(' ')) {
    if (raw.length < 2 || STOP_WORDS.has(raw)) continue;
    out.push(stemKa(raw));
  }
  return out;
}

function charTrigrams(norm) {
  const set = new Set();
  for (const w of norm.split(' ')) {
    if (w.length < 3 || STOP_WORDS.has(w)) continue;
    const lim = Math.min(w.length - 2, 12);
    for (let i = 0; i < lim; i++) set.add(w.slice(i, i + 3));
  }
  return set;
}

function flattenText(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return val.map(flattenText).filter(Boolean).join('\n');
  if (typeof val === 'object') {
    const parts = [];
    for (const [k, v] of Object.entries(val)) {
      if (k === 'image' || k === 'id' || k === 'code') continue;
      const p = flattenText(v);
      if (p) parts.push(p);
    }
    return parts.join(' • ');
  }
  return String(val);
}

function addObjEntries(out, obj, prefix, domain, titlePrefix, sourceLabel, sourceUrl) {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) {
    const title = (v && typeof v === 'object' && v.title) ? v.title : `${titlePrefix}: ${k}`;
    const text = flattenText(v);
    if (text) out.push({ id: `${prefix}_${k}`, domain, title, text, sourceLabel, sourceUrl });
  }
}

function addArrEntries(out, arr, prefix, domain, titleField, sourceLabel, sourceUrl) {
  if (!Array.isArray(arr)) return;
  arr.forEach((v, i) => {
    if (!v || typeof v !== 'object') return;
    const title = v[titleField] || `${domain} #${i + 1}`;
    const text = flattenText(v);
    if (text) out.push({ id: `${prefix}_${i}`, domain, title, text, sourceLabel, sourceUrl });
  });
}

function extractPassagesFromAssets(map) {
  const out = [];

  const lunar = map['lunar_days_ka.json'];
  if (Array.isArray(lunar)) {
    lunar.forEach((o, i) => {
      const day = o.day || i + 1;
      const secs = (o.sections || []).map((s) => `${s.title || ''}: ${s.text || ''}`).join('\n');
      const body = `სიმბოლოები: ${o.symbols || ''}\nქვები: ${o.stones || ''}\n${secs}`.trim();
      out.push({ id: `lunar_${day}`, domain: 'lunar_days', title: `მთვარის ${day}-ე დღე`, text: body, sourceLabel: 'Tragos.ru — მთვარის კალენდარი', sourceUrl: 'https://tragos.ru/lunar-calendar/' });
    });
  }

  const ph = map['planetary_hours_ka.json'];
  if (Array.isArray(ph)) {
    ph.forEach((o, i) => {
      const body = `${o.summary || ''}\n${o.description || ''}\nრეკომენდებულია: ${flattenText(o.recommended)}\nარ არის რეკომენდებული: ${flattenText(o.notRecommended)}`.trim();
      out.push({ id: `ph_${i}`, domain: 'planetary_hours', title: o.nameKa || o.planetNameKa || 'პლანეტური საათი', text: body, sourceLabel: 'Tragos.ru — პლანეტური საათები', sourceUrl: 'https://tragos.ru/' });
    });
  }

  const ev = map['astro_events_ka.json'];
  if (ev) {
    if (ev.voidOfCourse) out.push({ id: 'ev_voc', domain: 'astro_events', title: 'მთვარე კურსის გარეშე (VoC)', text: flattenText(ev.voidOfCourse), sourceLabel: 'Tragos.ru / Astro-Seek — ასტრო მოვლენები', sourceUrl: 'https://tragos.ru/' });
    addObjEntries(out, ev.retrograde, 'ev_ret', 'astro_events', 'რეტროგრადული', 'Astro-Seek / Tragos.ru — რეტროგრადული პლანეტები', 'https://www.astro-seek.com/');
  }

  const num = map['numerology_core_ka.json'];
  if (num) {
    addObjEntries(out, num.lifePath, 'num_lp', 'numerology', 'ცხოვრების გზა', 'Tragos.ru — ნუმეროლოგია', 'https://tragos.ru/numerology/');
    addObjEntries(out, num.psychoTypes, 'num_pt', 'numerology', 'ფსიქოტიპი', 'Tragos.ru — ფსიქოტიპები', 'https://tragos.ru/numerology/');
  }

  const pyth = map['pythagoras_ka.json'];
  if (pyth && typeof pyth === 'object') {
    for (const [digit, cell] of Object.entries(pyth)) {
      if (!cell || typeof cell !== 'object') continue;
      for (const [cnt, txt] of Object.entries(cell)) {
        if (txt) out.push({ id: `pyth_${digit}_${cnt}`, domain: 'pythagoras', title: `პითაგორას კვადრატი — უჯრა ${digit} (${cnt})`, text: String(txt), sourceLabel: 'Tragos.ru — პითაგორას ფსიქომატრიცა', sourceUrl: 'https://tragos.ru/numerology/' });
      }
    }
  }

  const dm = map['destiny_matrix_ka.json'];
  if (dm) {
    addObjEntries(out, dm.arcana, 'dm_arc', 'destiny_matrix', 'ბედის მატრიცა — არკანი', 'ბედის მატრიცა (22 არკანი)', 'https://matrix-destiny.com/');
    addObjEntries(out, dm.karmicTails, 'dm_kt', 'destiny_matrix', 'კარმული კუდი', 'ბედის მატრიცა — კარმული კუდები', 'https://matrix-destiny.com/');
    addArrEntries(out, dm.chakras, 'dm_ch', 'destiny_matrix', 'name', 'ბედის მატრიცა — ჩაკრები', 'https://matrix-destiny.com/');
    addObjEntries(out, dm.zones, 'dm_zn', 'destiny_matrix', 'მატრიცის ზონა', 'ბედის მატრიცა — ზონები', 'https://matrix-destiny.com/');
  }

  addArrEntries(out, map['horo_eastern_ka.json'], 'he', 'horo_eastern', 'title', 'Tragos.ru — აღმოსავლური ჰოროსკოპი', 'https://tragos.ru/horoscopes/eastern');
  addObjEntries(out, map['horo_druid_ka.json'], 'hd', 'horo_druid', 'დრუიდების ჰოროსკოპი', 'Tragos.ru — დრუიდების ჰოროსკოპი', 'https://tragos.ru/horoscopes/druid');
  addArrEntries(out, map['horo_mayan_ka.json'], 'hm', 'horo_mayan', 'title', 'Tragos.ru — მაიას ჰოროსკოპი', 'https://tragos.ru/horoscopes/mayan');
  addArrEntries(out, map['horo_runes_ka.json'], 'hr', 'horo_runes', 'title', 'Tragos.ru — რუნების ჰოროსკოპი', 'https://tragos.ru/horoscopes/runes');
  addArrEntries(out, map['horo_taro_ka.json'], 'ht', 'horo_taro', 'title', 'Tragos.ru — ტაროს ჰოროსკოპი', 'https://tragos.ru/horoscopes/taro');

  const natal = map['astro_seek_natal_ka.json'];
  if (natal) {
    for (const sec of ['pointOverview', 'housesOverview', 'ascendantSigns', 'temperaments', 'natalAspects']) {
      addObjEntries(out, natal[sec], `natal_${sec}`, 'natal', sec, 'Astro-Seek — ნატალური რუკა', 'https://www.astro-seek.com/');
    }
    for (const sec of ['planetSigns', 'planetHouses']) {
      const m = natal[sec];
      if (!m) continue;
      for (const [planet, sub] of Object.entries(m)) {
        addObjEntries(out, sub, `natal_${sec}_${planet}`, 'natal', `${planet}`, 'Astro-Seek — ნატალური რუკა', 'https://www.astro-seek.com/');
      }
    }
  }

  const fc = map['astro_seek_forecasts_ka.json'];
  if (fc) {
    if (fc.solarReturnOverview) out.push({ id: 'fc_solar', domain: 'forecasts', title: 'სოლარის რუკა (Solar Return)', text: String(fc.solarReturnOverview), sourceLabel: 'Astro-Seek — პროგნოზები', sourceUrl: 'https://www.astro-seek.com/' });
    if (fc.transitHouses) {
      for (const [planet, sub] of Object.entries(fc.transitHouses)) {
        addObjEntries(out, sub, `fc_th_${planet}`, 'forecasts', `ტრანზიტი ${planet}`, 'Astro-Seek — ტრანზიტები', 'https://www.astro-seek.com/');
      }
    }
    addObjEntries(out, fc.synastryAspects, 'fc_syn', 'forecasts', 'სინასტრია', 'Astro-Seek — სინასტრია', 'https://www.astro-seek.com/');
  }

  const adv = map['astro_seek_advanced_ka.json'];
  if (adv) {
    for (const sec of ['chartShapes', 'progressedLunationPhases', 'progressedSunSigns', 'progressedMoonSigns', 'progressedMoonHouses', 'aspectPatternsOverview', 'methodNotes']) {
      addObjEntries(out, adv[sec], `adv_${sec}`, 'advanced_astro', sec, 'Astro-Seek — კლასიკური და პროგრესირებული ასტროლოგია', 'https://www.astro-seek.com/');
    }
  }

  addArrEntries(out, map['lovecards_ka.json'], 'lc', 'lovecards', 'title', 'ბედის და სიყვარულის ბარათები (52)', 'https://tragos.ru/');
  addArrEntries(out, map['iching_ka.json'], 'ic', 'iching', 'title', 'ცვლილებათა წიგნი (ი-ძინი)', 'https://tragos.ru/');
  addArrEntries(out, map['oracle_lenormand_ka.json'], 'ol', 'oracle_lenormand', 'title', 'ლენორმანის ორაკული', 'https://tragos.ru/');
  addArrEntries(out, map['oracle_angels_ka.json'], 'oa', 'oracle_angels', 'title', 'ანგელოზების ბარათები', 'https://tragos.ru/');
  addArrEntries(out, map['oracle_osho_ka.json'], 'oo', 'oracle_osho', 'title', 'ოშო ძენ ტარო', 'https://tragos.ru/');

  const drL = map['dreams_lunar_ka.json'];
  if (drL) {
    addArrEntries(out, drL.lunarDays, 'dr_l', 'dreams_lunar', 'title', 'Tragos.ru — მთვარის სიზმრები', 'https://tragos.ru/');
    addObjEntries(out, drL.weekdays, 'dr_w', 'dreams_lunar', 'კვირის დღის სიზმარი', 'Tragos.ru — კვირის დღეების სიზმრები', 'https://tragos.ru/');
  }

  const drD = map['dreams_dictionary_ka.json'];
  if (Array.isArray(drD)) {
    drD.forEach((o, i) => {
      out.push({
        id: `dr_d_${i}`,
        domain: 'dreams_dict',
        title: `სიზმარი: ${o.word || i}`,
        text: `კატეგორია: ${o.category || ''}\nსაკვანძო: ${flattenText(o.keywords)}\n${o.text || ''}`.trim(),
        sourceLabel: 'სიზმრების ლექსიკონი (Tragos.ru)',
        sourceUrl: 'https://tragos.ru/'
      });
    });
  }

  // Hardcoded engine reference tables
  out.push(
    {
      id: 'eng_med_signs',
      domain: 'medical',
      title: 'სამედიცინო ასტროლოგია — მთვარის ნიშნები და ორგანოები',
      text: 'ვერძი: თავი, ტვინი, თვალები. კურო: ყელი, კისერი, ფარისებრი. ტყუპები: ფილტვები, მხრები, ხელები. კირჩხიბი: კუჭი, მკერდი. ლომი: გული, ხერხემალი. ქალწული: ნაწლავები, საჭმლის მომნელებელი სისტემა. სასწორი: თირკმელები, წელი. მორიელი: რეპროდუქციული ორგანოები. მშვილდოსანი: ღვიძლი, თეძოები. თხის რქა: ძვლები, სახსრები, მუხლები, კბილები, კანი. მერწყული: წვივები, ვენები. თევზები: ტერფები, ლიმფა.',
      sourceLabel: 'Astro-Seek + კლასიკური ელექციური ასტროლოგია',
      sourceUrl: 'https://www.astro-seek.com/'
    },
    {
      id: 'eng_med_rules',
      domain: 'medical',
      title: 'სამედიცინო ასტროლოგია — კლასიკური ელექციური წესები (ოპერაცია, სტომატოლოგია)',
      text: 'კლასიკური წესი: არ გაიკეთოთ გეგმიური ოპერაცია იმ ორგანოზე, რომელ ნიშანშიც მთვარეა. სავსემთვარეობისას (±2 დღე) იზრდება სისხლდენის რისკი. მოკლებადი მთვარე სჯობს ქირურგიული ჩარევისა და კბილის ამოღებისთვის; მზარდი — აღდგენითი პროცედურებისთვის. მოერიდეთ მთვარეს კურსის გარეშე (VoC) და დაბნელებებს.',
      sourceLabel: 'Astro-Seek + კლასიკური ელექციური ასტროლოგია',
      sourceUrl: 'https://www.astro-seek.com/'
    },
    {
      id: 'eng_dw_69',
      domain: 'numerology',
      title: 'ბედისწერისა და ნების გრაფიკი (აპლიკაცია 69)',
      text: 'ბედისწერისა და ნების გრაფიკი იგება დაბადების თარიღის ციფრებით (0–96 წლების დიაპაზონში). როცა ნების ხაზი მაღლაა — ადამიანი თავად მართავს მოვლენებს; როცა ბედისწერის ხაზი მაღლაა — გარემოებები და კარმული ნაკადი წამყვანია; გადაკვეთები მნიშვნელოვან გარდატეხებს აღნიშნავს.',
      sourceLabel: 'აპლიკაცია 69 — ბედისწერისა და ნების გრაფიკი',
      sourceUrl: null
    }
  );

  return out;
}

export class GiorgiKnowledgeIndex {
  constructor() {
    this.passages = [];
    this.docTermFreqs = [];
    this.docLengths = [];
    this.avgDocLen = 1;
    this.idf = new Map();
    this.docTrigrams = [];
    this.loaded = false;
  }

  async ensureLoaded(customLoader = null) {
    if (this.loaded) return this;
    const loader = customLoader || (async (file) => {
      const resp = await fetch(`./assets/${file}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${file}`);
      return resp.json();
    });
    const map = {};
    await Promise.all(ASSET_FILES.map(async (f) => {
      try { map[f] = await loader(f); } catch { map[f] = null; }
    }));
    this.buildFromAssetMap(map);
    return this;
  }

  buildFromAssetMap(map) {
    const list = extractPassagesFromAssets(map);
    this.passages = list;
    const n = Math.max(list.length, 1);
    const df = new Map();
    let totalLen = 0;

    this.docTermFreqs = [];
    this.docLengths = [];
    this.docTrigrams = [];

    for (const p of list) {
      const tokens = tokenize(normalizeKa(`${p.title} ${p.title} ${p.text}`));
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      this.docTermFreqs.push(tf);
      const len = Math.max(tokens.length, 1);
      this.docLengths.push(len);
      totalLen += len;
      this.docTrigrams.push(charTrigrams(normalizeKa(`${p.title} ${p.text.slice(0, 400)}`)));
    }

    this.avgDocLen = totalLen / n;
    this.idf = new Map();
    for (const [t, c] of df.entries()) {
      this.idf.set(t, Math.log(1 + (n - c + 0.5) / (c + 0.5)));
    }
    this.loaded = true;
    return this;
  }

  search(query, domainFilter = null, limit = 6) {
    const qNorm = normalizeKa(query);
    const tokens = tokenize(qNorm);
    if (!tokens.length) return [];

    const qWeights = new Map();
    for (const tok of tokens) {
      qWeights.set(tok, Math.max(qWeights.get(tok) || 0, 1.0));
      const syns = SYNONYMS[tok];
      if (syns) {
        for (const s of syns) {
          const st = stemKa(s);
          qWeights.set(st, Math.max(qWeights.get(st) || 0, 0.65));
        }
      }
    }
    const qTris = charTrigrams(qNorm);
    const dom = (domainFilter || '').trim().toLowerCase();
    const scored = [];

    for (let i = 0; i < this.passages.length; i++) {
      const p = this.passages[i];
      if (dom && p.domain !== dom && !p.domain.startsWith(dom)) continue;
      const tf = this.docTermFreqs[i];
      const dl = this.docLengths[i];
      let bm25 = 0;
      for (const [term, w] of qWeights.entries()) {
        const freq = tf.get(term);
        if (!freq) continue;
        const termIdf = this.idf.get(term) || 0;
        const denom = freq + K1 * (1 - B + B * dl / this.avgDocLen);
        bm25 += w * termIdf * (freq * (K1 + 1)) / denom;
      }
      if (qTris.size > 0) {
        const dt = this.docTrigrams[i];
        let hit = 0;
        for (const g of qTris) if (dt.has(g)) hit++;
        const ov = hit / qTris.size;
        if (bm25 > 0 || ov >= 0.42) bm25 += ov * 1.4;
      }
      if (bm25 > 0.35) scored.push({ passage: p, score: bm25 });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, Math.min(15, limit)));
  }
}

export const sharedKnowledgeIndex = new GiorgiKnowledgeIndex();
