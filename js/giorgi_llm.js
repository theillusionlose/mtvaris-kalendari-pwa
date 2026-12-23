// Multi-Provider BYOK LLM Client (Gemini, OpenAI /v1/responses, DeepSeek V4)
// Browser & Node testable — exports pure payload builders for automated verification.

export const PROVIDERS = {
  gemini: {
    id: 'gemini',
    labelKa: 'Google Gemini',
    defaultModel: 'gemini-helium',
    presetModels: ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-4-neon'],
    keyPlaceholder: 'AIza...',
    consoleUrl: 'https://aistudio.google.com/apikey'
  },
  openai: {
    id: 'openai',
    labelKa: 'OpenAI',
    defaultModel: 'gpt-6-luna',
    presetModels: ['gpt-6-luna', 'gpt-5.4-mini', 'gpt-6.1-terra', 'gpt-6.2-sol'],
    keyPlaceholder: 'sk-...',
    consoleUrl: 'https://platform.openai.com/api-keys'
  },
  deepseek: {
    id: 'deepseek',
    labelKa: 'DeepSeek',
    defaultModel: 'deepseek-flash',
    presetModels: ['deepseek-flash', 'deepseek-v4-pro'],
    keyPlaceholder: 'sk-...',
    consoleUrl: 'https://platform.deepseek.com/api_keys'
  }
};

const SETTINGS_KEY = 'mk_giorgi_settings';
const SESSIONS_KEY = 'mk_giorgi_sessions';
const SESSION_SECRET_PREFIX = 'mk_giorgi_key_';
const PERSIST_SECRET_PREFIX = 'mk_giorgi_key_persist_';

export const GiorgiStore = {
  loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        provider: PROVIDERS[raw.provider] ? raw.provider : 'gemini',
        modelByProvider: raw.modelByProvider || {},
        customModelByProvider: raw.customModelByProvider || {},
        internetEnabled: Boolean(raw.internetEnabled),
        proxyUrl: String(raw.proxyUrl || '').trim(),
        persistKeys: Boolean(raw.persistKeys)
      };
    } catch {
      return { provider: 'gemini', modelByProvider: {}, customModelByProvider: {}, internetEnabled: false, proxyUrl: '', persistKeys: false };
    }
  },
  saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch {}
  },
  activeModel(s, providerId = s.provider) {
    const p = PROVIDERS[providerId] || PROVIDERS.gemini;
    const custom = String(s.customModelByProvider?.[p.id] || '').trim();
    if (custom) return custom;
    const preset = String(s.modelByProvider?.[p.id] || '').trim();
    return preset || p.defaultModel;
  },
  saveKey(providerId, rawKey, persist = false) {
    const k = String(rawKey || '').trim();
    try {
      if (!k) {
        sessionStorage.removeItem(SESSION_SECRET_PREFIX + providerId);
        localStorage.removeItem(PERSIST_SECRET_PREFIX + providerId);
        return;
      }
      sessionStorage.setItem(SESSION_SECRET_PREFIX + providerId, k);
      if (persist) localStorage.setItem(PERSIST_SECRET_PREFIX + providerId, k);
      else localStorage.removeItem(PERSIST_SECRET_PREFIX + providerId);
    } catch {}
  },
  loadKey(providerId) {
    try {
      return (sessionStorage.getItem(SESSION_SECRET_PREFIX + providerId) ||
        localStorage.getItem(PERSIST_SECRET_PREFIX + providerId) || '').trim();
    } catch { return ''; }
  },
  hasKey(providerId) { return Boolean(this.loadKey(providerId)); },
  clearKey(providerId) { this.saveKey(providerId, '', false); },
  loadSessions() {
    try { return JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]'); } catch { return []; }
  },
  saveSession(session) {
    const trimmed = { ...session, messages: (session.messages || []).slice(-60) };
    const list = this.loadSessions().filter((s) => s.id !== trimmed.id);
    list.unshift(trimmed);
    const capped = list.slice(0, 20);
    try { localStorage.setItem(SESSIONS_KEY, JSON.stringify(capped)); } catch {}
    return capped;
  },
  deleteSession(id) {
    const list = this.loadSessions().filter((s) => s.id !== id);
    try { localStorage.setItem(SESSIONS_KEY, JSON.stringify(list)); } catch {}
    return list;
  },
  clearSessions() {
    try { localStorage.removeItem(SESSIONS_KEY); } catch {}
  }
};

