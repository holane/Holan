// ══════════════════════════════════════════════════════════
//  Holan — background streaming engine
//
//  Lives outside the panel so generation keeps running even when
//  the user switches tabs / closes the panel. Broadcasts chunks to
//  any connected panel port; persists the final assistant message
//  (in the shared App Group store on Safari, local storage elsewhere)
//  and shows a system notification if the panel is closed when the
//  response is ready.
//
//  Browser differences come from `PLATFORM` (platforms/<browser>/platform.js),
//  which build_extensions.py prepends to this file.
// ══════════════════════════════════════════════════════════

const api = (typeof browser !== 'undefined') ? browser
          : (typeof chrome  !== 'undefined') ? chrome
          : null;

const TASK_TTL_MS = 5 * 60 * 1000; // keep finished task state around 5 min
const LOCAL_CONVERSATIONS_KEY = 'holan.conversations';

// Chrome and Firefox: every reply comes from Apple's on-device model, reached
// through the stdio native-messaging host in `macOS (Native Host)/`. The
// browser cannot load the Foundation Models framework itself, so the host is
// the only bridge — and it must be registered first (`HolanNativeHost
// --install`), otherwise connecting fails with "Specified native messaging
// host not found" (Chrome) / "no such native application" (Firefox).
// Safari has no stdio host: its in-bundle Swift handler answers `sendNative`.
const NATIVE_HOST = PLATFORM.nativeHost;

if (PLATFORM.panel === 'sidePanel') {
  // Holan opens in the Chrome side panel (manifest `side_panel`), docked next
  // to the page instead of floating under the toolbar icon. Clicking the
  // action toggles the panel; the keyboard shortcut and context menus open it
  // via `openHolanInterface()` below.
  api?.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true })
    ?.catch?.(err => console.warn('[Holan] setPanelBehavior failed', err));
} else if (PLATFORM.panel === 'sidebar') {
  // Holan opens in the Firefox sidebar (manifest `sidebar_action`). Firefox
  // has no `openPanelOnActionClick` equivalent, so the toolbar button toggles
  // the sidebar by hand — the action deliberately declares no `default_popup`
  // so `onClicked` fires at all.
  api?.action?.onClicked?.addListener(() => {
    try { api.sidebarAction?.toggle?.(); }
    catch (err) { console.warn('[Holan] sidebarAction.toggle failed', err); }
  });
}
// Safari: the action's `default_popup` is Holan; nothing to wire up.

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

async function sendNative(message) {
  // The Safari build talks to the host app through its in-bundle Swift
  // handler. Chrome and Firefox have no such companion (their stdio host is
  // only for generation), so local storage is the source of truth there.
  if (!HAS_SAFARI_BRIDGE || !api?.runtime?.sendNativeMessage) return null;
  try {
    return await api.runtime.sendNativeMessage(message);
  } catch (err) {
    console.warn('[Holan] native bridge failed', err);
    return null;
  }
}

async function localGet(key) {
  if (!api?.storage?.local?.get) return undefined;
  try {
    if (USES_PROMISES) {
      const result = await api.storage.local.get(key);
      return result?.[key];
    }
    return await new Promise(resolve => {
      chrome.storage.local.get(key, result => resolve(result?.[key]));
    });
  } catch (err) {
    console.warn('[Holan] local storage read failed', err);
    return undefined;
  }
}

async function localSet(key, value) {
  if (!api?.storage?.local?.set) return;
  try {
    if (USES_PROMISES) {
      await api.storage.local.set({ [key]: value });
      return;
    }
    await new Promise(resolve => chrome.storage.local.set({ [key]: value }, resolve));
  } catch (err) {
    console.warn('[Holan] local storage write failed', err);
  }
}

/** Update the assistant message text for a given conversation in the shared store. */
async function persistAssistantText(task, finalText) {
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
    target.updatedAt = new Date().toISOString();
    await Promise.all([
      sendNative({ type: 'setConversations', conversations }),
      localSet(LOCAL_CONVERSATIONS_KEY, conversations),
    ]);
  } catch (err) {
    console.warn('[Holan] persistAssistantText failed', err);
  }
}

