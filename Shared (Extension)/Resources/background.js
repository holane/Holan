// ══════════════════════════════════════════════════════════
//  Holane — background streaming engine
//
//  Lives outside the panel so generation keeps running even when
//  the user switches tabs / closes the panel. Broadcasts chunks to
//  any connected panel port; persists the final assistant message
//  (in the shared App Group store and in local storage) and shows a system
//  notification if the panel is closed when the response is ready.
//
//  providers.js (model catalog, cloud clients) comes first in the manifest's
//  background scripts, so its globals are available here.
// ══════════════════════════════════════════════════════════

// Safari's `browser` namespace is promise-based.
const api = (typeof browser !== 'undefined') ? browser
          : (typeof chrome  !== 'undefined') ? chrome
          : null;

// The in-bundle Swift handler (SafariWebExtensionHandler) answers
// `browser.runtime.sendNativeMessage(SAFARI_APP_ID, message)`. It syncs
// prefs/conversations with the host app through the App Group and runs
// Foundation Models generation. Safari ignores the id and always routes to the
// containing app's extension, but the argument is still required: called with
// the message alone, the call fails and every reply reads as "unavailable".
const SAFARI_APP_ID = 'com.davidamz.Holan';

const TASK_TTL_MS = 5 * 60 * 1000; // keep finished task state around 5 min
const LOCAL_CONVERSATIONS_KEY = 'holan.conversations';

/** taskId -> {
 *    conversationId, messageId, accumulated, status: 'streaming'|'done'|'error',
 *    error, ports: Set<Port>, finishedAt
 *  } */
const tasks = new Map();

function broadcast(task, message) {
  for (const port of task.ports) {
    try { port.postMessage(message); } catch (_) {}
  }
}

// Safari suspends or relaunches the native process whenever it likes, and the
// first message after that often fails: retry with a short backoff. A
// `generate` is sent again only when it failed fast, before the handler could
// have started on it, so the model never runs twice for one request.
const NATIVE_RETRY_DELAYS_MS = [250, 700, 1500];
const NATIVE_FAST_FAILURE_MS = 1500;

async function sendNative(message) {
  if (!api?.runtime?.sendNativeMessage) return null;
  const delays = message?.type === 'generate' ? NATIVE_RETRY_DELAYS_MS.slice(0, 1) : NATIVE_RETRY_DELAYS_MS;
  for (let attempt = 0; ; attempt++) {
    const startedAt = Date.now();
    try {
      const res = await api.runtime.sendNativeMessage(SAFARI_APP_ID, message);
      if (res !== undefined && res !== null) return res;
    } catch (err) {
      console.warn(`[Holane] native bridge failed (attempt ${attempt + 1})`, err);
    }
    const slowFailure = message?.type === 'generate' && Date.now() - startedAt > NATIVE_FAST_FAILURE_MS;
    if (attempt >= delays.length || slowFailure) return null;
    await new Promise(resolve => setTimeout(resolve, delays[attempt]));
  }
}

async function localGet(key) {
  if (!api?.storage?.local?.get) return undefined;
  try {
    const result = await api.storage.local.get(key);
    return result?.[key];
  } catch (err) {
    console.warn('[Holane] local storage read failed', err);
    return undefined;
  }
}

async function localSet(key, value) {
  if (!api?.storage?.local?.set) return;
  try {
    await api.storage.local.set({ [key]: value });
  } catch (err) {
    console.warn('[Holane] local storage write failed', err);
  }
}