// Pure Request Payload Builders (also tested directly in Node)
export function buildGeminiRequest({ model, apiKey, systemPrompt, contents, tools = [], internetEnabled = false, temperature = null }) {
  const temp = temperature !== null ? temperature : (internetEnabled ? 0.55 : 0.2);
  const toolsArr = [];
  if (tools.length > 0) {
    toolsArr.push({ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })) });
  }
  if (internetEnabled) {
    toolsArr.push({ googleSearch: {} });
  }
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: { temperature: temp, maxOutputTokens: 2400 }
  };
  if (toolsArr.length > 0) {
    body.tools = toolsArr;
    if (internetEnabled && tools.length > 0) {
      body.toolConfig = { includeServerSideToolInvocations: true };
    }
  }
  return {
    endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body
  };
}

export function buildOpenAiRequest({ model, apiKey, systemPrompt, input, tools = [], internetEnabled = false, temperature = null }) {
  const temp = temperature !== null ? temperature : (internetEnabled ? 0.55 : 0.2);
  const toolsArr = tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters }));
  if (internetEnabled) {
    toolsArr.push({
      type: 'web_search',
      user_location: { type: 'approximate', country: 'GE', city: 'Tbilisi', timezone: 'Asia/Tbilisi' }
    });
  }
  const body = {
    model,
    instructions: systemPrompt,
    input,
    store: false,
    temperature: temp,
    max_output_tokens: 2400
  };
  if (toolsArr.length > 0) body.tools = toolsArr;
  if (internetEnabled) body.include = ['web_search_call.action.sources'];
  return {
    endpoint: 'https://api.openai.com/v1/responses',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body
  };
}

export function buildDeepSeekRequest({ model, apiKey, messages, tools = [], internetEnabled = false, fallbackSearch = false, temperature = null }) {
  const temp = temperature !== null ? temperature : (internetEnabled ? 0.55 : 0.2);
  const toolsArr = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  if (internetEnabled) {
    if (fallbackSearch) {
      toolsArr.push({
        type: 'function',
        function: {
          name: 'web_search_deepseek',
          description: 'Live web search via DeepSeek Search API',
          parameters: { type: 'object', properties: { query: { type: 'string', description: 'Search query' } }, required: ['query'] }
        }
      });
    } else {
      toolsArr.push({ type: 'deepseek_web_search' });
    }
  }
  const body = { model, messages, temperature: temp, max_tokens: 2400 };
  if (toolsArr.length > 0) body.tools = toolsArr;
  return {
    endpoint: 'https://api.deepseek.com/chat/completions',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body
  };
}

function resolveUrl(endpoint, proxyUrl) {
  const clean = String(proxyUrl || '').trim();
  if (clean && /^https?:\/\//i.test(clean)) return { url: clean, proxied: true };
  return { url: endpoint, proxied: false };
}

function extractHost(u) {
  try { return new URL(u).host.replace(/^www\./, ''); } catch { return String(u).slice(0, 40); }
}

function mapErr(providerId, status, rawText, model) {
  const label = PROVIDERS[providerId]?.labelKa || providerId;
  let detail = '';
  try {
    const o = JSON.parse(rawText);
    detail = o?.error?.message || o?.message || '';
  } catch { detail = String(rawText || '').slice(0, 140); }
  if (status === 401 || status === 403) return new Error(`${label}-ის API გასაღები არასწორია ან ვადაგასულია.`);
  if (status === 402) return new Error(`${label}: ბალანსი ამოწურულია.`);
  if (status === 404) return new Error(`${label}: მოდელი „${model}“ ვერ მოიძებნა.`);
  if (status === 429) return new Error(`${label}: ლიმიტი დროებით გადაჭარბებულია. სცადეთ მოგვიანებით.`);
  return new Error(`სერვერის შეცდომა (HTTP ${status})${detail ? `: ${detail.slice(0, 120)}` : ''}`);
}

async function postJson(endpoint, providerId, proxyUrl, headers, body, model, signal) {
  const { url, proxied } = resolveUrl(endpoint, proxyUrl);
  const hdrs = { ...headers };
  if (proxied) {
    hdrs['X-Target-Provider'] = providerId;
    hdrs['X-Target-Url'] = endpoint;
  }
  const resp = await fetch(url, { method: 'POST', headers: hdrs, body: JSON.stringify(body), signal });
  const text = await resp.text();
  if (!resp.ok) throw mapErr(providerId, resp.status, text, model);
  return JSON.parse(text);
}

function dedupeWeb(list) {
  const seen = new Set();
  const out = [];
  for (const c of list) {
    const key = String(c.url || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...c, id: `WEB-${out.length + 1}` });
  }
  return out;
}

