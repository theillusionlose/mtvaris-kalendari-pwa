import { getCityOffsetHoursAtDateTime } from './storage.js';
import {
  MONTHS_KA, ZODIAC_KA, fmtTime, pad2, norm360,
  julianDay, sunLongitude, moonPosition, phaseNameKa, geoLon, signedDiff,
  computeLunarDay, computePlanetarySchedule, computeAstroEvents, calcEclipses
} from './engines.js';

export const SRC_ASTROSEEK = 'Astro-Seek';
export const SRC_CLASSICAL = 'კლასიკური ელექცია';
export const SRC_TRAGOS = 'tragos.ru';

export const VERDICT_META = {
  favorable: { id: 'favorable', labelKa: 'მიზანშეწონილია', color: 'var(--green)' },
  caution: { id: 'caution', labelKa: 'სიფრთხილით / ნეიტრალური', color: 'var(--gold)' },
  avoid: { id: 'avoid', labelKa: 'არ არის მიზანშეწონილი', color: 'var(--coral)' }
};

export const MEDICAL_CATEGORIES = [
  { id: 'all', labelKa: 'ყველა' },
  { id: 'surgery', labelKa: 'ქირურგია' },
  { id: 'dental', labelKa: 'სტომატოლოგია' },
  { id: 'cosmetic', labelKa: 'კოსმეტოლოგია' },
  { id: 'diagnostics', labelKa: 'დიაგნოსტიკა და თერაპია' }
];

// Verbatim mooncalendar.astro-seek.com 12-sign organs table + classical extensions
export const SIGN_ORGANS_KA = [
  'თავი, კბილები, ენა, არტერიები (ასევე ტვინი, თვალები, სახე, ცხვირი)',
  'კისერი, ხმის იოგები, ყელი, ფარისებრი ჯირკვალი (ასევე გლანდები, ქვედა ყბა)',
  'მხრები, მკლავები, ხელები, ბრონქები, ფილტვები',
  'კუჭი, ლორწოვანი გარსი, მკერდი, საშვილოსნო, საკვერცხეები',
  'გული, აორტა, არტერიული წნევა, სისხლის მიმოქცევა (ასევე ზურგის ზედა ნაწილი)',
  'პანკრეასი, წვრილი ნაწლავი, საჭმლის მომნელებელი ტრაქტი (ასევე მუცლის ღრუ)',
  'თირკმელები, შარდსაწვეთი, შარდის ბუშტი, ვენები, კანი (ასევე წელი)',
  'სასქესო ორგანოები, სწორი ნაწლავი, შარდსადენი, პროსტატა',
  'ღვიძლი, მენჯ-ბარძაყი, ბარძაყები, გავა (ასევე საჯდომი ნერვი)',
  'ხერხემალი, სახსრები, მუხლები, კანი, თმა (ასევე ძვლები, კბილები)',
  'წვივები, კოჭი, წვივის ძვალი, აქილევსის მყესი (ასევე ვენური მიმოქცევა)',
  'ტერფები, ფეხის თითები, ეპიფიზი (ასევე ლიმფური სისტემა)'
];

