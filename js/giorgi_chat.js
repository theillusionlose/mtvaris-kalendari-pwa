// Full-screen Web PWA UI for "ეზოტერიკოსი გიორგი" AI Agent
import { Storage, CITIES } from './storage.js';
import { openPdfExportModal } from './pdf.js';
import { sharedKnowledgeIndex } from './giorgi_kb.js';
import { buildGiorgiSystemPrompt } from './giorgi_prompt.js';
import {
  CitationRegistry, buildLiveSnapshot, getToolDefinitions,
  executeTool, toolStatusLabel, inferFallbackTools,
  checkOfflineScopeGate, verifyResponse
} from './giorgi_tools.js';
import { PROVIDERS, GiorgiStore, testConnection, runGiorgiTurn } from './giorgi_llm.js';

const STARTER_PROMPTS = [
  'რას მირჩევ დღეს ჩემი რუკისა და მთვარის მიხედვით?',
  'გამიანალიზე ჩემი ბედის მატრიცა და პითაგორას კვადრატი',
  'რომელი დღეა უკეთესი სტომატოლოგიური პროცედურისთვის?',
  'რა ტრანზიტები და პროფექცია მაქვს ახლა?',
  'რას ნიშნავს ჩემი ბოლო სიზმარი?',
  'შეადარე ბედის მატრიცა და ნატალური ასტროლოგია'
];

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(u) {
  const s = String(u || '').trim();
  return /^https?:\/\//i.test(s) ? s : null;
}

