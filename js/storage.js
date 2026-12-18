export const CITIES = [
  { id: 'tbilisi', nameKa: 'თბილისი', lat: 41.69411, lon: 44.83368, zoneId: 'Asia/Tbilisi' },
  { id: 'batumi', nameKa: 'ბათუმი', lat: 41.6168, lon: 41.6367, zoneId: 'Asia/Tbilisi' },
  { id: 'kutaisi', nameKa: 'ქუთაისი', lat: 42.2679, lon: 42.6946, zoneId: 'Asia/Tbilisi' },
  { id: 'yerevan', nameKa: 'ერევანი', lat: 40.1792, lon: 44.4991, zoneId: 'Asia/Yerevan' },
  { id: 'baku', nameKa: 'ბაქო', lat: 40.4093, lon: 49.8671, zoneId: 'Asia/Baku' },
  { id: 'istanbul', nameKa: 'სტამბოლი', lat: 41.0082, lon: 28.9784, zoneId: 'Europe/Istanbul' },
  { id: 'moscow', nameKa: 'მოსკოვი', lat: 55.75222, lon: 37.61556, zoneId: 'Europe/Moscow' },
  { id: 'kyiv', nameKa: 'კიევი', lat: 50.4501, lon: 30.5234, zoneId: 'Europe/Kyiv' },
  { id: 'athens', nameKa: 'ათენი', lat: 37.9838, lon: 23.7275, zoneId: 'Europe/Athens' },
  { id: 'warsaw', nameKa: 'ვარშავა', lat: 52.2297, lon: 21.0122, zoneId: 'Europe/Warsaw' },
  { id: 'berlin', nameKa: 'ბერლინი', lat: 52.5200, lon: 13.4050, zoneId: 'Europe/Berlin' },
  { id: 'rome', nameKa: 'რომი', lat: 41.9028, lon: 12.4964, zoneId: 'Europe/Rome' },
  { id: 'paris', nameKa: 'პარიზი', lat: 48.8566, lon: 2.3522, zoneId: 'Europe/Paris' },
  { id: 'london', nameKa: 'ლონდონი', lat: 51.5074, lon: -0.1278, zoneId: 'Europe/London' },
  { id: 'dubai', nameKa: 'დუბაი', lat: 25.2048, lon: 55.2708, zoneId: 'Asia/Dubai' },
  { id: 'new_york', nameKa: 'ნიუ-იორკი', lat: 40.7128, lon: -74.0060, zoneId: 'America/New_York' },
  { id: 'los_angeles', nameKa: 'ლოს-ანჯელესი', lat: 34.0522, lon: -118.2437, zoneId: 'America/Los_Angeles' }
];

export function getCityOffsetHours(city) {
  try {
    const now = new Date();
    const utc = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const loc = new Date(now.toLocaleString('en-US', { timeZone: city.zoneId }));
    return Math.round((loc - utc) / 60000) / 60;
  } catch {
    return 4;
  }
}

export function getCityOffsetHoursAt(city, year, month, day) {
  return getCityOffsetHoursAtDateTime(city, year, month, day, 12, 0);
}

export function getCityOffsetHoursAtDateTime(city, year, month, day, hour, minute) {
  try {
    const refY = Math.max(1970, Math.min(2037, year));
    const maxDay = new Date(Date.UTC(refY, month, 0)).getUTCDate();
    const dt = new Date(Date.UTC(refY, month - 1, Math.min(day, maxDay), hour, minute));
    const utc = new Date(dt.toLocaleString('en-US', { timeZone: 'UTC' }));
    const loc = new Date(dt.toLocaleString('en-US', { timeZone: city.zoneId }));
    return Math.round((loc - utc) / 60000) / 60;
  } catch {
    return getCityOffsetHours(city);
  }
}

export function formatOffsetLabel(hours) {
  const totalMin = Math.round(hours * 60);
  const sign = totalMin >= 0 ? '+' : '-';
  const absMin = Math.abs(totalMin);
  const hh = Math.floor(absMin / 60);
  const mm = absMin % 60;
  return mm === 0 ? `UTC${sign}${hh}` : `UTC${sign}${hh}:${String(mm).padStart(2, '0')}`;
}

export function cityDisplayTitle(city) {
  const h = Math.round(getCityOffsetHours(city));
  return `${city.nameKa} (UTC${h >= 0 ? '+' : ''}${h})`;
}