function showCompletionNotification(task, isError) {
  if (!api?.notifications?.create) return;
  if (task.ports.size > 0) return; // panel is open and listening, no need

  const title = isError ? 'Holan — Error' : 'Holan — Response ready';
  const body = isError
    ? (task.error || 'Generation failed')
    : (task.accumulated || '').slice(0, 180) +
      ((task.accumulated || '').length > 180 ? '…' : '');

  try {
    api.notifications.create(`holan-${task.conversationId}`, {
      type: 'basic',
      iconUrl: 'images/icon-128.png',
      title,
      message: body || ' ',
    });
  } catch (err) {
    console.warn('[Holan] notifications.create failed', err);
  }
}

function runGeneration(taskId, request) {
  if (HAS_SAFARI_BRIDGE) runBridgeGeneration(taskId, request);
  else runHostGeneration(taskId, request);
}

/**
 * Streams one reply from the on-device model through the stdio native host.
 *
 * `connectNative` (rather than `sendNativeMessage`) because the host emits many
 * messages per request: a `chunk` per snapshot, then one `done`. The chunks
 * carry the *accumulated* text, matching what the panel's chunk handler already
 * expected from the old SSE transport, so the panel side is unchanged.
 */
function runHostGeneration(taskId, request) {
  const task = tasks.get(taskId);
  if (!task) return;

  const settle = async (outcome) => {
    if (task.status !== 'streaming') return; // already finished or errored
    if (outcome.error) {
      task.status = 'error';
      task.error = outcome.error;
      task.finishedAt = Date.now();
      await persistAssistantText(task, `Error: ${task.error}`);
      broadcast(task, { type: 'error', taskId, messageId: task.messageId, error: task.error });
      showCompletionNotification(task, true);
    } else {
      const finalText = outcome.text || task.accumulated || '(empty response)';
      task.accumulated = finalText;
      task.status = 'done';
      task.finishedAt = Date.now();
      await persistAssistantText(task, finalText);
      broadcast(task, { type: 'done', taskId, messageId: task.messageId, accumulated: finalText });
      showCompletionNotification(task, false);
    }
    setTimeout(() => {
      const t = tasks.get(taskId);
      if (t && t.status !== 'streaming') tasks.delete(taskId);
    }, TASK_TTL_MS);
  };

  let port;
  try {
    port = api.runtime.connectNative(NATIVE_HOST);
  } catch (err) {
    settle({ error: nativeHostError(err) });
    return;
  }
  task.nativePort = port;

  port.onMessage.addListener(msg => {
    if (!msg || msg.requestId !== taskId) return;
    if (msg.type === 'chunk') {
      task.accumulated = msg.accumulated || '';
      broadcast(task, { type: 'chunk', taskId, messageId: task.messageId, accumulated: task.accumulated });
      return;
    }
    if (msg.type === 'done') {
      settle({ text: msg.text });
      try { port.disconnect(); } catch (_) {}
      return;
    }
    if (msg.type === 'error') {
      settle({ error: msg.error || 'Generation failed' });
      try { port.disconnect(); } catch (_) {}
    }
  });

  // Fires both when the host exits normally and when it could not be launched
  // at all; `settle` is a no-op once the task has already finished. Firefox
  // reports the reason on `port.error` rather than `runtime.lastError`.
  port.onDisconnect.addListener(() => {
    const err = api.runtime.lastError || port.error;
    settle({ error: err ? nativeHostError(err) : 'The on-device model stopped unexpectedly.' });
  });

  try {
    port.postMessage({
      type: 'generate',
      requestId: taskId,
      stream: true,
      system: request.system,
      language: request.language,
      prompt: request.prompt,
      history: request.history || [],
    });
  } catch (err) {
    settle({ error: nativeHostError(err) });
  }
}

/**
 * Safari: one reply from the in-bundle Swift handler (Foundation Models).
 * Native messaging is request/response there, so the whole reply arrives at
 * once. (The Safari popup normally generates on its own — see popup.js.)
 */
async function runBridgeGeneration(taskId, request) {
  const task = tasks.get(taskId);
  if (!task) return;

  try {
    const res = await sendNative({ type: 'generate', ...request });
    if (!res || res.ok !== true) {
      throw new Error(res?.reason || res?.error || 'Generation failed');
    }
    const finalText = res.text || '(empty response)';
    broadcast(task, { type: 'chunk', taskId, messageId: task.messageId, accumulated: finalText });

    task.accumulated = finalText;
    task.status = 'done';
    task.finishedAt = Date.now();

    await persistAssistantText(task, finalText);
    broadcast(task, { type: 'done', taskId, messageId: task.messageId, accumulated: finalText });
    showCompletionNotification(task, false);
  } catch (err) {
    task.status = 'error';
    task.error = String(err?.message || err || 'Generation failed');
    task.finishedAt = Date.now();
    const errorText = `Error: ${task.error}`;
    await persistAssistantText(task, errorText);
    broadcast(task, { type: 'error', taskId, messageId: task.messageId, error: task.error });
    showCompletionNotification(task, true);
  } finally {
    setTimeout(() => {
      const t = tasks.get(taskId);
      if (t && t.status !== 'streaming') tasks.delete(taskId);
    }, TASK_TTL_MS);
  }
}