function renderSafeMarkdown(text) {
  const esc = escapeHtml(text);
  return esc
    .replace(/^### (.+)$/gm, '<div class="g-md-h">$1</div>')
    .replace(/^## (.+)$/gm, '<div class="g-md-h">$1</div>')
    .replace(/^# (.+)$/gm, '<div class="g-md-h">$1</div>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/\[SRC-(\d+)\]/g, '<span class="g-src-pill">[SRC-$1]</span>')
    .replace(/^[-*] (.+)$/gm, '<div class="g-md-li">• $1</div>')
    .replace(/\n/g, '<br/>');
}

let state = {
  settings: GiorgiStore.loadSettings(),
  sessions: GiorgiStore.loadSessions(),
  currentSessionId: '',
  activeProfileId: null,
  messages: [],
  attachedContext: null,
  isStreaming: false,
  toolStatus: '',
  error: null,
  abortController: null
};

let overlayEl = null;
let openModalRef = null;
let closeModalRef = null;

function newSessionId() {
  return (crypto.randomUUID ? crypto.randomUUID() : `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
}

function getActiveProfile() {
  const list = Storage.getProfiles();
  if (!list.length) return null;
  return list.find((p) => p.id === state.activeProfileId) || Storage.getDefaultProfile() || list[0];
}

function persistSession() {
  if (!state.messages.length) return;
  const firstUser = state.messages.find((m) => m.role === 'user')?.text || '';
  const sess = {
    id: state.currentSessionId || newSessionId(),
    title: firstUser.slice(0, 44) || 'საუბარი გიორგისთან',
    updatedAtMs: Date.now(),
    profileId: getActiveProfile()?.id || null,
    messages: state.messages
  };
  state.currentSessionId = sess.id;
  state.sessions = GiorgiStore.saveSession(sess);
}

function buildChatPdfSpec() {
  const profile = getActiveProfile();
  const s = state.settings;
  const sections = state.messages.map((m) => ({
    heading: m.role === 'user'
      ? 'მომხმარებელი'
      : `ეზოტერიკოსი გიორგი (${m.internetUsed ? 'ინტერნეტი ON' : 'მხოლოდ აპლიკაცია'})`,
    body: m.text + (m.citations?.length
      ? '\n\nწყაროები:\n' + m.citations.map((c) => `• [${c.id}] ${c.title} (${c.moduleKa})${c.url ? ' — ' + c.url : ''}`).join('\n')
      : '')
  }));
  return {
    fileName: `giorgi_chat_${Math.floor(Date.now() / 1000)}.pdf`,
    title: 'ეზოტერიკოსი გიორგი — საუბრის ჩანაწერი',
    subtitle: `პროფილი: ${profile?.name || 'ზოგადი'} • ${PROVIDERS[s.provider].labelKa} (${GiorgiStore.activeModel(s)})`,
    sections,
    footer: 'მთვარის კალენდარი v3.1 • ეზოტერიკოსი გიორგი (AI მრჩეველი)'
  };
}

function renderOverlay() {
  if (!overlayEl) return;
  const s = state.settings;
  const pMeta = PROVIDERS[s.provider];
  const hasKey = GiorgiStore.hasKey(s.provider);
  const profiles = Storage.getProfiles();
  const activeProf = getActiveProfile();
  const activeModel = GiorgiStore.activeModel(s);

  const msgsHtml = state.messages.map((m, idx) => {
    const isUser = m.role === 'user';
    const cits = m.citations || [];
    const citsHtml = cits.length ? `
      <details class="giorgi-sources">
        <summary>📚 წყაროები (${cits.length})</summary>
        <div class="giorgi-sources-list">
          ${cits.map((c) => {
            const url = safeUrl(c.url);
            const cls = c.sourceType === 'WEB' ? 'g-cit-web' : 'g-cit-app';
            const titleHtml = url
              ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">[${escapeHtml(c.id)}] ${escapeHtml(c.title)}</a>`
              : `[${escapeHtml(c.id)}] ${escapeHtml(c.title)}`;
            return `<div class="g-cit-item ${cls}"><div class="g-cit-title">${titleHtml}</div><div class="g-cit-mod">${escapeHtml(c.moduleKa)}</div></div>`;
          }).join('')}
        </div>
      </details>` : '';
    return `
      <div class="giorgi-msg-row ${isUser ? 'user' : 'assistant'}">
        <div class="giorgi-bubble ${isUser ? 'user' : 'assistant'} ${m.isRefusal ? 'refusal' : ''}">
          ${!isUser ? `<div class="giorgi-meta"><span class="giorgi-mode-pill ${m.internetUsed ? 'on' : 'off'}">${m.internetUsed ? '🌐 აპლიკაცია + ინტერნეტი' : '🔒 მხოლოდ აპლიკაციის ცოდნა'}</span><span class="giorgi-model-tag">${escapeHtml(m.modelName || '')}</span></div>` : ''}
          ${isUser && m.contextLabel ? `<div class="giorgi-ctx-tag">✨ ${escapeHtml(m.contextLabel)}</div>` : ''}
          <div class="giorgi-text">${isUser ? escapeHtml(m.text).replace(/\n/g, '<br/>') : renderSafeMarkdown(m.text)}</div>
          ${!isUser ? `<div class="giorgi-msg-actions">${citsHtml}<button class="giorgi-copy-btn" data-copy-idx="${idx}" title="კოპირება">📋</button></div>` : ''}
        </div>
      </div>`;
  }).join('');

  overlayEl.innerHTML = `
    <div class="giorgi-header">
      <div class="giorgi-header-row1">
        <button id="g-btn-close" class="giorgi-icon-btn" aria-label="დახურვა">←</button>
        <div class="giorgi-avatar">☽</div>
        <div class="giorgi-title-wrap">
          <div class="giorgi-title">ეზოტერიკოსი გიორგი</div>
          <div class="giorgi-sub">${escapeHtml(pMeta.labelKa)} • ${escapeHtml(activeModel)}</div>
        </div>
        <button id="g-btn-history" class="giorgi-icon-btn" title="ისტორია">📜</button>
        <button id="g-btn-new" class="giorgi-icon-btn" title="ახალი ჩატი">＋</button>
        ${state.messages.length ? '<button id="g-btn-pdf" class="giorgi-icon-btn" title="PDF">📄</button>' : ''}
        <button id="g-btn-settings" class="giorgi-icon-btn ${hasKey ? 'gold' : 'warn'}" title="პარამეტრები">⚙</button>
      </div>
      <div class="giorgi-header-row2">
        <button id="g-btn-net" class="giorgi-net-pill ${s.internetEnabled ? 'on' : 'off'}">
          ${s.internetEnabled ? '🌐 ინტერნეტი ON • აპლიკაცია + ვები' : '🔒 ინტერნეტი OFF • მხოლოდ აპლიკაცია'}
        </button>
        ${profiles.length ? `<select id="g-profile-sel" class="giorgi-profile-sel">${profiles.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === activeProf?.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select>` : ''}
      </div>
    </div>

    <div id="giorgi-messages" class="giorgi-messages">
      ${!hasKey ? `
        <div class="giorgi-key-banner">
          <div class="g-kb-title">🔑 დასაწყებად შეიყვანეთ API გასაღები</div>
          <div class="g-kb-desc">გიორგი მუშაობს თქვენს პირად გასაღებზე (Gemini, OpenAI ან DeepSeek). გასაღები ნაგულისხმევად ინახება მხოლოდ ამ სესიაში (sessionStorage) და არასდროს შედის სარეზერვო ასლში.</div>
          <button id="g-banner-settings" class="g-primary-btn">პარამეტრების გახსნა</button>
        </div>` : ''}

      ${!state.messages.length && !state.isStreaming ? `
        <div class="giorgi-welcome">
          <div class="g-w-title">გამარჯობა, მე ვარ ეზოტერიკოსი გიორგი ✨</div>
          <div class="g-w-desc">30 წელია ვმუშაობ ასტროლოგიაში, ნუმეროლოგიაში, ბედის მატრიცასა და ტრადიციათა შედარებით ანალიზში. ${s.internetEnabled ? 'ახლა ინტერნეტი ჩართულია და აპლიკაციის ცოდნას გარე წყაროებთან ერთად გამოვიყენებ.' : 'ახლა ინტერნეტი გამორთულია და მხოლოდ აპლიკაციის დამოწმებულ ბაზებზე დაყრდნობით გიპასუხებ.'}</div>
          <div class="g-starter-label">სწრაფი კითხვები:</div>
          ${STARTER_PROMPTS.map((q) => `<button class="giorgi-starter-chip" data-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}
        </div>` : ''}

      ${msgsHtml}

      ${state.isStreaming ? `
        <div class="giorgi-msg-row assistant">
          <div class="giorgi-tool-pill"><span class="g-spinner"></span> ${escapeHtml(state.toolStatus || 'ვფიქრობ...')}</div>
        </div>` : ''}
    </div>

    ${state.error ? `<div class="giorgi-error"><span>${escapeHtml(state.error)}</span><button id="g-err-close">✕</button></div>` : ''}
    ${state.attachedContext ? `<div class="giorgi-ctx-banner"><span>✨ კონტექსტი: ${escapeHtml(state.attachedContext.screenNameKa)}</span><button id="g-ctx-close">✕</button></div>` : ''}

    <div class="giorgi-composer">
      <textarea id="g-input" rows="1" placeholder="${s.internetEnabled ? 'ჰკითხე გიორგის (აპლიკაცია + ინტერნეტი)...' : 'ჰკითხე გიორგის (მხოლოდ აპლიკაციის ცოდნა)...'}"></textarea>
      ${state.isStreaming
        ? '<button id="g-btn-stop" class="giorgi-send-btn stop" aria-label="შეჩერება">■</button>'
        : '<button id="g-btn-send" class="giorgi-send-btn" aria-label="გაგზავნა">➤</button>'}
    </div>
  `;

  // Bind controls
  overlayEl.querySelector('#g-btn-close')?.addEventListener('click', closeGiorgiChat);
  overlayEl.querySelector('#g-btn-net')?.addEventListener('click', () => {
    state.settings = { ...state.settings, internetEnabled: !state.settings.internetEnabled };
    GiorgiStore.saveSettings(state.settings);
    renderOverlay();
  });
  overlayEl.querySelector('#g-btn-new')?.addEventListener('click', () => {
    if (state.abortController) state.abortController.abort();
    state.isStreaming = false;
    state.messages = [];
    state.currentSessionId = newSessionId();
    state.attachedContext = null;
    state.error = null;
    renderOverlay();
  });
  overlayEl.querySelector('#g-btn-settings')?.addEventListener('click', openSettingsModal);
  overlayEl.querySelector('#g-banner-settings')?.addEventListener('click', openSettingsModal);
  overlayEl.querySelector('#g-btn-history')?.addEventListener('click', openHistoryModal);
  overlayEl.querySelector('#g-btn-pdf')?.addEventListener('click', () => {
    if (openModalRef && closeModalRef) openPdfExportModal(openModalRef, closeModalRef, buildChatPdfSpec);
  });
  overlayEl.querySelector('#g-profile-sel')?.addEventListener('change', (e) => {
    state.activeProfileId = e.target.value;
  });
  overlayEl.querySelector('#g-err-close')?.addEventListener('click', () => { state.error = null; renderOverlay(); });
  overlayEl.querySelector('#g-ctx-close')?.addEventListener('click', () => { state.attachedContext = null; renderOverlay(); });
  overlayEl.querySelector('#g-btn-stop')?.addEventListener('click', () => state.abortController?.abort());
  overlayEl.querySelector('#g-btn-send')?.addEventListener('click', () => {
    const inp = overlayEl.querySelector('#g-input');
    sendMessage(inp?.value || '');
  });

  const inpEl = overlayEl.querySelector('#g-input');
  if (inpEl) {
    if (state.attachedContext?.suggestedPrompt && !state.messages.length) {
      inpEl.value = state.attachedContext.suggestedPrompt;
    }
    inpEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage(inpEl.value);
      }
    });
  }

  overlayEl.querySelectorAll('.giorgi-starter-chip').forEach((btn) => {
    btn.addEventListener('click', () => sendMessage(btn.dataset.prompt || ''));
  });
  overlayEl.querySelectorAll('.giorgi-copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const m = state.messages[Number(btn.dataset.copyIdx)];
      if (m && navigator.clipboard) {
        try { await navigator.clipboard.writeText(m.text); btn.textContent = '✓'; setTimeout(() => { btn.textContent = '📋'; }, 1200); } catch {}
      }
    });
  });

  const scroller = overlayEl.querySelector('#giorgi-messages');
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
}