export const MEDICAL_PROCEDURES = [
  // Surgery (12 anatomical zones)
  { id: 'surg_head', nameKa: 'თავი, თვალები, ცხვირი, ყური', category: 'surgery', organSigns: [0], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_neck', nameKa: 'ყელი, ფარისებრი, გლანდები', category: 'surgery', organSigns: [1], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_lungs', nameKa: 'ფილტვები, ბრონქები, მხრები, ხელები', category: 'surgery', organSigns: [2], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_stomach', nameKa: 'კუჭი, მკერდი, საშვილოსნო', category: 'surgery', organSigns: [3], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_heart', nameKa: 'გული და მსხვილი სისხლძარღვები', category: 'surgery', organSigns: [4], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_abdomen', nameKa: 'ნაწლავები, პანკრეასი, მუცლის ღრუ', category: 'surgery', organSigns: [5], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_kidneys', nameKa: 'თირკმელები, შარდის ბუშტი, წელი', category: 'surgery', organSigns: [6], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_uro_gyn', nameKa: 'უროლოგია, პროსტატა, გინეკოლოგია', category: 'surgery', organSigns: [7, 3], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_liver', nameKa: 'ღვიძლი, მენჯ-ბარძაყი, ბარძაყები', category: 'surgery', organSigns: [8], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_joints', nameKa: 'ხერხემალი, სახსრები, მუხლები, ძვლები', category: 'surgery', organSigns: [9], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_veins', nameKa: 'ვენები, წვივები, კოჭი', category: 'surgery', organSigns: [10, 6], kind: 'SURGERY_REMOVAL' },
  { id: 'surg_feet', nameKa: 'ტერფები და ლიმფური სისტემა', category: 'surgery', organSigns: [11], kind: 'SURGERY_REMOVAL' },
  // Dental (4)
  { id: 'dent_extract', nameKa: 'კბილის ამოღება', category: 'dental', organSigns: [0, 1, 9], kind: 'DENTAL_EXTRACTION' },
  { id: 'dent_treat', nameKa: 'კბილის მკურნალობა / დაბჟენა', category: 'dental', organSigns: [0, 1, 9], kind: 'DENTAL_TREATMENT' },
  { id: 'dent_implant', nameKa: 'იმპლანტაცია / პროთეზირება', category: 'dental', organSigns: [0, 1, 9], kind: 'DENTAL_TREATMENT' },
  { id: 'dent_clean', nameKa: 'კბილების წმენდა / გათეთრება', category: 'dental', organSigns: [0, 9], kind: 'COSMETIC_CARE_CLEANSE' },
  // Cosmetic (5)
  { id: 'cosm_plastic', nameKa: 'პლასტიკური ოპერაცია', category: 'cosmetic', organSigns: [0, 6, 9], kind: 'COSMETIC_INVASIVE' },
  { id: 'cosm_inject', nameKa: 'ბოტოქსი / ფილერი / ინექციები', category: 'cosmetic', organSigns: [0, 6, 9], kind: 'COSMETIC_INVASIVE' },
  { id: 'cosm_laser', nameKa: 'ლაზერი / ეპილაცია / ხალის მოცილება', category: 'cosmetic', organSigns: [6, 9], kind: 'COSMETIC_INVASIVE' },
  { id: 'cosm_clean', nameKa: 'სახის წმენდა / პილინგი', category: 'cosmetic', organSigns: [0, 6, 9], kind: 'COSMETIC_CARE_CLEANSE' },
  { id: 'cosm_nourish', nameKa: 'კანის მკვებავი / ბიორევიტალიზაცია', category: 'cosmetic', organSigns: [0, 6, 9], kind: 'COSMETIC_CARE_NOURISH' },
  // Diagnostics & Therapy (5)
  { id: 'diag_lab', nameKa: 'სისხლის ანალიზი და კვლევები', category: 'diagnostics', organSigns: [], kind: 'DIAGNOSTICS' },
  { id: 'diag_consult', nameKa: 'ექიმთან კონსულტაცია', category: 'diagnostics', organSigns: [], kind: 'DIAGNOSTICS' },
  { id: 'ther_vaccine', nameKa: 'ვაქცინაცია / ინექცია', category: 'diagnostics', organSigns: [], kind: 'THERAPY_RESTORE' },
  { id: 'ther_massage', nameKa: 'მასაჟი და ფიზიოთერაპია', category: 'diagnostics', organSigns: [], kind: 'THERAPY_RESTORE' },
  { id: 'ther_detox', nameKa: 'დიეტის / დეტოქსის დაწყება', category: 'diagnostics', organSigns: [], kind: 'THERAPY_DETOX' }
];

const PROC_BY_ID = Object.fromEntries(MEDICAL_PROCEDURES.map((p) => [p.id, p]));

const ORGAN_KEYWORDS = [
  [0, ['თავ', 'ტვინ', 'თვალ', 'კატარაქტ', 'ცხვირ', 'რინოპლასტ', 'სეპტოპლასტ', 'ყურ', 'სახე', 'სახის', 'ჰაიმორ', 'სინუს', 'შუბლ', 'ენა', 'head', 'brain', 'eye', 'cataract', 'nose', 'rhinoplasty', 'ear', 'face', 'sinus']],
  [1, ['კისერ', 'ყელ', 'ხორხ', 'იოგ', 'ფარისებრ', 'ჩიყვ', 'გლანდ', 'ტონზილ', 'ყბა', 'neck', 'throat', 'thyroid', 'tonsil', 'vocal', 'larynx', 'jaw']],
  [2, ['მხარ', 'მკლავ', 'ხელ', 'თით', 'ბრონქ', 'ფილტვ', 'სასუნთქ', 'shoulder', 'arm', 'hand', 'lung', 'bronch', 'respir']],
  [3, ['კუჭ', 'მკერდ', 'სარძევე', 'მამოპლასტ', 'საშვილოსნ', 'საკვერცხ', 'მენსტრ', 'გინეკოლ', 'stomach', 'gastr', 'breast', 'mammo', 'uterus', 'womb', 'ovary', 'gynec']],
  [4, ['გულ', 'აორტ', 'არტერი', 'წნევ', 'კარდიო', 'სტენტ', 'შუნტ', 'heart', 'cardio', 'aorta', 'blood pressure', 'stent']],
  [5, ['პანკრეას', 'ნაწლავ', 'კუჭ-ნაწლავ', 'მუცლ', 'აპენდიც', 'ბრმა ნაწლავ', 'თიაქარ', 'კოლონოსკ', 'საჭმლ', 'ელენთ', 'pancreas', 'intestin', 'bowel', 'abdomen', 'appendi', 'hernia', 'colon', 'spleen', 'digest']],
  [6, ['თირკმელ', 'შარდსაწვ', 'შარდის ბუშტ', 'წელ', 'ნეფრო', 'kidney', 'renal', 'bladder', 'ureter', 'lower back', 'lumbar']],
  [7, ['სასქესო', 'პროსტატ', 'ურეთრ', 'შარდსადენ', 'უროლ', 'ბუასილ', 'ჰემოროიდ', 'სწორი ნაწლავ', 'prostat', 'urol', 'genital', 'urethra', 'hemorrhoid', 'rectum', 'anus']],
  [8, ['ღვიძლ', 'ნაღვლ', 'ქოლეცისტ', 'ბარძაყ', 'მენჯ', 'გავა', 'საჯდომ', 'liver', 'gallbladder', 'hip', 'thigh', 'sciatic']],
  [9, ['ხერხემ', 'დისკ', 'სახსარ', 'მუხლ', 'მენისკ', 'ძვალ', 'მოტეხილ', 'ორთოპედ', 'spine', 'back', 'joint', 'knee', 'menisc', 'bone', 'orthoped', 'fracture']],
  [10, ['ვენ', 'ვარიკოზ', 'წვივ', 'კოჭ', 'აქილევს', 'ტრომბ', 'vein', 'varicose', 'calf', 'ankle', 'shin', 'achilles']],
  [11, ['ტერფ', 'ქუსლ', 'ლიმფ', 'პედიკურ', 'foot', 'feet', 'toe', 'lymph', 'heel']]
];