/** Update the assistant message text for a given conversation in the shared store. */
async function persistAssistantText(task, finalText, options = {}) {
  try {
    const res = await sendNative({ type: 'getConversations' });
    const localConversations = await localGet(LOCAL_CONVERSATIONS_KEY);
    const nativeConversations = Array.isArray(res?.conversations) ? res.conversations : null;
    const conversations = nativeConversations?.length
      ? nativeConversations
      : (Array.isArray(localConversations) ? localConversations : []);
    const target = conversations.find(c => c.id === task.conversationId);
    if (!target) return;
    const message = (target.messages || []).find(m => m.id === task.messageId);
    if (!message) return;
    message.text = finalText;
    delete message.pending;
    // Nobody watched the reply arrive: the panel opens straight onto it next
    // time and flags it in the conversation list.
    if (task.ports.size === 0 && !options.seen) target.unreadReply = true;
    target.updatedAt = new Date().toISOString();
    await Promise.all([
      sendNative({ type: 'setConversations', conversations }),
      localSet(LOCAL_CONVERSATIONS_KEY, conversations),
    ]);
  } catch (err) {
    console.warn('[Holane] persistAssistantText failed', err);
  }
}

const NOTIFICATION_TITLES = {
  ready: {
    en: 'Holane — Response ready', fr: 'Holane — Réponse prête',
    es: 'Holane — Respuesta lista', de: 'Holane — Antwort bereit',
  },
  error: {
    en: 'Holane — Error', fr: 'Holane — Erreur',
    es: 'Holane — Error', de: 'Holane — Fehler',
  },
};

/** Calls a browser API whose result nobody needs and swallows its failure. */
function fireAndForget(start) {
  try {
    start()?.catch?.(() => {});
  } catch (_) {}
}

/** notificationId -> { conversationId, windowId }, for the click handler. */
const notificationTargets = new Map();

/**
 * Tells any open panel that a reply landed, even one that is not subscribed to
 * the task (the user switched conversations mid-reply). Without this the panel
 * keeps the empty placeholder in memory and its next save erases the reply.
 */
function announceFinished(taskId, task) {
  const message = {
    type: 'generationFinished',
    taskId,
    conversationId: task.conversationId,
    messageId: task.messageId,
    text: task.status === 'done' ? task.accumulated : '',
    error: task.status === 'error' ? task.error : null,
  };
  // Fails when no panel is open, which is fine: nothing is listening.
  if (api?.runtime?.sendMessage) fireAndForget(() => api.runtime.sendMessage(message));
}

async function showCompletionNotification(task, isError) {
  if (!api?.notifications?.create) return;
  if (task.ports.size > 0) return; // panel is open and listening, no need

  const lang = await menuLanguage();
  const titles = NOTIFICATION_TITLES[isError ? 'error' : 'ready'];
  const body = isError
    ? (task.error || 'Generation failed')
    : (task.accumulated || '').slice(0, 180) +
      ((task.accumulated || '').length > 180 ? '…' : '');

  const id = `holan-${task.conversationId}`;
  notificationTargets.set(id, { conversationId: task.conversationId, windowId: task.windowId });
  fireAndForget(() => api.notifications.create(id, {
    type: 'basic',
    iconUrl: 'images/icon-128.png',
    title: titles[lang] || titles.en,
    message: body || ' ',
  }));
}

async function loadModelSettings() {
  return normalizeModelSettings(await localGet(LOCAL_MODEL_SETTINGS_KEY));
}

async function runGeneration(taskId, request) {
  const settings = await loadModelSettings();
  if (activeModel(settings).provider.cloud) runCloudGeneration(taskId, request, settings);
  else runBridgeGeneration(taskId, request);
}

/** Records how a task ended, saves the reply, and tells whoever is listening. */
async function settleTask(taskId, task, outcome) {
  if (task.status !== 'streaming') return; // already finished or errored
  if (outcome.error) {
    task.status = 'error';
    task.error = outcome.error;
    task.finishedAt = Date.now();
    await persistAssistantText(task, `Error: ${task.error}`);
    broadcast(task, { type: 'error', taskId, messageId: task.messageId, error: task.error });
  } else {
    // Stopped by the user: keep what had streamed in so far.
    const finalText = outcome.stopped
      ? (task.accumulated || outcome.stoppedText || '…')
      : (outcome.text || task.accumulated || '(empty response)');
    task.accumulated = finalText;
    task.status = 'done';
    task.finishedAt = Date.now();
    // A stopped reply was stopped from the open panel: nothing to announce.
    await persistAssistantText(task, finalText, { seen: !!outcome.stopped });
    broadcast(task, { type: 'done', taskId, messageId: task.messageId, accumulated: finalText });
  }
  announceFinished(taskId, task);
  if (!outcome.stopped) showCompletionNotification(task, !!outcome.error);
  setTimeout(() => {
    const t = tasks.get(taskId);
    if (t && t.status !== 'streaming') tasks.delete(taskId);
  }, TASK_TTL_MS);
}