async function sendMessage(rawText) {
  const text = String(rawText || '').trim();
  if (!text || state.isStreaming) return;
  state.error = null;

  const ctx = state.attachedContext;
  state.attachedContext = null;
  const historyBefore = [...state.messages];
  state.messages.push({
    id: newSessionId(),
    role: 'user',
    text,
    timestampMs: Date.now(),
    internetUsed: state.settings.internetEnabled,
    contextLabel: ctx?.screenNameKa || null
  });
  persistSession();

  await sharedKnowledgeIndex.ensureLoaded();

  // Layer 1: Deterministic Scope Gate (0 API tokens, 0% leak)
  const gate = checkOfflineScopeGate(text, state.settings.internetEnabled, sharedKnowledgeIndex);
  if (gate.blocked) {
    state.messages.push({
      id: newSessionId(),
      role: 'assistant',
      text: gate.refusalText,
      timestampMs: Date.now(),
      internetUsed: false,
      modelName: 'შიდა შემოწმება',
      isRefusal: true,
      citations: []
    });
    persistSession();
    renderOverlay();
    return;
  }

  const apiKey = GiorgiStore.loadKey(state.settings.provider);
  if (!apiKey) {
    state.error = `${PROVIDERS[state.settings.provider].labelKa}-ის API გასაღები არ არის შეყვანილი.`;
    renderOverlay();
    openSettingsModal();
    return;
  }

  state.isStreaming = true;
  state.toolStatus = state.settings.internetEnabled ? '🌐 ვუკავშირდები გიორგის...' : '🔍 ვამოწმებ აპლიკაციის ცოდნას...';
  state.abortController = new AbortController();
  renderOverlay();

  try {
    const registry = new CitationRegistry();
    const activeCity = Storage.getCity() || CITIES[0];
    const activeProfile = getActiveProfile();
    let snapshot = buildLiveSnapshot(activeProfile, activeCity, ctx, registry);

    if (!state.settings.internetEnabled) {
      const preTools = inferFallbackTools(text, activeProfile).slice(0, 2);
      const buf = [];
      for (const [tn, ta] of preTools) {
        const out = executeTool(tn, ta, activeProfile, activeCity, registry, sharedKnowledgeIndex);
        buf.push(`TOOL_PREFETCH[${tn}]: ${String(out).slice(0, 1800)}`);
      }
      if (buf.length) snapshot += `\n<PREFETCHED_LOCAL_EVIDENCE>\n${buf.join('\n')}\n</PREFETCHED_LOCAL_EVIDENCE>`;
    }

    const systemPrompt = buildGiorgiSystemPrompt(state.settings.internetEnabled, snapshot);
    const llmRes = await runGiorgiTurn({
      settings: state.settings,
      apiKey,
      systemPrompt,
      history: historyBefore,
      userText: text,
      tools: getToolDefinitions(),
      toolExecutor: (name, args) => executeTool(name, args, activeProfile, activeCity, registry, sharedKnowledgeIndex),
      toolStatusLabel,
      onToolStatus: (lbl) => { state.toolStatus = lbl; renderOverlay(); },
      signal: state.abortController.signal
    });

    const verified = verifyResponse(llmRes.text, registry, llmRes.webCitations, state.settings.internetEnabled);
    state.messages.push({
      id: newSessionId(),
      role: 'assistant',
      text: verified.cleanedText || 'აპლიკაციას არ აქვს საკმარისი ცოდნა ამ კითხვაზე.',
      timestampMs: Date.now(),
      internetUsed: state.settings.internetEnabled || llmRes.webSearchUsed,
      providerId: state.settings.provider,
      modelName: GiorgiStore.activeModel(state.settings),
      toolsUsed: llmRes.toolsCalled,
      citations: verified.citations,
      isRefusal: verified.isRefusal
    });
    persistSession();
  } catch (e) {
    if (e.name !== 'AbortError') state.error = String(e.message || e);
  } finally {
    state.isStreaming = false;
    state.toolStatus = '';
    state.abortController = null;
    renderOverlay();
  }
}