/** Turns the browser's terse native-messaging failures into something actionable. */
function nativeHostError(err) {
  const message = String(err?.message || err || 'Native host unavailable');
  // The API itself is missing rather than the host: the running instance was
  // loaded before `nativeMessaging` was added to the manifest, so the browser
  // never granted it. Reloading the extension re-reads the manifest.
  if (/is not a function|undefined is not|sendNativeMessage|connectNative/i.test(message)
      && !api?.runtime?.connectNative) {
    return 'Holan is missing the nativeMessaging permission. Reload the extension '
      + `in ${PLATFORM.extensionsPage} so the browser re-reads the manifest.`;
  }
  if (/not found|no such native|not installed/i.test(message)) {
    return 'Holan\'s on-device bridge is not registered. Open the Holan app, or run '
      + '`HolanNativeHost --install` once, then try again.';
  }
  // Chrome says "forbidden"; Firefox says "not allowed" / "does not have permission".
  if (/forbidden|not allowed|does not have permission/i.test(message)) {
    return 'This browser is not allowed to use Holan\'s on-device bridge. '
      + 'Re-run `HolanNativeHost --install` so the manifest lists this extension.';
  }
  return message;
}

// ── Message handler ───────────────────────────────────────
api?.runtime?.onMessage?.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'startGeneration') {
    const { taskId, conversationId, messageId, request } = msg;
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
      accumulated: '',
      status: 'streaming',
      error: null,
      ports: new Set(),
      nativePort: null,
      finishedAt: 0,
    });
    runGeneration(taskId, request);
    sendResponse({ ok: true });
    return;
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

// ── Notification click — try to open the panel ────────────
api?.notifications?.onClicked?.addListener(notificationId => {
  try { api.notifications.clear(notificationId); } catch (_) {}
  if (PLATFORM.panel === 'sidebar') {
    // Firefox does not count a notification click as the user gesture that
    // `sidebarAction.open()` requires, so try it and let the failure be
    // silent — the toolbar button is still one click away.
    try { api.sidebarAction?.open?.()?.catch?.(() => {}); } catch (_) {}
  }
  // Chrome and Safari can't programmatically open the panel/popup from here,
  // but the user clicking the notification will surface our app icon — they
  // can re-open it manually.
});

// ══════════════════════════════════════════════════════════
//  Pending actions, context menus, rewrites, translation
// ══════════════════════════════════════════════════════════

const LOCAL_PREFS_KEY = 'holan.preferences';
const LOCAL_PENDING_ACTION_KEY = 'holan.pendingAction';
const LOCAL_CUSTOM_ACTIONS_KEY = 'holan.customQuickActions';
const CUSTOM_MENU_PREFIX = 'holan-custom-';

function maybePromiseAction(start) {
  if (USES_PROMISES) {
    const result = start();
    return result && typeof result.then === 'function' ? result : Promise.resolve(result);
  }
  return new Promise((resolve, reject) => {
    start(result => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message)); else resolve(result);
    });
  });
}

/**
 * Reveal Holan, optionally with a pending quick action queued for the UI.
 * Chrome prefers the side panel, Firefox the sidebar; everything falls back to
 * the toolbar popup (which is the only surface on Safari). Opening needs a user
 * gesture that does not survive an await, so this must stay in the
 * synchronous stretch of a menu-click / command handler — hence starting the
 * open call before awaiting the pending-action write.
 */