// Chunks arrive faster than a panel can re-render Markdown; forward at most
// one every CHUNK_INTERVAL_MS (the final text always goes out with `done`).
const CHUNK_INTERVAL_MS = 50;

/** Streams one reply from the cloud provider picked in the settings. */
async function runCloudGeneration(taskId, request, settings) {
  const task = tasks.get(taskId);
  if (!task) return;
  let lastSent = 0;
  try {
    const text = await streamCloudReply({
      settings,
      system: request.system,
      prompt: request.prompt,
      history: request.history || [],
      signal: task.controller?.signal,
      onText: accumulated => {
        task.accumulated = accumulated;
        const now = Date.now();
        if (now - lastSent < CHUNK_INTERVAL_MS) return;
        lastSent = now;
        broadcast(task, { type: 'chunk', taskId, messageId: task.messageId, accumulated });
      },
    });
    await settleTask(taskId, task, { text });
  } catch (err) {
    if (task.cancelled) return; // settled by cancelGeneration
    await settleTask(taskId, task, { error: String(err?.message || err || 'Generation failed') });
  }
}

/**
 * One reply from the in-bundle Swift handler (Foundation Models).
 * Native messaging is request/response, so the whole reply arrives at once.
 * (The popup normally generates on its own — see popup.js.)
 */
async function runBridgeGeneration(taskId, request) {
  const task = tasks.get(taskId);
  if (!task) return;

  try {
    const res = await sendNative({ type: 'generate', ...request });
    if (!res || res.ok !== true) {
      throw new Error(res?.reason || res?.error || 'Generation failed');
    }
    await settleTask(taskId, task, { text: res.text || '(empty response)' });
  } catch (err) {
    await settleTask(taskId, task, { error: String(err?.message || err || 'Generation failed') });
  }
}

// ── Message handler ───────────────────────────────────────
api?.runtime?.onMessage?.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'startGeneration') {
    const { taskId, conversationId, messageId, windowId, request } = msg;
    if (!taskId || !request?.prompt) {
      sendResponse({ ok: false, error: 'invalid args' });
      return;
    }
    if (tasks.has(taskId)) {
      sendResponse({ ok: true, alreadyRunning: true });
      return;
    }
    tasks.set(taskId, {
      conversationId,
      messageId,
      windowId: windowId ?? null,
      accumulated: '',
      status: 'streaming',
      error: null,
      ports: new Set(),
      finishedAt: 0,
      controller: typeof AbortController === 'function' ? new AbortController() : null,
      cancelled: false,
    });
    runGeneration(taskId, request);
    sendResponse({ ok: true });
    return;
  }

  // The panel's Stop button: abort the provider request and keep the partial reply.
  if (msg.type === 'cancelGeneration') {
    const task = tasks.get(msg.taskId);
    if (!task || task.status !== 'streaming') {
      sendResponse({ ok: false });
      return;
    }
    task.cancelled = true;
    try { task.controller?.abort(); } catch (_) {}
    settleTask(msg.taskId, task, { stopped: true, stoppedText: msg.stoppedText })
      .then(() => sendResponse({ ok: true, text: task.accumulated }));
    return true;
  }

  if (msg.type === 'getActiveTaskForConversation') {
    for (const [taskId, task] of tasks) {
      if (task.conversationId === msg.conversationId) {
        sendResponse({
          ok: true,
          taskId,
          messageId: task.messageId,
          accumulated: task.accumulated,
          status: task.status,
          error: task.error,
        });
        return;
      }
    }
    sendResponse({ ok: false });
    return;
  }
});