const DENTAL_ROOTS = ['კბილ', 'ღრძილ', 'სტომატ', 'ბრეკეტ', 'იმპლანტ', 'ბჟენ', 'არხ', 'პროთეზ', 'tooth', 'teeth', 'dental', 'dentist', 'implant', 'braces', 'gum'];
const COSMETIC_ROOTS = ['პლასტ', 'ბოტოქს', 'ფილერ', 'მეზოთერაპ', 'ბიორევიტ', 'პილინგ', 'ლაზერ', 'ეპილაც', 'ხალ', 'პაპილომ', 'ნაოჭ', 'ლიპოსაქც', 'კან', 'კოსმეტ', 'დერმატ', 'botox', 'filler', 'laser', 'peel', 'plastic', 'liposuction', 'mole', 'skin', 'cosmet', 'dermat'];
const DIAG_ROOTS = ['ანალიზ', 'კვლევ', 'ექოსკ', 'ულტრაბგ', 'მრტ', 'კტ', 'რენტგენ', 'ბიოფსი', 'კონსულტ', 'დიაგნოსტ', 'test', 'blood', 'lab', 'mri', 'ct', 'scan', 'ultrasound', 'xray', 'consult'];
const THERAPY_ROOTS = ['ვაქცინ', 'აცრ', 'მასაჟ', 'ფიზიო', 'რეაბილ', 'ვიტამინ', 'წვეთოვ', 'ინფუზ', 'vaccine', 'massage', 'physio', 'rehab', 'vitamin', 'therapy'];
const DETOX_ROOTS = ['დიეტ', 'დეტოქს', 'შიმშილ', 'გაწმენდ', 'diet', 'detox', 'fasting', 'cleanse'];
const SURGERY_ROOTS = ['ოპერაც', 'ქირურგ', 'ამოკვეთ', 'ამოღებ', 'კისტ', 'სიმსივნ', 'პოლიპ', 'surgery', 'operation', 'removal', 'excision', 'cyst', 'polyp', 'tumor'];

const FIXED_SIGNS_SAFE = new Set([1, 4, 10]); // Taurus, Leo, Aquarius (excluding Scorpio)
const ASPECT_DEFS = [
  [0, '☌', 'შეერთება', 'conj'],
  [60, '⚹', 'სექსტილი', 'harmonious'],
  [90, '□', 'კვადრატი', 'tense'],
  [120, '△', 'ტრინი', 'harmonious'],
  [180, '☍', 'ოპოზიცია', 'tense']
];
const ASPECT_PLANETS = [
  { id: 'mars', symbol: '♂', nameKa: 'მარსი' },
  { id: 'saturn', symbol: '♄', nameKa: 'სატურნი' },
  { id: 'venus', symbol: '♀', nameKa: 'ვენერა' },
  { id: 'jupiter', symbol: '♃', nameKa: 'იუპიტერი' }
];

const eclipseCache = new Map();
function getEclipsesYear(year, city) {
  const key = `${city.id}-${year}`;
  if (!eclipseCache.has(key)) eclipseCache.set(key, calcEclipses(year, city, null));
  return eclipseCache.get(key);
}

const isInvasiveKind = (k) => k === 'SURGERY_REMOVAL' || k === 'DENTAL_EXTRACTION' || k === 'COSMETIC_INVASIVE';
const prefersWaningKind = (k) => k === 'SURGERY_REMOVAL' || k === 'DENTAL_EXTRACTION' || k === 'COSMETIC_INVASIVE' || k === 'COSMETIC_CARE_CLEANSE' || k === 'THERAPY_DETOX';
const prefersWaxingKind = (k) => k === 'COSMETIC_CARE_NOURISH' || k === 'THERAPY_RESTORE' || k === 'DENTAL_TREATMENT';