async function openHolanInterface(pendingAction, tab) {
  const pending = pendingAction?.type
    ? localSet(LOCAL_PENDING_ACTION_KEY, {
        ...pendingAction,
        createdAt: new Date().toISOString(),
      })
    : Promise.resolve();

  try {
    if (PLATFORM.panel === 'sidePanel' && api?.sidePanel?.open) {
      const target = tab?.id != null ? { tabId: tab.id } : { windowId: tab?.windowId };
      if (target.tabId != null || target.windowId != null) {
        await api.sidePanel.open(target);
        await pending;
        return { ok: true, mode: 'sidePanel' };
      }
    }
    if (PLATFORM.panel === 'sidebar' && api?.sidebarAction?.open) {
      // Firefox opens the sidebar in the active window; it takes no target.
      await api.sidebarAction.open();
      await pending;
      return { ok: true, mode: 'sidebar' };
    }
  } catch (err) {
    console.warn(`[Holan] ${PLATFORM.panel === 'sidebar' ? 'sidebarAction' : 'sidePanel'}.open failed`, err);
  }

  try {
    if (api?.action?.openPopup) {
      const opened = maybePromiseAction(callback => api.action.openPopup(callback));
      await pending;
      await opened;
      return { ok: true, mode: 'popup' };
    }
  } catch (err) {
    console.warn('[Holan] action.openPopup failed', err);
  }

  await pending;
  return { ok: false, error: 'Unable to open Holan from this browser context.' };
}

/**
 * Firefox only: start `sidebarAction.open()` right away, while the handler is
 * still inside the user gesture that authorizes it. Returns that promise, or
 * null where the panel opens later through `openHolanInterface()`.
 */
function openSidebarNow() {
  if (PLATFORM.panel !== 'sidebar') return null;
  return api?.sidebarAction?.open?.() || null;
}

/** Queue `action` for the panel and reveal it. `opened` is openSidebarNow()'s result. */
async function deliverPendingAction(action, tab, opened) {
  if (PLATFORM.panel !== 'sidebar') {
    await openHolanInterface(action, tab);
    return;
  }
  try {
    if (!opened) throw new Error('sidebarAction unavailable');
    await opened;
    if (action?.type) {
      await localSet(LOCAL_PENDING_ACTION_KEY, { ...action, createdAt: new Date().toISOString() });
    }
  } catch (err) {
    console.warn('[Holan] sidebarAction.open failed', err);
    await openHolanInterface(action, tab);
  }
}

// ── Context menus ──────────────────────────────────────────
//  Right-click entries that feed the panel's pending-action pipeline:
//  built-in actions on the selection/page, plus the user's custom quick
//  actions (shared with the panel pills via storage.local).

const MENU_LABELS = {
  explainSelection: {
    en: 'Explain selection with Holan', fr: 'Expliquer la sélection avec Holan',
    es: 'Explicar la selección con Holan', de: 'Auswahl mit Holan erklären',
  },
  translateSelection: {
    en: 'Translate selection with Holan', fr: 'Traduire la sélection avec Holan',
    es: 'Traducir la selección con Holan', de: 'Auswahl mit Holan übersetzen',
  },
  summary: {
    en: 'Summarize page with Holan', fr: 'Résumer la page avec Holan',
    es: 'Resumir la página con Holan', de: 'Seite mit Holan zusammenfassen',
  },
  analyze: {
    en: 'Analyze page with Holan', fr: 'Analyser la page avec Holan',
    es: 'Analizar la página con Holan', de: 'Seite mit Holan analysieren',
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
    en: 'Improve writing with Holan', fr: 'Améliorer le texte avec Holan',
    es: 'Mejorar el texto con Holan', de: 'Text mit Holan verbessern',
  },
  fix: {
    en: 'Fix spelling & grammar with Holan', fr: "Corriger l'orthographe avec Holan",
    es: 'Corregir ortografía con Holan', de: 'Rechtschreibung mit Holan korrigieren',
  },
};

const REWRITE_SYSTEM = {
  improve: 'You are a writing assistant. Rewrite the text to be clearer, more natural, and well structured while preserving its meaning, tone, and language. Return ONLY the rewritten text — no quotes, no commentary, no Markdown fences.',
  fix: 'You are a proofreader. Fix spelling, grammar, and punctuation without changing the meaning, style, or language. Return ONLY the corrected text — no quotes, no commentary, no Markdown fences.',
};

async function menuLanguage() {
  // Safari: the host app's prefs win (sendNative is null elsewhere).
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
      if (err) console.warn('[Holan] contextMenus.create failed', props.id, err.message);
    });
  } catch (err) {
    console.warn('[Holan] contextMenus.create threw', props.id, err);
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

  try { await maybePromiseAction(callback => menus.removeAll(callback)); } catch (_) {}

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
      title: `${action.label} — Holan`,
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
    .catch(err => { console.warn('[Holan] rebuildContextMenus failed', err); });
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

  // Firefox reveals the sidebar synchronously: looking up a custom action's
  // prompt may await, and the gesture does not survive one.
  const opened = openSidebarNow();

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

  await deliverPendingAction(action, tab, opened);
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
  // Safari: the host app's prefs win (sendNative is null elsewhere).
  const native = await sendNative({ type: 'getPrefs' });
  const local = (await localGet(LOCAL_PREFS_KEY)) || {};
  const n = native?.prefs || {};
  return { language: n.language || local.language || 'en' };
}