// ── Port subscription for live streaming chunks ───────────
api?.runtime?.onConnect?.addListener(port => {
  if (!port.name?.startsWith('subscribe:')) return;
  const taskId = port.name.slice('subscribe:'.length);
  const task = tasks.get(taskId);
  if (!task) {
    try {
      port.postMessage({ type: 'unknown', taskId });
      port.disconnect();
    } catch (_) {}
    return;
  }
  task.ports.add(port);
  try {
    port.postMessage({
      type: 'snapshot',
      taskId,
      messageId: task.messageId,
      accumulated: task.accumulated,
      status: task.status,
      error: task.error,
    });
  } catch (_) {}
  port.onDisconnect.addListener(() => {
    task.ports.delete(port);
  });
});

// ── Notification click — open the panel on that conversation ──
api?.notifications?.onClicked?.addListener(notificationId => {
  const target = notificationTargets.get(notificationId);
  notificationTargets.delete(notificationId);
  try { api.notifications.clear(notificationId); } catch (_) {}

  // Open first, while the click still counts as a user gesture; the reply's
  // conversation is flagged `unreadReply`, so the panel selects it on boot.
  if (api?.action?.openPopup) {
    // May be refused outside a user gesture; the icon is one click away.
    try { api.action.openPopup()?.catch?.(() => {}); } catch (_) {}
  }
  if (target?.windowId != null && api?.windows?.update) {
    fireAndForget(() => api.windows.update(target.windowId, { focused: true }));
  }
});

api?.notifications?.onClosed?.addListener(notificationId => {
  notificationTargets.delete(notificationId);
});

// ══════════════════════════════════════════════════════════
//  Pending actions, context menus, rewrites, translation
// ══════════════════════════════════════════════════════════

const LOCAL_PREFS_KEY = 'holan.preferences';
const LOCAL_PENDING_ACTION_KEY = 'holan.pendingAction';
const LOCAL_CUSTOM_ACTIONS_KEY = 'holan.customQuickActions';
const CUSTOM_MENU_PREFIX = 'holan-custom-';


/**
 * Reveal Holane (the toolbar popup), optionally with a pending quick action
 * queued for the UI. Opening needs a user gesture that does not survive an
 * await, so this must stay in the synchronous stretch of a menu-click /
 * command handler — hence starting the open call before awaiting the
 * pending-action write.
 */
async function openHolanInterface(pendingAction) {
  const pending = pendingAction?.type
    ? localSet(LOCAL_PENDING_ACTION_KEY, {
        ...pendingAction,
        createdAt: new Date().toISOString(),
      })
    : Promise.resolve();

  try {
    if (api?.action?.openPopup) {
      const opened = Promise.resolve(api.action.openPopup());
      await pending;
      await opened;
      return { ok: true, mode: 'popup' };
    }
  } catch (err) {
    console.warn('[Holane] action.openPopup failed', err);
  }

  await pending;
  return { ok: false, error: 'Unable to open Holane from this browser context.' };
}

// ── Context menus ──────────────────────────────────────────
//  Right-click entries that feed the panel's pending-action pipeline:
//  built-in actions on the selection/page, plus the user's custom quick
//  actions (shared with the panel pills via storage.local).

const MENU_LABELS = {
  explainSelection: {
    en: 'Explain selection with Holane', fr: 'Expliquer la sélection avec Holane',
    es: 'Explicar la selección con Holane', de: 'Auswahl mit Holane erklären',
  },
  translateSelection: {
    en: 'Translate selection with Holane', fr: 'Traduire la sélection avec Holane',
    es: 'Traducir la selección con Holane', de: 'Auswahl mit Holane übersetzen',
  },
  summary: {
    en: 'Summarize page with Holane', fr: 'Résumer la page avec Holane',
    es: 'Resumir la página con Holane', de: 'Seite mit Holane zusammenfassen',
  },
  analyze: {
    en: 'Analyze page with Holane', fr: 'Analyser la page avec Holane',
    es: 'Analizar la página con Holane', de: 'Seite mit Holane analysieren',
  },
};