export function parseCustomProcedure(raw) {
  const clean = String(raw || '').trim();
  const low = clean.toLowerCase();
  const signs = new Set();
  for (const [sIdx, roots] of ORGAN_KEYWORDS) {
    if (roots.some((r) => low.includes(r))) signs.add(sIdx);
  }
  const isDental = DENTAL_ROOTS.some((r) => low.includes(r));
  const isCosm = COSMETIC_ROOTS.some((r) => low.includes(r));
  const isDiag = DIAG_ROOTS.some((r) => low.includes(r));
  const isTherapy = THERAPY_ROOTS.some((r) => low.includes(r));
  const isDetox = DETOX_ROOTS.some((r) => low.includes(r));
  const isSurg = SURGERY_ROOTS.some((r) => low.includes(r));

  if (isDental && signs.size === 0) { signs.add(0); signs.add(1); signs.add(9); }
  if (isCosm && signs.size === 0) { signs.add(0); signs.add(6); signs.add(9); }

  let kind = 'SURGERY_REMOVAL';
  if (isDental && (low.includes('ამოღ') || low.includes('extract') || low.includes('ოპერაც'))) kind = 'DENTAL_EXTRACTION';
  else if (isDental && (low.includes('წმენდ') || low.includes('გათეთრ') || low.includes('clean') || low.includes('whiten'))) kind = 'COSMETIC_CARE_CLEANSE';
  else if (isDental) kind = 'DENTAL_TREATMENT';
  else if (isCosm && (low.includes('მკვებავ') || low.includes('ბიორევიტ') || low.includes('მეზოთერაპ') || low.includes('nourish'))) kind = 'COSMETIC_CARE_NOURISH';
  else if (isCosm && (low.includes('წმენდ') || low.includes('პილინგ') || low.includes('peel') || low.includes('clean'))) kind = 'COSMETIC_CARE_CLEANSE';
  else if (isCosm) kind = 'COSMETIC_INVASIVE';
  else if (isDiag) kind = 'DIAGNOSTICS';
  else if (isDetox) kind = 'THERAPY_DETOX';
  else if (isTherapy) kind = 'THERAPY_RESTORE';
  else if (isSurg) kind = 'SURGERY_REMOVAL';

  const recognized = signs.size > 0 || isDental || isCosm || isDiag || isTherapy || isDetox || isSurg;
  return { nameKa: clean, recognized, organSigns: [...signs], kind };
}

function buildHourNote(planetId) {
  const map = {
    mercury: 'კარგია ექიმთან კონსულტაციის, ანალიზებისა და ოპერაციებისთვის.',
    sun: 'ხელსაყრელია ექიმთან ვიზიტისა და ჯანმრთელობის განმტკიცებისთვის.',
    jupiter: 'კეთილგანწყობილია ნებისმიერი კონსულტაციისა და პროცედურისთვის.',
    venus: 'საუკეთესოა კოსმეტოლოგიისა და სილამაზის პროცედურებისთვის.',
    moon: 'დასვენებისა და მოდუნების საათი; მოერიდეთ სერიოზულ გადაწყვეტილებებს.',
    mars: 'არასასურველია ქირურგიისა და სამედიცინო კონსულტაციისთვის.',
    saturn: 'არ არის რეკომენდებული ქირურგიული და სამედიცინო მანიპულაციების დაწყება.'
  };
  return map[planetId] || '';
}

function computeSnapshot(y, m, d, hour, minute, city, astro, sched) {
  const hh = Math.max(0, Math.min(23, Math.trunc(hour)));
  const mm = Math.max(0, Math.min(59, Math.trunc(minute)));
  const off = getCityOffsetHoursAtDateTime(city, y, m, d, hh, mm);
  const jd = julianDay(y, m, d, hh + mm / 60 - off);
  const moonLon = moonPosition(jd).lonApp;
  const sunLon = sunLongitude(jd);
  const moonSign = Math.floor(moonLon / 30) % 12;
  const phaseAngle = norm360(moonLon - sunLon);
  const illumPct = Math.max(0, Math.min(100, Math.round((1 - Math.cos(phaseAngle * Math.PI / 180)) / 2 * 100)));
  const isFullZone = Math.abs(phaseAngle - 180) <= 18;
  const isNewZone = phaseAngle <= 14 || phaseAngle >= 346;
  const isWaxing = phaseAngle > 7 && phaseAngle < 173;
  const isWaning = phaseAngle > 187 && phaseAngle < 353;

  const nowMin = hh * 60 + mm;
  const isVocNow = astro.voidOfCourseIntervals.some((v) => nowMin >= v.startMin && nowMin < v.endMin);
  const activeRetros = astro.retrogradePlanets.map((r) => r.planet.id);
  const activeRetroSet = new Set(activeRetros);

  const curUtc = Date.UTC(y, m - 1, d);
  const eclPool = [
    ...getEclipsesYear(y, city),
    ...(m === 12 && d >= 25 ? getEclipsesYear(y + 1, city) : []),
    ...(m === 1 && d <= 7 ? getEclipsesYear(y - 1, city) : [])
  ];
  const nearEcl = eclPool.find((e) => Math.abs(Math.round((Date.UTC(e.y, e.m - 1, e.d) - curUtc) / 86400000)) <= 3);
  let eclipseWarningKa = null;
  if (nearEcl) {
    const diffD = Math.round((Date.UTC(nearEcl.y, nearEcl.m - 1, nearEcl.d) - curUtc) / 86400000);
    const kind = nearEcl.isSolar ? 'მზის დაბნელება' : 'მთვარის დაბნელება';
    const rel = diffD === 0 ? 'დღეს' : diffD > 0 ? `${diffD} დღეში` : `${-diffD} დღის წინ`;
    eclipseWarningKa = `${kind} (${nearEcl.subtypeKa}) — ${rel} (${nearEcl.d}.${nearEcl.m})`;
  }

  const hits = [];
  for (const pl of ASPECT_PLANETS) {
    const pLon = geoLon(pl.id, jd);
    const diff = Math.abs(signedDiff(moonLon, pLon));
    for (const [angle, sym, nameKa, nature] of ASPECT_DEFS) {
      const orb = Math.abs(diff - angle);
      if (orb <= 5.0) {
        hits.push({ planetId: pl.id, symbol: sym, planetSym: pl.symbol, planetNameKa: pl.nameKa, nameKa, nature, orb });
        break;
      }
    }
  }

  let slot;
  if (nowMin < sched.sunrise) {
    const prevDt = new Date(Date.UTC(y, m - 1, d - 1));
    const prevSched = computePlanetarySchedule(prevDt.getUTCFullYear(), prevDt.getUTCMonth() + 1, prevDt.getUTCDate(), city);
    slot = prevSched.slots.find((s) => (nowMin + 1440) >= s.startMin && (nowMin + 1440) < s.endMin) || prevSched.slots[prevSched.slots.length - 1];
  } else {
    slot = sched.slots.find((s) => nowMin >= s.startMin && nowMin < s.endMin) || sched.slots[sched.slots.length - 1];
  }

  return {
    jd, moonSign, phaseAngle, illumPct, isWaxing, isWaning, isFullZone, isNewZone,
    isVocNow, activeRetros, activeRetroSet, astroRetroObjects: astro.retrogradePlanets.map((r) => r.planet),
    eclipseWarningKa, hits, slot
  };
}