export function getNowInCity(city) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: city.zoneId,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(now);
  const get = (t) => parseInt(parts.find((p) => p.type === t)?.value || '0', 10);
  let y = get('year');
  if (y < 1801) y = 1801;
  if (y > 2046) y = 2046;
  return {
    year: y,
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute')
  };
}

const KEYS = {
  city: 'mk_city_id',
  profiles: 'mk_profiles',
  defaultProfile: 'mk_default_profile',
  dreams: 'mk_dreams',
  iching: 'mk_iching'
};

export const Storage = {
  getCity() {
    const id = localStorage.getItem(KEYS.city);
    return CITIES.find((c) => c.id === id) || CITIES[0];
  },
  setCity(city) {
    localStorage.setItem(KEYS.city, city.id);
  },
  getProfiles() {
    try { return JSON.parse(localStorage.getItem(KEYS.profiles) || '[]'); } catch { return []; }
  },
  getDefaultProfileId() {
    return localStorage.getItem(KEYS.defaultProfile) || null;
  },
  getDefaultProfile() {
    const all = this.getProfiles();
    if (!all.length) return null;
    const defId = this.getDefaultProfileId();
    return all.find((p) => p.id === defId) || all[0];
  },
  setDefaultProfile(id) {
    if (id) localStorage.setItem(KEYS.defaultProfile, id);
    else localStorage.removeItem(KEYS.defaultProfile);
  },
  addProfile(name, birthDateStr) {
    const list = this.getProfiles();
    const id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    list.push({ id, name: name.trim(), birthDate: birthDateStr });
    localStorage.setItem(KEYS.profiles, JSON.stringify(list));
    if (list.length === 1 || !this.getDefaultProfileId()) this.setDefaultProfile(id);
    return list;
  },
  deleteProfile(id) {
    const list = this.getProfiles().filter((p) => p.id !== id);
    localStorage.setItem(KEYS.profiles, JSON.stringify(list));
    if (this.getDefaultProfileId() === id) this.setDefaultProfile(list[0]?.id || null);
    return list;
  },
  getDreams() {
    try { return JSON.parse(localStorage.getItem(KEYS.dreams) || '[]'); } catch { return []; }
  },
  addDream(entry) {
    const list = this.getDreams();
    list.unshift({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), ...entry });
    localStorage.setItem(KEYS.dreams, JSON.stringify(list));
    return list;
  },
  deleteDream(id) {
    const list = this.getDreams().filter((d) => d.id !== id);
    localStorage.setItem(KEYS.dreams, JSON.stringify(list));
    return list;
  },
  getIChingHistory() {
    try { return JSON.parse(localStorage.getItem(KEYS.iching) || '[]'); } catch { return []; }
  },
  addIChing(rec) {
    const list = this.getIChingHistory();
    list.unshift({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), ...rec });
    const trimmed = list.slice(0, 50);
    localStorage.setItem(KEYS.iching, JSON.stringify(trimmed));
    return trimmed;
  },
  deleteIChing(id) {
    const list = this.getIChingHistory().filter((r) => r.id !== id);
    localStorage.setItem(KEYS.iching, JSON.stringify(list));
    return list;
  },
  exportBackupJson() {
    return JSON.stringify({
      version: 1,
      cityId: this.getCity().id,
      defaultProfileId: this.getDefaultProfileId(),
      profiles: this.getProfiles(),
      dreams: this.getDreams(),
      iching: this.getIChingHistory()
    }, null, 2);
  },
  importBackupJson(raw) {
    const obj = JSON.parse(raw);
    if (obj.cityId) {
      const c = CITIES.find((x) => x.id === obj.cityId);
      if (c) this.setCity(c);
    }
    if (Array.isArray(obj.profiles) && obj.profiles.length) {
      localStorage.setItem(KEYS.profiles, JSON.stringify(obj.profiles));
      this.setDefaultProfile(obj.defaultProfileId || obj.profiles[0].id);
    }
    if (Array.isArray(obj.dreams) && obj.dreams.length) {
      localStorage.setItem(KEYS.dreams, JSON.stringify(obj.dreams));
    }
    if (Array.isArray(obj.iching) && obj.iching.length) {
      localStorage.setItem(KEYS.iching, JSON.stringify(obj.iching));
    }
    return {
      profiles: obj.profiles?.length || 0,
      dreams: obj.dreams?.length || 0,
      iching: obj.iching?.length || 0
    };
  }
};