const BUILTIN_MENU_ITEMS = [
  { id: 'holan-explain-selection', type: 'explainSelection', contexts: ['selection'] },
  { id: 'holan-translate-selection', type: 'translateSelection', contexts: ['selection'] },
  { id: 'holan-summarize-page', type: 'summary', contexts: ['page'] },
  { id: 'holan-analyze-page', type: 'analyze', contexts: ['page'] },
];

// Writing help inside text fields: rewrites happen in place on the page
// (via content.js) instead of opening the panel.
const REWRITE_MENU_ITEMS = [
  { id: 'holan-rewrite-improve', mode: 'improve' },
  { id: 'holan-rewrite-fix', mode: 'fix' },
];

const REWRITE_LABELS = {
  improve: {
    en: 'Improve writing with Holane', fr: 'Améliorer le texte avec Holane',
    es: 'Mejorar el texto con Holane', de: 'Text mit Holane verbessern',
  },
  fix: {
    en: 'Fix spelling & grammar with Holane', fr: "Corriger l'orthographe avec Holane",
    es: 'Corregir ortografía con Holane', de: 'Rechtschreibung mit Holane korrigieren',
  },
};

const REWRITE_SYSTEM = {
  improve: 'You are a writing assistant. Rewrite the text to be clearer, more natural, and well structured while preserving its meaning, tone, and language. Return ONLY the rewritten text — no quotes, no commentary, no Markdown fences.',
  fix: 'You are a proofreader. Fix spelling, grammar, and punctuation without changing the meaning, style, or language. Return ONLY the corrected text — no quotes, no commentary, no Markdown fences.',
};

async function menuLanguage() {
  // The host app's prefs win.
  const native = await sendNative({ type: 'getPrefs' });
  if (native?.prefs?.language) return native.prefs.language;
  const prefs = await localGet(LOCAL_PREFS_KEY);
  return prefs?.language || 'en';
}

// Mirror of the custom actions the menus were built from, so a click can be
// resolved without an await (which would cost the panel its user gesture).
let customActionsCache = [];

/** `create` reports failures through lastError, not by throwing — pass a
 *  callback so a duplicate id stays a warning instead of an unchecked error. */
function createMenuItem(menus, props) {
  try {
    menus.create(props, () => {
      const err = api?.runtime?.lastError || null;
      if (err) console.warn('[Holane] contextMenus.create failed', props.id, err.message);
    });
  } catch (err) {
    console.warn('[Holane] contextMenus.create threw', props.id, err);
  }
}

async function doRebuildContextMenus() {
  const menus = api?.contextMenus;
  if (!menus?.create) return;

  // Read everything up front: any await between removeAll and the create calls
  // is a window where a concurrent rebuild can slip its own items in.
  const lang = await menuLanguage();
  const custom = await localGet(LOCAL_CUSTOM_ACTIONS_KEY);
  customActionsCache = Array.isArray(custom) ? custom : [];

  try { await menus.removeAll(); } catch (_) {}

  for (const item of BUILTIN_MENU_ITEMS) {
    const labels = MENU_LABELS[item.type];
    createMenuItem(menus, { id: item.id, title: labels[lang] || labels.en, contexts: item.contexts });
  }

  for (const item of REWRITE_MENU_ITEMS) {
    const labels = REWRITE_LABELS[item.mode];
    createMenuItem(menus, { id: item.id, title: labels[lang] || labels.en, contexts: ['editable'] });
  }

  for (const action of customActionsCache) {
    if (!action?.id || !action?.label || !action?.prompt) continue;
    createMenuItem(menus, {
      id: `${CUSTOM_MENU_PREFIX}${action.id}`,
      title: `${action.label} — Holane`,
      contexts: ['selection', 'page'],
    });
  }
}