function openSettingsModal() {
  if (!openModalRef) return;
  let draft = { ...state.settings, modelByProvider: { ...state.settings.modelByProvider }, customModelByProvider: { ...state.settings.customModelByProvider } };

  const renderModal = (testMsg = '', testOk = false) => {
    const p = PROVIDERS[draft.provider];
    const preset = draft.modelByProvider[p.id] || p.defaultModel;
    const custom = draft.customModelByProvider[p.id] || '';
    const curKey = GiorgiStore.loadKey(p.id);
    openModalRef(`
      <div class="g-modal-head"><h3>⚙ გიორგის AI პარამეტრები</h3><button id="gm-close" class="g-icon-x">✕</button></div>
      <div class="g-prov-tabs">
        ${Object.values(PROVIDERS).map((pr) => `<button class="g-prov-btn ${pr.id === draft.provider ? 'active' : ''}" data-prov="${pr.id}">${escapeHtml(pr.labelKa.replace('Google ', ''))}<div>${GiorgiStore.hasKey(pr.id) ? '● არის' : '○ ცარიელია'}</div></button>`).join('')}
      </div>
      <label class="g-lbl">მოდელი</label>
      <div class="g-model-chips">
        ${p.presetModels.map((m) => `<button class="g-model-chip ${!custom && preset === m ? 'active' : ''}" data-model="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join('')}
      </div>
      <input id="gm-custom-model" class="g-inp" placeholder="სხვა მოდელის ID (არასავალდებულო)" value="${escapeHtml(custom)}" />
      <label class="g-lbl">${escapeHtml(p.labelKa)} API გასაღები</label>
      <input id="gm-key" type="password" class="g-inp" placeholder="${escapeHtml(p.keyPlaceholder)}" value="${escapeHtml(curKey)}" />
      <label class="g-chk"><input id="gm-persist" type="checkbox" ${draft.persistKeys ? 'checked' : ''} /> დამახსოვრება ამ ბრაუზერში (localStorage)</label>
      <div class="g-row-btns">
        <a class="g-out-btn" href="${escapeHtml(p.consoleUrl)}" target="_blank" rel="noopener noreferrer">🔗 გასაღების მიღება</a>
        <button id="gm-test" class="g-out-btn">🔌 კავშირის ტესტი</button>
      </div>
      ${testMsg ? `<div class="g-test-res ${testOk ? 'ok' : 'bad'}">${escapeHtml(testMsg)}</div>` : ''}
      <label class="g-lbl">არასავალდებულო Proxy URL</label>
      <input id="gm-proxy" class="g-inp" placeholder="https://..." value="${escapeHtml(draft.proxyUrl)}" />
      <div class="g-sec-note">🔐 API გასაღები არასდროს ინახება სარეზერვო ასლში (Backup) და ნაგულისხმევად მხოლოდ ამ სესიაში მოქმედებს.</div>
      <div class="g-row-btns">
        ${curKey ? '<button id="gm-clear" class="g-danger-btn">წაშლა</button>' : ''}
        <button id="gm-save" class="g-primary-btn">შენახვა</button>
      </div>
    `);

    const box = document.getElementById('modal-box');
    box.querySelector('#gm-close')?.addEventListener('click', closeModalRef);
    box.querySelectorAll('.g-prov-btn').forEach((b) => b.addEventListener('click', () => {
      draft.provider = b.dataset.prov;
      renderModal();
    }));
    box.querySelectorAll('.g-model-chip').forEach((b) => b.addEventListener('click', () => {
      draft.modelByProvider[draft.provider] = b.dataset.model;
      draft.customModelByProvider[draft.provider] = '';
      renderModal();
    }));
    box.querySelector('#gm-test')?.addEventListener('click', async () => {
      const k = box.querySelector('#gm-key').value.trim();
      const cm = box.querySelector('#gm-custom-model').value.trim();
      const prx = box.querySelector('#gm-proxy').value.trim();
      try {
        const msg = await testConnection(draft.provider, k, cm || draft.modelByProvider[draft.provider] || p.defaultModel, prx);
        renderModal(msg, true);
      } catch (e) { renderModal(String(e.message || e), false); }
    });
    box.querySelector('#gm-clear')?.addEventListener('click', () => {
      GiorgiStore.clearKey(draft.provider);
      renderModal('გასაღები წაიშალა', true);
    });
    box.querySelector('#gm-save')?.addEventListener('click', () => {
      const k = box.querySelector('#gm-key').value.trim();
      draft.customModelByProvider[draft.provider] = box.querySelector('#gm-custom-model').value.trim();
      draft.proxyUrl = box.querySelector('#gm-proxy').value.trim();
      draft.persistKeys = box.querySelector('#gm-persist').checked;
      GiorgiStore.saveKey(draft.provider, k, draft.persistKeys);
      GiorgiStore.saveSettings(draft);
      state.settings = draft;
      closeModalRef();
      renderOverlay();
    });
  };
  renderModal();
}

function openHistoryModal() {
  if (!openModalRef) return;
  const list = GiorgiStore.loadSessions();
  openModalRef(`
    <div class="g-modal-head"><h3>📜 საუბრების ისტორია</h3><button id="gh-close" class="g-icon-x">✕</button></div>
    ${list.length
      ? list.map((s) => `<div class="g-hist-row" data-sid="${escapeHtml(s.id)}"><div><div class="g-hist-t">${escapeHtml(s.title)}</div><div class="g-hist-m">${(s.messages || []).length} შეტყობინება</div></div><button class="g-hist-del" data-del="${escapeHtml(s.id)}">🗑</button></div>`).join('')
      : '<div class="g-sec-note">ჯერ არცერთი საუბარი არ არის შენახული.</div>'}
    ${list.length ? '<button id="gh-clear" class="g-danger-btn" style="width:100%;margin-top:8px">ყველას წაშლა</button>' : ''}
  `);
  const box = document.getElementById('modal-box');
  box.querySelector('#gh-close')?.addEventListener('click', closeModalRef);
  box.querySelector('#gh-clear')?.addEventListener('click', () => { GiorgiStore.clearSessions(); state.sessions = []; state.messages = []; closeModalRef(); renderOverlay(); });
  box.querySelectorAll('.g-hist-row').forEach((row) => row.addEventListener('click', (e) => {
    if (e.target.closest('.g-hist-del')) return;
    const found = list.find((x) => x.id === row.dataset.sid);
    if (found) { state.currentSessionId = found.id; state.messages = found.messages || []; state.activeProfileId = found.profileId || null; closeModalRef(); renderOverlay(); }
  }));
  box.querySelectorAll('.g-hist-del').forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    state.sessions = GiorgiStore.deleteSession(btn.dataset.del);
    openHistoryModal();
  }));
}

export function initGiorgiChat({ openModal, closeModal }) {
  overlayEl = document.getElementById('giorgi-overlay');
  openModalRef = openModal;
  closeModalRef = closeModal;
  state.currentSessionId = newSessionId();

  const fab = document.getElementById('giorgi-fab');
  if (fab) fab.addEventListener('click', () => openGiorgiChat(null));

  if (window.visualViewport && overlayEl) {
    window.visualViewport.addEventListener('resize', () => {
      if (!overlayEl.classList.contains('hidden')) {
        overlayEl.style.height = `${window.visualViewport.height}px`;
      }
    });
  }
}

export function openGiorgiChat(launchContext = null) {
  if (!overlayEl) overlayEl = document.getElementById('giorgi-overlay');
  if (!overlayEl) return;
  if (launchContext) state.attachedContext = launchContext;
  overlayEl.classList.remove('hidden');
  document.getElementById('giorgi-fab')?.classList.add('hidden');
  sharedKnowledgeIndex.ensureLoaded().catch(() => {});
  renderOverlay();
}

export function closeGiorgiChat() {
  if (state.abortController) state.abortController.abort();
  overlayEl?.classList.add('hidden');
  document.getElementById('giorgi-fab')?.classList.remove('hidden');
}