function evaluateSingle(nameKa, recognized, organSigns, kind, snap) {
  let score = 75;
  let hardBlock = false;
  const reasons = [];
  const invasive = isInvasiveKind(kind);

  if (!recognized) {
    reasons.push({
      positive: null,
      textKa: `„${nameKa}“ — ზუსტი ანატომიური ორგანო ავტომატურად ვერ განისაზღვრა (წყაროების ცხრილში არ მოიძებნა). გამოთვლა ეყრდნობა მხოლოდ ზოგად სამედიცინო წესებს; ზუსტი შეფასებისთვის მონიშნეთ შესაბამისი ზონა სიიდან.`,
      sourceTag: SRC_ASTROSEEK
    });
  }

  if (organSigns.includes(snap.moonSign)) {
    score -= (invasive || kind === 'DENTAL_TREATMENT') ? 45 : 22;
    if (invasive) hardBlock = true;
    reasons.push({
      positive: false,
      textKa: `მთვარე ${ZODIAC_KA[snap.moonSign]}-შია — ეს ნიშანი მართავს ამ ორგანოს/ზონას; მომატებულია მგრძნობელობა და გართულების რისკი.`,
      sourceTag: SRC_ASTROSEEK
    });
  } else if (organSigns.some((s) => (s + 6) % 12 === snap.moonSign) && invasive) {
    score -= 10;
    reasons.push({
      positive: false,
      textKa: `მთვარე სამიზნე ორგანოს საპირისპირო ნიშანშია (${ZODIAC_KA[snap.moonSign]}) — კლასიკური რეფლექსური სიფრთხილე.`,
      sourceTag: SRC_CLASSICAL
    });
  } else if (organSigns.length > 0) {
    score += 6;
    reasons.push({
      positive: true,
      textKa: `მთვარე (${ZODIAC_KA[snap.moonSign]}) არ ემთხვევა სამიზნე ორგანოს ნიშანს.`,
      sourceTag: SRC_ASTROSEEK
    });
  }

  if (snap.isFullZone && (invasive || kind === 'DENTAL_TREATMENT')) {
    score -= 35;
    hardBlock = true;
    reasons.push({ positive: false, textKa: 'სავსემთვარეობის ზონა (±1.5 დღე) — მომატებულია სისხლდენისა და შეშუპების რისკი.', sourceTag: SRC_ASTROSEEK });
  } else if (snap.isNewZone && invasive) {
    score -= 22;
    reasons.push({ positive: false, textKa: 'ახალმთვარეობის ზონა — სუსტი აღდგენითი ტონუსი ინვაზიური ჩარევისთვის.', sourceTag: SRC_CLASSICAL });
  } else if (prefersWaningKind(kind) && snap.isWaning) {
    score += 14;
    reasons.push({ positive: true, textKa: 'კლებადი მთვარე — საუკეთესოა ქირურგიის, ამოღების, წმენდისა და დეტოქსისთვის (ნაკლები შეშუპება და სწრაფი შეხორცება).', sourceTag: SRC_ASTROSEEK });
  } else if (prefersWaningKind(kind) && snap.isWaxing) {
    score -= 16;
    reasons.push({ positive: false, textKa: 'მზარდი მთვარე — შედარებით ნაკლებად სასურველია ამოკვეთისა და სისხლიანი ჩარევებისთვის.', sourceTag: SRC_ASTROSEEK });
  } else if (prefersWaxingKind(kind) && snap.isWaxing) {
    score += 12;
    reasons.push({ positive: true, textKa: 'მზარდი მთვარე — ხელს უწყობს შეწოვას, აღდგენას, კვებასა და იმპლანტის შეხორცებას.', sourceTag: SRC_CLASSICAL });
  } else if (prefersWaxingKind(kind) && snap.isWaning) {
    score -= 6;
    reasons.push({ positive: null, textKa: 'კლებადი მთვარე — მკვებავი/აღდგენითი პროცედურისთვის უმჯობესია მზარდი ფაზა.', sourceTag: SRC_CLASSICAL });
  }

  if (snap.eclipseWarningKa && invasive) {
    score -= 35;
    hardBlock = true;
    reasons.push({ positive: false, textKa: `დაბნელების ფანჯარა (±3 დღე): ${snap.eclipseWarningKa} — არასტაბილური დრო გეგმური ოპერაციისთვის.`, sourceTag: SRC_CLASSICAL });
  } else if (snap.eclipseWarningKa) {
    score -= 12;
    reasons.push({ positive: false, textKa: `დაბნელების სიახლოვე: ${snap.eclipseWarningKa}.`, sourceTag: SRC_CLASSICAL });
  }

  if (snap.isVocNow) {
    score -= (invasive || kind === 'DIAGNOSTICS') ? 20 : 12;
    reasons.push({ positive: false, textKa: 'მთვარე კურსის გარეშე (VoC) — პროცედურა ან კვლევა შესაძლოა არაეფექტური/გადასაკეთებელი აღმოჩნდეს.', sourceTag: SRC_CLASSICAL });
  }

  if (snap.activeRetroSet.has('mars') && invasive) {
    score -= 35;
    hardBlock = true;
    reasons.push({ positive: false, textKa: '♂ რეტროგრადული მარსი — კლასიკურად არასასურველია ქირურგიული ჩარევისთვის (ანთებისა და განმეორებითი ოპერაციის რისკი).', sourceTag: SRC_CLASSICAL });
  }
  if (snap.activeRetroSet.has('venus') && (kind === 'COSMETIC_INVASIVE' || kind === 'COSMETIC_CARE_NOURISH')) {
    score -= 32;
    if (kind === 'COSMETIC_INVASIVE') hardBlock = true;
    reasons.push({ positive: false, textKa: '♀ რეტროგრადული ვენერა — ესთეტიკური და კოსმეტიკური ჩარევები შესაძლოა არასასურველი შედეგით დასრულდეს.', sourceTag: SRC_CLASSICAL });
  }
  if (snap.activeRetroSet.has('mercury') && kind === 'DIAGNOSTICS') {
    score -= 18;
    reasons.push({ positive: false, textKa: '☿ რეტროგრადული მერკური — გაზრდილია ანალიზებში უზუსტობის ან დიაგნოზის გადამოწმების საჭიროება.', sourceTag: SRC_CLASSICAL });
  }

  if (invasive && FIXED_SIGNS_SAFE.has(snap.moonSign) && !organSigns.includes(snap.moonSign)) {
    score += 6;
    reasons.push({ positive: true, textKa: `მთვარე სტაბილურ ფიქსირებულ ნიშანშია (${ZODIAC_KA[snap.moonSign]}) — მშვიდი და პროგნოზირებადი მიმდინარეობა.`, sourceTag: SRC_CLASSICAL });
  }

  for (const h of snap.hits) {
    if ((h.planetId === 'mars' || h.planetId === 'saturn') && (h.nature === 'tense' || h.nature === 'conj')) {
      score -= 12;
      reasons.push({ positive: false, textKa: `მთვარე ${h.symbol} ${h.planetNameKa} (${h.nameKa}) — დაძაბული ასპექტი (ანთება, ტკივილი ან შენელებული აღდგენა).`, sourceTag: SRC_CLASSICAL });
    } else if ((h.planetId === 'jupiter' || h.planetId === 'venus') && (h.nature === 'harmonious' || (h.planetId === 'jupiter' && h.nature === 'conj'))) {
      score += 10;
      reasons.push({ positive: true, textKa: `მთვარე ${h.symbol} ${h.planetNameKa} (${h.nameKa}) — ჰარმონიული მხარდაჭერა შეხორცებისთვის.`, sourceTag: SRC_CLASSICAL });
    }
  }

  const pid = snap.slot.planet.id;
  if (pid === 'saturn' && (invasive || kind === 'DENTAL_TREATMENT')) {
    score -= 15;
    reasons.push({ positive: false, textKa: 'სატურნის საათი — არ არის რეკომენდებული ქირურგიული და სამედიცინო მანიპულაციების დაწყება.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'mars' && (invasive || kind === 'DENTAL_TREATMENT' || kind === 'DIAGNOSTICS')) {
    score -= 16;
    reasons.push({ positive: false, textKa: 'მარსის საათი — აძლიერებს სისხლის მიმოქცევას; ოპერაციები და კონსულტაციები არასასურველია.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'mercury') {
    score += 10;
    reasons.push({ positive: true, textKa: 'მერკურის საათი — კარგია კონსულტაციების, კვლევებისა და სამედიცინო მანიპულაციებისთვის.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'sun') {
    score += 8;
    reasons.push({ positive: true, textKa: 'მზის საათი — სიცხადის დროა; კარგია ექიმთან კონსულტაციისა და ჯანმრთელობის განმტკიცებისთვის.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'jupiter') {
    score += 8;
    reasons.push({ positive: true, textKa: 'იუპიტერის საათი — კეთილგანწყობილი დროა კონსულტაციებისა და დაგეგმილი საქმეებისთვის.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'venus' && kind.startsWith('COSMETIC')) {
    score += 12;
    reasons.push({ positive: true, textKa: 'ვენერას საათი — საუკეთესოა სილამაზისა და კოსმეტიკური პროცედურებისთვის.', sourceTag: SRC_TRAGOS });
  } else if (pid === 'moon' && kind === 'DIAGNOSTICS') {
    score -= 6;
    reasons.push({ positive: null, textKa: 'მთვარის საათი — მოდუნების დროა; სერიოზული დიაგნოსტიკური გადაწყვეტილება სჯობს გადაიტანოთ.', sourceTag: SRC_TRAGOS });
  }

  const clamped = Math.max(0, Math.min(100, score));
  const verdict = hardBlock ? 'avoid' : clamped >= 70 ? 'favorable' : clamped >= 45 ? 'caution' : 'avoid';
  return { nameKa, recognized, organSigns, verdict, score: clamped, reasons };
}

function evaluateTargetSet(selectedIds, customText, snap) {
  const list = [];
  for (const id of selectedIds) {
    const p = PROC_BY_ID[id];
    if (p) list.push(evaluateSingle(p.nameKa, true, p.organSigns, p.kind, snap));
  }
  const clean = String(customText || '').trim();
  if (clean) {
    const parsed = parseCustomProcedure(clean);
    list.push(evaluateSingle(parsed.nameKa, parsed.recognized, parsed.organSigns, parsed.kind, snap));
  }
  return list;
}

function mergeSafeWindows(items) {
  if (!items.length) return [];
  const sorted = [...items].sort((a, b) => a.slot.startMin - b.slot.startMin);
  const out = [];
  let cs = sorted[0].slot.startMin, ce = sorted[0].slot.endMin;
  let ps = new Set([sorted[0].slot.planet.symbol]);
  let maxSc = sorted[0].score;
  for (let i = 1; i < sorted.length; i++) {
    const { slot, score } = sorted[i];
    if (slot.startMin <= ce + 5) {
      ce = slot.endMin;
      ps.add(slot.planet.symbol);
      if (score > maxSc) maxSc = score;
    } else {
      out.push({ startMin: cs, endMin: ce, planetsLabel: [...ps].join(' '), score: maxSc, rangeLabel: `${fmtTime(cs)}–${fmtTime(ce)}` });
      cs = slot.startMin; ce = slot.endMin; ps = new Set([slot.planet.symbol]); maxSc = score;
    }
  }
  out.push({ startMin: cs, endMin: ce, planetsLabel: [...ps].join(' '), score: maxSc, rangeLabel: `${fmtTime(cs)}–${fmtTime(ce)}` });
  return out;
}

function computeDayWindows(y, m, d, city, selectedIds, customText, astro, sched) {
  const daySlots = sched.slots.filter((s) => s.startMin < 20 * 60 && s.endMin > 8 * 60);
  const good = [], caution = [];
  let bestScore = 0;
  for (const sl of daySlots) {
    const mid = Math.max(8 * 60, Math.min(20 * 60, Math.round((sl.startMin + sl.endMin) / 2)));
    const snap = computeSnapshot(y, m, d, Math.floor(mid / 60), mid % 60, city, astro, sched);
    const res = (!selectedIds.length && !String(customText || '').trim())
      ? [evaluateSingle('ზოგადი ქირურგიული ფონი', true, [], 'SURGERY_REMOVAL', snap)]
      : evaluateTargetSet(selectedIds, customText, snap);
    const minScore = res.reduce((acc, r) => Math.min(acc, r.score), 100);
    const worst = res.some((r) => r.verdict === 'avoid') ? 'avoid' : res.some((r) => r.verdict === 'caution') ? 'caution' : 'favorable';
    if (minScore > bestScore) bestScore = minScore;
    if (worst === 'favorable') good.push({ slot: sl, score: minScore });
    else if (worst === 'caution') caution.push({ slot: sl, score: minScore });
  }
  if (good.length) return { windows: mergeSafeWindows(good), bestScore, verdict: 'favorable' };
  if (caution.length) {
    const topC = caution.sort((a, b) => b.score - a.score).slice(0, 3);
    return { windows: mergeSafeWindows(topC), bestScore, verdict: 'caution' };
  }
  return { windows: [], bestScore, verdict: 'avoid' };
}

export function evaluateMedicalDateTime(y, m, d, hour, minute, city, selectedIds = [], customText = '') {
  const astro = computeAstroEvents(y, m, d, city);
  const sched = computePlanetarySchedule(y, m, d, city);
  const dayInfo = computeLunarDay(y, m, d, city);
  const snap = computeSnapshot(y, m, d, hour, minute, city, astro, sched);
  const generalReasons = [
    { positive: null, textKa: `მთვარე ${ZODIAC_KA[snap.moonSign]}-ში — მოწყვლადი ზონა: ${SIGN_ORGANS_KA[snap.moonSign]}.`, sourceTag: SRC_ASTROSEEK },
    snap.isFullZone ? { positive: false, textKa: 'სავსემთვარეობის ზონა — მოერიდეთ გეგმურ ოპერაციებს.', sourceTag: SRC_ASTROSEEK }
      : snap.isWaning ? { positive: true, textKa: 'კლებადი მთვარე — ხელსაყრელია ოპერაციებისა და ამოკვეთისთვის.', sourceTag: SRC_ASTROSEEK }
      : snap.isNewZone ? { positive: false, textKa: 'ახალმთვარეობის ზონა — ენერგიის მინიმუმი.', sourceTag: SRC_CLASSICAL }
      : { positive: null, textKa: 'მზარდი მთვარე — სასურველია კვება/აღდგენა; სიფრთხილე ქირურგიასთან.', sourceTag: SRC_ASTROSEEK }
  ];
  if (snap.eclipseWarningKa) generalReasons.push({ positive: false, textKa: `დაბნელების ფანჯარა: ${snap.eclipseWarningKa}.`, sourceTag: SRC_CLASSICAL });
  if (snap.isVocNow) generalReasons.push({ positive: false, textKa: 'ამ საათზე მთვარე კურსის გარეშეა (VoC).', sourceTag: SRC_CLASSICAL });

  const procedureResults = evaluateTargetSet(selectedIds, customText, snap);

  let overallScore, overallVerdict;
  if (procedureResults.length) {
    overallScore = procedureResults.reduce((acc, r) => Math.min(acc, r.score), 100);
    overallVerdict = procedureResults.some((r) => r.verdict === 'avoid') ? 'avoid'
      : procedureResults.some((r) => r.verdict === 'caution') ? 'caution' : 'favorable';
  } else {
    const gen = evaluateSingle('ზოგადი ქირურგიული ფონი', true, [], 'SURGERY_REMOVAL', snap);
    overallScore = gen.score;
    overallVerdict = gen.verdict;
  }

  const zodTr = dayInfo.zodiacTransition
    ? `${fmtTime(dayInfo.zodiacTransition.minutes)}-დან მთვარე გადადის ${ZODIAC_KA[dayInfo.zodiacTransition.signIndex]}-ში`
    : null;
  const vocRangesKa = astro.voidOfCourseIntervals.length
    ? astro.voidOfCourseIntervals.map((v) => `${fmtTime(v.startMin)}–${fmtTime(v.endMin)}`).join(', ')
    : null;
  const moonAspectsKa = snap.hits.map((h) => `${h.symbol} ${h.planetNameKa} (${h.nameKa} ${h.orb.toFixed(1)}°)`);
  const { windows } = computeDayWindows(y, m, d, city, selectedIds, customText, astro, sched);

  const fmtSlotMin = (m) => fmtTime(((m % 1440) + 1440) % 1440);
  return {
    y, m, d, hour, minute,
    moonSignIndex: snap.moonSign,
    moonOrgansKa: SIGN_ORGANS_KA[snap.moonSign],
    zodiacTransitionKa: zodTr,
    phaseNameKa: phaseNameKa(snap.phaseAngle),
    illuminationPercent: snap.illumPct,
    isWaxing: snap.isWaxing,
    isWaning: snap.isWaning,
    isFullMoonZone: snap.isFullZone,
    isNewMoonZone: snap.isNewZone,
    isVocNow: snap.isVocNow,
    vocRangesKa,
    activeRetros: snap.astroRetroObjects,
    eclipseWarningKa: snap.eclipseWarningKa,
    moonAspectsKa,
    planetaryHourTitleKa: `${snap.slot.planet.symbol} ${snap.slot.planet.hourTitleKa} (${fmtSlotMin(snap.slot.startMin)}–${fmtSlotMin(snap.slot.endMin)})`,
    planetaryHourNoteKa: buildHourNote(snap.slot.planet.id),
    overallVerdict,
    overallScore,
    generalReasons,
    procedureResults,
    dayBestWindows: windows
  };
}

export function findBestMedicalDays(startY, startM, startD, daysRange, city, selectedIds = [], customText = '') {
  const startUtc = Date.UTC(startY, startM - 1, startD);
  const goodDays = [], fallbackDays = [];
  for (let i = 0; i < daysRange; i++) {
    const dt = new Date(startUtc + i * 86400000);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    if (y > 2046) break;
    const astro = computeAstroEvents(y, m, d, city);
    const sched = computePlanetarySchedule(y, m, d, city);
    const dayInfo = computeLunarDay(y, m, d, city);
    const { windows, bestScore, verdict } = computeDayWindows(y, m, d, city, selectedIds, customText, astro, sched);
    if (!windows.length) continue;
    const item = {
      y, m, d,
      dateLabel: `${d} ${MONTHS_KA[m - 1]}, ${y}`,
      weekdayKa: dayInfo.weekdayKa,
      moonSignIndex: dayInfo.zodiacSignIndexAtNoon,
      phaseNameKa: dayInfo.phaseNameKa,
      illuminationPercent: dayInfo.illuminationPercent,
      bestScore,
      verdict,
      windows,
      summaryKa: `${ZODIAC_KA[dayInfo.zodiacSignIndexAtNoon]} • ${dayInfo.phaseNameKa}${astro.voidOfCourseIntervals.length ? ' • VoC დღისით გათვალისწინებულია' : ''}`
    };
    if (verdict === 'favorable') goodDays.push(item);
    else fallbackDays.push(item);
  }
  return goodDays.length ? goodDays.slice(0, 15) : fallbackDays.sort((a, b) => b.bestScore - a.bestScore).slice(0, 10);
}