// Several triggers can fire in the same wake-up (top level, onInstalled,
// onStartup, storage change). Queue rebuilds so they never interleave —
// otherwise two passes each removeAll then each create, and the second one
// hits "duplicate id".
let menuRebuildQueue = Promise.resolve();
function rebuildContextMenus() {
  menuRebuildQueue = menuRebuildQueue
    .then(doRebuildContextMenus)
    .catch(err => { console.warn('[Holane] rebuildContextMenus failed', err); });
  return menuRebuildQueue;
}

/** Resolves a custom-action menu id. Hits the in-memory mirror synchronously
 *  (keeping the click's user gesture alive); only a cold worker that has not
 *  rebuilt its menus yet falls back to reading storage. */
function findCustomAction(menuItemId) {
  const match = a => `${CUSTOM_MENU_PREFIX}${a?.id}` === menuItemId;
  const cached = customActionsCache.find(match);
  if (cached) return cached;
  return localGet(LOCAL_CUSTOM_ACTIONS_KEY)
    .then(custom => (Array.isArray(custom) ? custom : []).find(match) || null);
}

api?.contextMenus?.onClicked?.addListener(async (info, tab) => {
  // Rewrite entries stay on the page: the content script collects the field
  // text, asks us to generate, and replaces it in place.
  const rewrite = REWRITE_MENU_ITEMS.find(item => item.id === info.menuItemId);
  if (rewrite) {
    if (tab?.id == null) return;
    try { api.tabs.sendMessage(tab.id, { type: 'holanRewrite', mode: rewrite.mode }); } catch (_) {}
    return;
  }

  const builtin = BUILTIN_MENU_ITEMS.find(item => item.id === info.menuItemId);
  const isCustom = String(info.menuItemId).startsWith(CUSTOM_MENU_PREFIX);
  if (!builtin && !isCustom) return;

  const base = {
    selection: info.selectionText || '',
    url: tab?.url || info.pageUrl || '',
    title: tab?.title || '',
    autoSend: true,
  };

  let action = null;
  if (builtin) {
    action = { type: builtin.type, ...base };
  } else {
    // Only await on a cache miss: even a resolved await ends the gesture.
    const found = findCustomAction(info.menuItemId);
    const item = typeof found?.then === 'function' ? await found : found;
    if (item) action = { type: 'custom', prompt: item.prompt, ...base };
  }
  if (!action) return;

  await openHolanInterface(action);
});

// Rebuild when custom actions or the UI language change, and at startup.
api?.storage?.onChanged?.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[LOCAL_CUSTOM_ACTIONS_KEY] || changes[LOCAL_PREFS_KEY]) rebuildContextMenus();
});
api?.runtime?.onInstalled?.addListener(() => { rebuildContextMenus(); });
api?.runtime?.onStartup?.addListener(() => { rebuildContextMenus(); });
rebuildContextMenus();

// ── One-shot generation (rewrites & inline translation) ────

async function backgroundPrefs() {
  // The host app's prefs win.
  const native = await sendNative({ type: 'getPrefs' });
  const local = (await localGet(LOCAL_PREFS_KEY)) || {};
  const n = native?.prefs || {};
  return { language: n.language || local.language || 'en' };
}

/**
 * One-shot generation for rewrites, inline translation, titles and archive
 * summaries, through the in-bundle handler (request/response).
 */