export async function testConnection(providerId, apiKey, model, proxyUrl = '') {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error(`${PROVIDERS[providerId]?.labelKa || providerId}-ის გასაღები არ არის შეყვანილი.`);
  const activeModel = String(model || '').trim() || PROVIDERS[providerId].defaultModel;
  if (providerId === 'gemini') {
    const req = buildGeminiRequest({ model: activeModel, apiKey: key, systemPrompt: 'Reply OK', contents: [{ role: 'user', parts: [{ text: 'OK' }] }], tools: [], internetEnabled: false, temperature: 0 });
    req.body.generationConfig.maxOutputTokens = 8;
    await postJson(req.endpoint, 'gemini', proxyUrl, req.headers, req.body, activeModel);
  } else if (providerId === 'openai') {
    const req = buildOpenAiRequest({ model: activeModel, apiKey: key, systemPrompt: 'Reply OK', input: 'OK', tools: [], internetEnabled: false, temperature: 0 });
    req.body.max_output_tokens = 16;
    await postJson(req.endpoint, 'openai', proxyUrl, req.headers, req.body, activeModel);
  } else {
    const req = buildDeepSeekRequest({ model: activeModel, apiKey: key, messages: [{ role: 'user', content: 'OK' }], tools: [], internetEnabled: false, temperature: 0 });
    req.body.max_tokens = 8;
    await postJson(req.endpoint, 'deepseek', proxyUrl, req.headers, req.body, activeModel);
  }
  return `✓ კავშირი წარმატებულია (${PROVIDERS[providerId].labelKa} • ${activeModel})`;
}