/**
 * One-shot generation for rewrites, inline translation, titles and archive
 * summaries.
 *
 * Stdio host: `sendNativeMessage` rather than a port — the browser starts the
 * host, delivers one message, takes the first reply and tears the process
 * down, which is exactly this shape, and why the host must answer once only
 * (`stream: false`). Safari: the in-bundle handler, request/response.
 */
async function generateOnce(system, input, opts = {}) {
  const language = opts.language || (await backgroundPrefs()).language;

  if (HAS_SAFARI_BRIDGE) {
    const res = await sendNative({
      type: 'generate', system, language, prompt: input, history: [],
    });
    if (res?.ok === true && res.text?.trim()) return { ok: true, text: res.text.trim() };
    return { ok: false, error: res?.reason || res?.error || 'Generation unavailable' };
  }

  const message = {
    type: 'generate',
    requestId: 'once',
    stream: false,
    system,
    language,
    prompt: input,
    history: [],
    maxTokens: opts.maxTokens || 600,
  };

  try {
    const res = await maybePromiseAction(
      callback => api.runtime.sendNativeMessage(NATIVE_HOST, message, callback)
    );
    if (res?.type === 'done' && res.text?.trim()) return { ok: true, text: res.text.trim() };
    return { ok: false, error: res?.error || 'empty response' };
  } catch (err) {
    return { ok: false, error: nativeHostError(err) };
  }
}

/** Pings the stdio host: is the bridge registered, and is the model ready right now? */
async function nativeAvailability() {
  try {
    const res = await maybePromiseAction(
      callback => api.runtime.sendNativeMessage(NATIVE_HOST, { type: 'ping' }, callback)
    );
    return {
      ok: true,
      installed: true,
      available: !!res?.available,
      reason: res?.reason || '',
    };
  } catch (err) {
    return { ok: true, installed: false, available: false, reason: nativeHostError(err) };
  }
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
      const ctx = await maybePromiseAction(callback =>
        api.tabs.sendMessage(tabId, { type: 'getPageContext', light: true }, callback)
      );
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
  // Short one-shot generations the panel needs (conversation titles, archive
  // summaries). Routed through the background so the native host is reached
  // from a single place. (The Safari popup calls its bridge directly.)
  if (msg.type === 'generateOnce') {
    generateOnce(msg.system, msg.prompt, {
      language: msg.language,
      maxTokens: msg.maxTokens,
    }).then(sendResponse);
    return true;
  }
  // Lets the panel tell "bridge not installed" apart from "Apple Intelligence
  // is off", and surface the host's own explanation either way. Stdio host
  // only: Safari reads availability from the host app's prefs.
  if (msg.type === 'nativeAvailability' && NATIVE_HOST) {
    nativeAvailability().then(sendResponse);
    return true;
  }
  if (msg.type === 'getPreviousPage') {
    const entry = tabPageHistory.get(msg.tabId);
    sendResponse({ ok: true, previous: entry?.previous || null });
    return;
  }
});

// ── Keyboard commands ──────────────────────────────────────
//  "Open Holan" is `open-holan` on Chrome; Firefox (`_execute_sidebar_action`)
//  and Safari (`_execute_action`) handle it themselves and never route it
//  through onCommand. `summarize-page` queues a pending action and opens the
//  panel straight onto the running request.
//  Opening is gated on the shortcut's user gesture, which does not survive an
//  await — so the tab is taken from the listener argument when the browser
//  passes one, and only queried as a fallback.
api?.commands?.onCommand?.addListener(async (command, commandTab) => {
  if (command !== 'summarize-page' && command !== 'open-holan') return;

  const opened = openSidebarNow();

  let tab = commandTab || null;
  if (!tab) {
    try {
      const tabs = await maybePromiseAction(callback =>
        api.tabs.query({ active: true, currentWindow: true }, callback)
      );
      tab = tabs?.[0] || null;
    } catch (_) {}
  }

  const action = command === 'summarize-page'
    ? { type: 'summary', url: tab?.url || '', title: tab?.title || '', autoSend: true }
    : null;

  await deliverPendingAction(action, tab, opened);
});