async function generateOnce(system, input, opts = {}) {
  const settings = await loadModelSettings();
  if (activeModel(settings).provider.cloud) {
    try {
      const text = await streamCloudReply({
        settings, system, prompt: input, history: [], maxTokens: opts.maxTokens || 600, quick: true,
      });
      return { ok: true, text: text.trim() };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }

  const language = opts.language || (await backgroundPrefs()).language;

  const res = await sendNative({
    type: 'generate', system, language, prompt: input, history: [],
  });
  if (res?.ok === true && res.text?.trim()) return { ok: true, text: res.text.trim() };
  return { ok: false, error: res?.reason || res?.error || 'Generation unavailable' };
}

async function rewriteText(mode, text) {
  const system = REWRITE_SYSTEM[mode];
  const input = String(text || '').trim().slice(0, 6000);
  if (!system || !input) return { ok: false, error: 'empty' };
  return generateOnce(system, input);
}

// ── Inline selection translation ───────────────────────────

const LANGUAGE_NAMES = {
  en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', it: 'Italiano',
  pt: 'Português', nl: 'Nederlands', ja: '日本語', zh: '中文', ko: '한국어',
  ar: 'العربية', ru: 'Русский',
};

async function translateText(text) {
  const input = String(text || '').trim().slice(0, 3000);
  if (!input) return { ok: false, error: 'empty' };
  const prefs = await backgroundPrefs();
  const target = LANGUAGE_NAMES[prefs.language] || 'English';
  const system = `You are a translator. Translate the user's text into ${target}. `
    + `If the text is already in ${target}, translate it into English instead. `
    + 'Return ONLY the translation — no quotes, no commentary, no Markdown.';
  return generateOnce(system, input, { language: prefs.language });
}

// ── Live proofreading ──────────────────────────────────────
//  proofread.js sends the text of the field being typed in; the on-device
//  model answers with a JSON list of mistakes, each one a verbatim excerpt of
//  the text plus its fix, so the page can locate and underline it.

const PROOFREAD_MAX_CHARS = 2000;
const PROOFREAD_MAX_ISSUES = 25;
const PROOFREAD_TYPES = new Set(['spelling', 'grammar', 'punctuation']);
const proofreadCache = new Map(); // text -> { ok, issues }, oldest first

function proofreadSystem(languageName) {
  return 'You are a meticulous proofreader. Find the spelling, grammar, conjugation, '
    + 'agreement and punctuation mistakes in the user\'s text, whatever language it is '
    + 'written in. Do not rewrite for style, do not change the meaning, and ignore '
    + 'names, URLs, code, hashtags and emoji.\n'
    + 'Reply with ONLY a JSON array — no prose, no Markdown fences. Each item is '
    + '{"error": "<the wrong word or short phrase, copied exactly from the text>", '
    + '"fix": "<its corrected replacement, in the text\'s own language>", '
    + '"type": "spelling" | "grammar" | "punctuation", '
    + `"why": "<a very short explanation in ${languageName}>"}. `
    + 'Keep "error" as short as possible (one to four words). '
    + 'If the text has no mistakes, reply [].';
}

/** Pulls the JSON array out of the model's reply and keeps only issues that
 *  really point into `text`; a small model will sometimes invent excerpts. */
function parseProofreadIssues(reply, text) {
  const raw = String(reply || '').replace(/```(?:json)?/gi, '');
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start === -1 || end <= start) return null;
  let items;
  try { items = JSON.parse(raw.slice(start, end + 1)); } catch (_) { return null; }
  if (!Array.isArray(items)) return null;

  const seen = new Set();
  const issues = [];
  for (const item of items) {
    const error = typeof item?.error === 'string' ? item.error : '';
    const fix = typeof item?.fix === 'string' ? item.fix : '';
    if (!error.trim() || error === fix || !text.includes(error)) continue;
    const key = `${error}\u0000${fix}`;
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push({
      error,
      fix,
      type: PROOFREAD_TYPES.has(item.type) ? item.type : 'grammar',
      why: typeof item.why === 'string' ? item.why.slice(0, 200) : '',
    });
    if (issues.length >= PROOFREAD_MAX_ISSUES) break;
  }
  return issues;
}

async function proofreadText(text) {
  const input = String(text || '').slice(0, PROOFREAD_MAX_CHARS);
  if (!input.trim()) return { ok: true, issues: [] };

  const cached = proofreadCache.get(input);
  if (cached) return cached;

  const prefs = await backgroundPrefs();
  const languageName = LANGUAGE_NAMES[prefs.language] || 'English';
  const res = await generateOnce(proofreadSystem(languageName), input, {
    language: prefs.language,
    maxTokens: 700,
  });
  if (!res.ok) return { ok: false, error: res.error };

  const issues = parseProofreadIssues(res.text, input);
  if (!issues) return { ok: false, error: 'unreadable proofreading reply' };

  const result = { ok: true, issues };
  proofreadCache.set(input, result);
  if (proofreadCache.size > 60) proofreadCache.delete(proofreadCache.keys().next().value);
  return result;
}

// ── Per-tab page history ("compare with previous page") ────
//  Best-effort, in-memory: each completed navigation stores a light context
//  snapshot; the panel can then attach the previous page next to the
//  current one. Lost when the extension process restarts — acceptable.

const tabPageHistory = new Map(); // tabId -> { current, previous }

api?.tabs?.onUpdated?.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (!/^https?:/.test(tab?.url || '')) return;
  // Give the content script a moment to settle in.
  setTimeout(async () => {
    try {
      const ctx = await api.tabs.sendMessage(tabId, { type: 'getPageContext', light: true });
      if (!ctx?.ok || !ctx.url) return;
      const entry = tabPageHistory.get(tabId) || {};
      if (entry.current && entry.current.url !== ctx.url) entry.previous = entry.current;
      entry.current = {
        title: ctx.title || '',
        url: ctx.url,
        favIconUrl: ctx.favIconUrl || '',
        excerpt: (ctx.excerpt || '').slice(0, 6000),
      };
      tabPageHistory.set(tabId, entry);
    } catch (_) {}
  }, 500);
});

api?.tabs?.onRemoved?.addListener(tabId => tabPageHistory.delete(tabId));

// ── Messages for rewrites, translation and page history ────
api?.runtime?.onMessage?.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'rewriteText') {
    rewriteText(msg.mode, msg.text).then(sendResponse);
    return true;
  }
  if (msg.type === 'translateText') {
    translateText(msg.text).then(sendResponse);
    return true;
  }
  if (msg.type === 'proofreadText') {
    proofreadText(msg.text).then(sendResponse);
    return true;
  }
  // Short one-shot generations (conversation titles, archive summaries).
  // (The popup normally calls its bridge directly.)
  if (msg.type === 'generateOnce') {
    generateOnce(msg.system, msg.prompt, {
      language: msg.language,
      maxTokens: msg.maxTokens,
    }).then(sendResponse);
    return true;
  }
  // The settings ask for the provider's live model list, which also checks the key.
  if (msg.type === 'listProviderModels') {
    fetchProviderModels(msg.provider, msg.key)
      .then(models => sendResponse({ ok: true, models }))
      .catch(err => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  if (msg.type === 'getPreviousPage') {
    const entry = tabPageHistory.get(msg.tabId);
    sendResponse({ ok: true, previous: entry?.previous || null });
    return;
  }
});

// ── Keyboard commands ──────────────────────────────────────
//  "Open Holane" is the manifest's `_execute_action`, which Safari handles
//  itself and never routes through onCommand. `summarize-page` queues a
//  pending action and opens the popup straight onto the running request.
//  Opening is gated on the shortcut's user gesture, which does not survive an
//  await — so the page details come from the listener's tab argument when the
//  browser passes one, and the tab is only queried as a fallback.
api?.commands?.onCommand?.addListener(async (command, commandTab) => {
  if (command !== 'summarize-page') return;

  const pending = { type: 'summary', url: '', title: '', autoSend: true };
  let tab = commandTab || null;
  if (!tab) {
    try {
      const tabs = await api.tabs.query({ active: true, currentWindow: true });
      tab = tabs?.[0] || null;
    } catch (_) {}
  }
  pending.url = tab?.url || '';
  pending.title = tab?.title || '';

  await openHolanInterface(pending);
});