export async function runGiorgiTurn({
  settings, apiKey, systemPrompt, history, userText, tools,
  toolExecutor, toolStatusLabel, onDelta = () => {}, onToolStatus = () => {}, signal
}) {
  const providerId = settings.provider;
  const key = String(apiKey || '').trim();
  if (!key) throw new Error(`${PROVIDERS[providerId].labelKa}-ის API გასაღები არ არის შეყვანილი.`);
  const model = GiorgiStore.activeModel(settings, providerId);
  const netOn = Boolean(settings.internetEnabled);
  const proxyUrl = settings.proxyUrl || '';
  const MAX_ROUNDS = 4;
  const webCitations = [];
  const toolsCalled = [];
  let webSearchUsed = false;

  if (providerId === 'gemini') {
    const contents = history.slice(-16).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] }));
    contents.push({ role: 'user', parts: [{ text: userText }] });
    for (let round = 0; round <= MAX_ROUNDS; round++) {
      const req = buildGeminiRequest({ model, apiKey: key, systemPrompt, contents, tools, internetEnabled: netOn });
      const data = await postJson(req.endpoint, 'gemini', proxyUrl, req.headers, req.body, model, signal);
      const cand = data.candidates?.[0];
      if (!cand) throw new Error('მოდელისგან პასუხი ცარიელია.');
      const gm = cand.groundingMetadata;
      if (gm?.webSearchQueries?.length) webSearchUsed = true;
      for (const ch of (gm?.groundingChunks || [])) {
        const uri = ch?.web?.uri;
        if (uri && /^https?:\/\//i.test(uri)) {
          webSearchUsed = true;
          webCitations.push({ id: `WEB-${webCitations.length + 1}`, sourceType: 'WEB', title: ch.web.title || extractHost(uri), moduleKa: `Google Search • ${extractHost(uri)}`, url: uri });
        }
      }
      const parts = cand.content?.parts || [];
      const fcs = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
      const txt = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
      if (!fcs.length || round === MAX_ROUNDS) {
        if (txt) onDelta(txt);
        return { text: txt.trim(), webCitations: dedupeWeb(webCitations), toolsCalled: [...new Set(toolsCalled)], webSearchUsed };
      }
      contents.push({ role: 'model', parts });
      const respParts = [];
      for (const fc of fcs) {
        toolsCalled.push(fc.name);
        onToolStatus(toolStatusLabel(fc.name));
        const raw = toolExecutor(fc.name, fc.args || {});
        let parsed;
        try { parsed = JSON.parse(raw); } catch { parsed = { result: raw }; }
        respParts.push({ functionResponse: { name: fc.name, response: parsed } });
      }
      contents.push({ role: 'user', parts: respParts });
    }
  }

  if (providerId === 'openai') {
    const input = history.slice(-16).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }));
    input.push({ role: 'user', content: userText });
    for (let round = 0; round <= MAX_ROUNDS; round++) {
      const req = buildOpenAiRequest({ model, apiKey: key, systemPrompt, input, tools, internetEnabled: netOn });
      const data = await postJson(req.endpoint, 'openai', proxyUrl, req.headers, req.body, model, signal);
      const outItems = data.output || [];
      const fcs = [];
      let txt = '';
      for (const item of outItems) {
        if (item.type === 'function_call') fcs.push(item);
        else if (item.type === 'web_search_call') {
          webSearchUsed = true;
          onToolStatus('🌐 ვეძებ ინტერნეტში (OpenAI)...');
          for (const src of (item.action?.sources || [])) {
            if (src.url && /^https?:\/\//i.test(src.url)) {
              webCitations.push({ id: `WEB-${webCitations.length + 1}`, sourceType: 'WEB', title: src.title || extractHost(src.url), moduleKa: `OpenAI Web Search • ${extractHost(src.url)}`, url: src.url });
            }
          }
        } else if (item.type === 'message') {
          for (const c of (item.content || [])) {
            if (c.type === 'output_text') {
              txt += c.text || '';
              for (const a of (c.annotations || [])) {
                if (a.type === 'url_citation' && a.url && /^https?:\/\//i.test(a.url)) {
                  webSearchUsed = true;
                  webCitations.push({ id: `WEB-${webCitations.length + 1}`, sourceType: 'WEB', title: a.title || extractHost(a.url), moduleKa: `OpenAI Web • ${extractHost(a.url)}`, url: a.url });
                }
              }
            }
          }
        }
      }
      if (!fcs.length || round === MAX_ROUNDS) {
        const finalTxt = (txt || data.output_text || '').trim();
        if (finalTxt) onDelta(finalTxt);
        return { text: finalTxt, webCitations: dedupeWeb(webCitations), toolsCalled: [...new Set(toolsCalled)], webSearchUsed };
      }
      input.push(...outItems);
      for (const fc of fcs) {
        toolsCalled.push(fc.name);
        onToolStatus(toolStatusLabel(fc.name));
        let args = {};
        try { args = JSON.parse(fc.arguments || '{}'); } catch {}
        const raw = toolExecutor(fc.name, args);
        input.push({ type: 'function_call_output', call_id: fc.call_id, output: raw });
      }
    }
  }

  // DeepSeek
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const m of history.slice(-16)) messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text });
  messages.push({ role: 'user', content: userText });
  let fallbackSearch = false;

  for (let round = 0; round <= MAX_ROUNDS; round++) {
    let req = buildDeepSeekRequest({ model, apiKey: key, messages, tools, internetEnabled: netOn, fallbackSearch });
    let data;
    try {
      data = await postJson(req.endpoint, 'deepseek', proxyUrl, req.headers, req.body, model, signal);
    } catch (e) {
      if (netOn && !fallbackSearch && String(e.message).includes('HTTP 400')) {
        fallbackSearch = true;
        req = buildDeepSeekRequest({ model, apiKey: key, messages, tools, internetEnabled: true, fallbackSearch: true });
        data = await postJson(req.endpoint, 'deepseek', proxyUrl, req.headers, req.body, model, signal);
      } else throw e;
    }
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error('მოდელისგან პასუხი ცარიელია.');
    for (const a of (msg.annotations || [])) {
      const nested = a.url_citation || a;
      if (nested.url && /^https?:\/\//i.test(nested.url)) {
        webSearchUsed = true;
        webCitations.push({ id: `WEB-${webCitations.length + 1}`, sourceType: 'WEB', title: nested.title || extractHost(nested.url), moduleKa: `DeepSeek Search • ${extractHost(nested.url)}`, url: nested.url });
      }
    }
    const tcs = msg.tool_calls || [];
    if (!tcs.length || round === MAX_ROUNDS) {
      const finalTxt = String(msg.content || '').trim();
      if (finalTxt) onDelta(finalTxt);
      return { text: finalTxt, webCitations: dedupeWeb(webCitations), toolsCalled: [...new Set(toolsCalled)], webSearchUsed };
    }
    messages.push(msg);
    for (const tc of tcs) {
      const fnName = tc.function?.name;
      let fnArgs = {};
      try { fnArgs = JSON.parse(tc.function?.arguments || '{}'); } catch {}
      toolsCalled.push(fnName);
      let outStr;
      if (fnName === 'web_search_deepseek') {
        onToolStatus('🌐 ვეძებ ინტერნეტში (DeepSeek)...');
        webSearchUsed = true;
        try {
          const sr = await postJson('https://api.deepseek.com/v1/tools/search', 'deepseek', proxyUrl, { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, { query: fnArgs.query || userText, count: 5 }, model, signal);
          const list = (sr.results || sr.data || []).slice(0, 5);
          for (const r of list) {
            if (r.url && /^https?:\/\//i.test(r.url)) {
              webCitations.push({ id: `WEB-${webCitations.length + 1}`, sourceType: 'WEB', title: r.title || extractHost(r.url), moduleKa: `DeepSeek Search • ${extractHost(r.url)}`, url: r.url });
            }
          }
          outStr = JSON.stringify({ results: list });
        } catch (err) { outStr = JSON.stringify({ error: String(err.message) }); }
      } else {
        onToolStatus(toolStatusLabel(fnName));
        outStr = toolExecutor(fnName, fnArgs);
      }
      messages.push({ role: 'tool', tool_call_id: tc.id, content: outStr });
    }
  }

  return { text: '', webCitations: dedupeWeb(webCitations), toolsCalled: [...new Set(toolsCalled)], webSearchUsed };
}
