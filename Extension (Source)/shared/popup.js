// ══════════════════════════════════════════════════════════
//  Holan — popup chat (Dia-inspired)
//
//  One document for every browser: Chrome's side panel, Firefox's sidebar
//  and Safari's toolbar popup. Browser differences come from `PLATFORM`
//  (platforms/<browser>/platform.js), which build_extensions.py prepends.
// ══════════════════════════════════════════════════════════

window.addEventListener('error', (e) => {
    showFatal(e.message + '\n' + (e.error?.stack || ''));
});
window.addEventListener('unhandledrejection', (e) => {
    showFatal('Promise rejection: ' + (e.reason?.message || e.reason));
});

function showFatal(msg) {
    let el = document.getElementById('fatal-error');
    if (!el) {
        el = document.createElement('pre');
        el.id = 'fatal-error';
        el.style.cssText = 'position:fixed;inset:0;background:#050505;color:#fff;padding:14px;font:12px/1.4 ui-monospace,monospace;white-space:pre-wrap;overflow:auto;z-index:9999;margin:0;';
        document.body && document.body.appendChild(el);
    }
    el.textContent = msg;
}

const api = (typeof browser !== 'undefined') ? browser
          : (typeof chrome  !== 'undefined') ? chrome
          : null;

const UI_ASSISTANT_NAME = 'Holan';
const LOCAL_PREFS_KEY = 'holan.preferences';
const LOCAL_CONVERSATIONS_KEY = 'holan.conversations';
const LOCAL_TAB_CONVERSATIONS_KEY = 'holan.tabConversations';
const LOCAL_ARCHIVES_KEY = 'holan.archives';
const LOCAL_ONBOARDED_KEY = 'holan.onboarded';
const LOCAL_PENDING_ACTION_KEY = 'holan.pendingAction';
const LOCAL_CUSTOM_ACTIONS_KEY = 'holan.customQuickActions';
const LOCAL_PROOFREAD_KEY = 'holan.proofread';
const LOCAL_PROOFREAD_DISABLED_SITES_KEY = 'holan.proofreadDisabledSites';

// ── Quick actions ─────────────────────────────────────────
const QUICK_ACTIONS = {
    summary: {
        label:  { en: 'Summarize', fr: 'Résumer', es: 'Resumir', de: 'Zusammenfassen', it: 'Riassumi', pt: 'Resumir', nl: 'Samenvatten', ja: '要約', zh: '总结', ko: '요약', ar: 'تلخيص', ru: 'Резюме' },
        prompt: { en: 'Summarize this page clearly and concisely.', fr: 'Résume cette page clairement et brièvement.' },
    },
    explain: {
        label:  { en: 'Explain', fr: 'Expliquer', es: 'Explicar', de: 'Erklären', it: 'Spiega', pt: 'Explicar', nl: 'Uitleggen', ja: '説明', zh: '解释', ko: '설명', ar: 'اشرح', ru: 'Объяснить' },
        prompt: { en: 'Explain this page in simple terms.', fr: 'Explique cette page en termes simples.' },
    },
    analyze: {
        label:  { en: 'Analyze', fr: 'Analyser', es: 'Analizar', de: 'Analysieren', it: 'Analizza', pt: 'Analisar', nl: 'Analyseer', ja: '分析', zh: '分析', ko: '분석', ar: 'حلّل', ru: 'Анализ' },
        prompt: { en: 'Analyze the key points, structure, arguments, and implications of this page.', fr: 'Analyse les points clés, la structure, les arguments et les implications de cette page.' },
    },
};

// ── Constants ─────────────────────────────────────────────
const LANGUAGES = [
    ['en', 'English'], ['fr', 'Français'], ['es', 'Español'],
    ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'],
    ['nl', 'Nederlands'], ['ja', '日本語'], ['zh', '中文'],
    ['ko', '한국어'], ['ar', 'العربية'], ['ru', 'Русский'],
];

const I18N = {
    en: { placeholder: 'Ask Holan…', askPage: 'Ask about this page…',
          emptyTitle: 'Shortcuts for complex tasks', emptySub: 'Type / to use a skill',
          browseSkills: 'Browse Skills', skillsTagline: 'Make complex tasks simple and repeatable.',
          conversations: 'Conversations', archives: 'Archives', settings: 'Settings', back: 'Back', done: 'Done',
          tabs: 'Tabs', noTabs: 'No matching tabs', noConversations: 'No saved conversations', noConversationResults: 'No matching conversations',
          noArchives: 'No archived pages yet', noArchiveResults: 'No matching archives', searchConversations: 'Search conversations', searchArchives: 'Search archives', openArchive: 'Open',
          archivePage: 'Archive page', archivedPage: 'Page archived', alreadyArchived: 'Already archived', archiveFailed: 'Unable to archive this page',
          compactView: 'Compact view',
          favoriteConversation: 'Favorite', unfavoriteConversation: 'Remove favorite',
          archiveSaving: 'Saving', favoriteArchive: 'Favorite', unfavoriteArchive: 'Remove favorite', editArchiveTags: 'Edit tags', archiveTagsPrompt: 'Tags separated by commas', deleteArchive: 'Delete', deleteSelectedArchives: 'Delete selected',
          copyMessage: 'Copy message', copiedMessage: 'Copied', copyFailed: 'Unable to copy',
          language: 'Language', theme: 'Theme',
          themeSystem: 'System', themeDark: 'Dark', themeLight: 'Light',
          thinking: 'Thinking…', thoughtFor: 'Thought for {n} seconds', justThought: 'Thought for a moment',
          modelLabel: 'Model', apiKey: 'API key', apiKeyFor: '{provider} API key', getApiKey: 'Get a key', saveKey: 'Save', removeKey: 'Remove',
          showKey: 'Show key', hideKey: 'Hide key', checkingKey: 'Checking the key…', keyValid: 'Key works · {n} models available',
          keyAdded: 'Key added', noKey: 'Needs a key', keyRejected: 'Key not working', onDeviceProvider: 'On-device', addKeyFor: 'Add a {provider} key…',
          apiKeyNote: 'Stored in this browser only and sent only to {provider}. Usage is billed to your {provider} account.',
          keyMissingFor: '{provider} · API key missing', needApiKey: 'Add your {provider} API key to use this model.',
          chooseModel: 'Choose a model',
          replyReadyTitle: 'Holan — Response ready', replyReadyIn: 'Response ready: {title}', replyInterrupted: 'The response was interrupted. Send your message again.',
          screenshotTitle: 'Screenshot', screenshotDefaultPrompt: 'Analyze the attached screenshot.',
          fileDefaultPrompt: 'Analyze the attached file.',
          explainSelectionPrompt: 'Explain this selected text clearly and concisely.',
          summaryPagePrompt: 'Summarize this page clearly and concisely.',
          analyzePagePrompt: 'Analyze this page: key points, structure, arguments, and implications.',
          translateSelectionPrompt: 'Translate this selected text into my selected response language.',
          readableSnapshot: 'Readable snapshot',
          general: 'General', model: 'Model', data: 'Data',
          connected: 'On-device · Apple Intelligence', notConnected: 'On-device model unavailable',
          aiDeviceDetected: 'Replies are generated on this Mac by Apple Intelligence. Nothing is sent to a server.',
          assistant: 'Assistant',
          modelHint: 'Replies run on-device with Apple Intelligence. No API key needed; nothing leaves your device.',
          bridgeConnected: 'Connected', bridgeNotConnected: 'Apple Intelligence unavailable — replies are simulated',
          exportData: 'Export data', importData: 'Import data',
          importedData: 'Data imported', importFailed: 'Unable to import this file',
          clearConversations: 'Clear conversations',
          clearConversationsHint: 'Removes local conversations. Archives stay available unless deleted from Archives.',
          clearConfirm: 'Clear all conversations?',
          welcomeTitle: 'Welcome to Holan', welcomeSub: 'Pick your language and model to get started.',
          getStarted: 'Get started', needOnDevice: 'Holan needs Apple Intelligence to reply.',
          quickActionsSection: 'Quick actions',
          quickActionsHint: 'Your actions show up as pills above the composer and in the right-click menu on any page.',
          quickActionLabelPlaceholder: 'Name (e.g. Fix my English)',
          quickActionPromptPlaceholder: 'Prompt sent to the assistant',
          addQuickAction: 'Add action', deleteQuickAction: 'Delete',
          noCustomActions: 'No custom actions yet',
          inlineTranslate: 'Selection translation on pages',
          inlineTranslateOn: 'Enabled', inlineTranslateOff: 'Disabled',
          proofread: 'Spelling & grammar while typing',
          proofreadResetSites: 'Turn back on for {n} site(s)',
          comparePages: 'Compare pages',
          comparePagesPrompt: 'Compare the current page with the previous page: common points, differences, and which one is more relevant.' },
    fr: { placeholder: 'Demande à Holan…', askPage: 'Pose une question sur cette page…',
          emptyTitle: 'Raccourcis pour tâches complexes', emptySub: 'Tape / pour utiliser un skill',
          browseSkills: 'Browse Skills', skillsTagline: 'Rendez les tâches complexes simples et répétables.',
          conversations: 'Conversations', archives: 'Archives', settings: 'Réglages', back: 'Retour', done: 'OK',
          tabs: 'Onglets', noTabs: 'Aucun onglet trouvé', noConversations: 'Aucune conversation enregistrée', noConversationResults: 'Aucune conversation trouvée',
          noArchives: 'Aucune page archivée', noArchiveResults: 'Aucune archive trouvée', searchConversations: 'Rechercher dans les conversations', searchArchives: 'Rechercher dans les archives', openArchive: 'Ouvrir',
          archivePage: 'Archiver la page', archivedPage: 'Page archivée', alreadyArchived: 'Déjà archivée', archiveFailed: "Impossible d'archiver cette page",
          compactView: 'Vue compacte',
          favoriteConversation: 'Ajouter aux favoris', unfavoriteConversation: 'Retirer des favoris',
          archiveSaving: 'Archive', favoriteArchive: 'Ajouter aux favoris', unfavoriteArchive: 'Retirer des favoris', editArchiveTags: 'Modifier les tags', archiveTagsPrompt: 'Tags séparés par des virgules', deleteArchive: 'Supprimer', deleteSelectedArchives: 'Supprimer la sélection',
          copyMessage: 'Copier le message', copiedMessage: 'Copié', copyFailed: 'Impossible de copier',
          language: 'Langue', theme: 'Thème',
          themeSystem: 'Système', themeDark: 'Sombre', themeLight: 'Clair',
          modelLabel: 'Modèle', apiKey: 'Clé d\'API', apiKeyFor: 'Clé d\'API {provider}', getApiKey: 'Obtenir une clé', saveKey: 'Enregistrer', removeKey: 'Supprimer',
          showKey: 'Afficher la clé', hideKey: 'Masquer la clé', checkingKey: 'Vérification de la clé…', keyValid: 'Clé valide · {n} modèles disponibles',
          keyAdded: 'Clé ajoutée', noKey: 'Clé requise', keyRejected: 'Clé invalide', onDeviceProvider: 'Sur l\'appareil', addKeyFor: 'Ajouter une clé {provider}…',
          apiKeyNote: 'Enregistrée uniquement dans ce navigateur et envoyée uniquement à {provider}. L\'utilisation est facturée sur ton compte {provider}.',
          keyMissingFor: '{provider} · clé d\'API manquante', needApiKey: 'Ajoute ta clé d\'API {provider} pour utiliser ce modèle.',
          chooseModel: 'Choisir un modèle',
          replyReadyTitle: 'Holan — Réponse prête', replyReadyIn: 'Réponse prête : {title}', replyInterrupted: 'La réponse a été interrompue. Renvoie ton message.',
          thinking: 'Réflexion…', thoughtFor: 'A réfléchi pendant {n} secondes', justThought: 'A réfléchi un instant',
          screenshotTitle: "Capture d'écran", screenshotDefaultPrompt: "Analyse la capture d'écran jointe.",
          fileDefaultPrompt: 'Analyse le fichier joint.',
          explainSelectionPrompt: 'Explique clairement et brièvement ce texte sélectionné.',
          summaryPagePrompt: 'Résume cette page clairement et brièvement.',
          analyzePagePrompt: 'Analyse cette page : points clés, structure, arguments et implications.',
          translateSelectionPrompt: 'Traduis ce texte sélectionné dans ma langue de réponse.',
          readableSnapshot: 'Snapshot lisible',
          general: 'Général', model: 'Modèle', data: 'Données',
          connected: 'Sur l\'appareil · Apple Intelligence', notConnected: 'Modèle sur l\'appareil indisponible',
          aiDeviceDetected: "Les réponses sont générées sur ce Mac par Apple Intelligence. Rien n'est envoyé à un serveur.",
          assistant: 'Assistant',
          modelHint: 'Les réponses sont générées sur l\'appareil avec Apple Intelligence. Aucune clé API ; rien ne quitte votre appareil.',
          bridgeConnected: 'Connecté', bridgeNotConnected: 'Apple Intelligence indisponible — les réponses sont simulées',
          exportData: 'Exporter les données', importData: 'Importer les données',
          importedData: 'Données importées', importFailed: "Impossible d'importer ce fichier",
          clearConversations: 'Effacer les conversations',
          clearConversationsHint: "Supprime les conversations locales. Les archives restent disponibles sauf suppression depuis Archives.",
          clearConfirm: 'Effacer toutes les conversations ?',
          welcomeTitle: 'Bienvenue dans Holan', welcomeSub: 'Choisis ta langue et ton modèle pour commencer.',
          getStarted: 'Commencer', needOnDevice: "Holan a besoin d'Apple Intelligence pour répondre.",
          quickActionsSection: 'Actions rapides',
          quickActionsHint: 'Tes actions apparaissent en pastilles au-dessus du champ de saisie et dans le menu clic droit sur les pages.',
          quickActionLabelPlaceholder: 'Nom (ex. Corrige mon anglais)',
          quickActionPromptPlaceholder: "Prompt envoyé à l'assistant",
          addQuickAction: 'Ajouter', deleteQuickAction: 'Supprimer',
          noCustomActions: 'Aucune action personnalisée',
          inlineTranslate: 'Traduction à la sélection sur les pages',
          inlineTranslateOn: 'Activée', inlineTranslateOff: 'Désactivée',
          proofread: "Orthographe et grammaire pendant la saisie",
          proofreadResetSites: 'Réactiver sur {n} site(s)',
          comparePages: 'Comparer les pages',
          comparePagesPrompt: 'Compare la page actuelle avec la page précédente : points communs, différences, et laquelle est la plus pertinente.' },
};

const DEFAULT_PREFS = {
    language: detectLanguage(),
    theme: 'system',
    // The Safari host app keeps a provider in the shared prefs; Apple
    // Intelligence is the only one.
    ...(HAS_SAFARI_BRIDGE ? { provider: 'onDevice' } : {}),
};

// ── State ─────────────────────────────────────────────────
let archiveButtonDefaultHTML = '';

const state = {
    prefs: { ...DEFAULT_PREFS },
    // Filled by refreshOnDeviceStatus() (stdio host) or loadPrefs() (Safari,
    // from the host app's prefs): whether the native bridge is registered and
    // whether Apple's on-device model is ready right now. `installed: false`
    // means the host manifest is missing, which is a different fix for the
    // user than Apple Intelligence being switched off.
    onDevice: { checked: false, installed: false, available: false, reason: '' },
    conversations: [],
    customActions: [],
    previousPage: null,
    archives: [],
    selectedId: null,
    activeTaskId: null,
    activePort: null,
    recognition: null,
    listening: false,
    archiving: false,
    selectedArchiveIds: new Set(),
    archiveCompact: false,
    pageAttachments: [],
    currentPageUrl: null,
    currentTabKey: null,
    tabConversations: {},
    tabMention: {
        open: false,
        query: '',
        start: -1,
        selected: 0,
        tabs: [],
    },
    thinkStarts: new Map(),
    renderedConversationId: null,
    renderedMessageIds: new Set(),
    // Provider, model per provider and API keys (providers.js, storage.local).
    modelSettings: normalizeModelSettings(null),
    // provider id -> { kind: 'pending'|'ok'|'error', text } for the key check line
    keyStatus: {},
    // Filled by detectAppleIntelligenceDevice() (Chrome/Firefox): whether the
    // machine the browser runs on could run Apple Intelligence (Apple Silicon
    // Mac on macOS 26+).
    appleIntelligence: { checked: false, capable: false, os: '', arch: '', osMajor: 0 },
};

// ── Utilities ─────────────────────────────────────────────
function detectLanguage() {
    const code = (navigator.language || 'en').toLowerCase().split('-')[0];
    return LANGUAGES.find(([c]) => c === code) ? code : 'en';
}

function uuid() {
    if (crypto?.randomUUID) return crypto.randomUUID().toUpperCase();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    }).toUpperCase();
}

function nowISO() { return new Date().toISOString(); }

function i18n() { return I18N[state.prefs.language] || I18N.en; }

function localizedAction(key, field) {
    const item = QUICK_ACTIONS[key];
    if (!item) return '';
    return item[field][state.prefs.language] || item[field].en;
}

async function sendNative(message) {
    // The Safari extension syncs through the native Swift host. Chrome and
    // Firefox have no companion app here (their stdio host only generates), so
    // preferences, archives and conversations stay in storage.local.
    if (!HAS_SAFARI_BRIDGE || !api?.runtime?.sendNativeMessage) return null;
    try {
        return await api.runtime.sendNativeMessage(message);
    } catch (err) {
        console.warn('[Holan popup] native bridge failed', err);
        return null;
    }
}

async function sendToBackground(message) {
    if (!api?.runtime?.sendMessage) return null;
    try {
        if (USES_PROMISES) {
            return await api.runtime.sendMessage(message);
        }
        return await new Promise(resolve => {
            chrome.runtime.sendMessage(message, response => {
                const err = chrome.runtime.lastError;
                if (err) {
                    console.warn('[Holan popup] background message failed', err.message);
                    resolve(null);
                } else {
                    resolve(response);
                }
            });
        });
    } catch (err) {
        console.warn('[Holan popup] background message failed', err);
        return null;
    }
}

// ── Apple Intelligence device detection ───────────────────
// Chrome and Firefox cannot load Apple's Foundation Models themselves, but they
// can detect whether the machine could run them: runtime.getPlatformInfo
// exposes the OS and CPU architecture, and on Chrome the User-Agent Client
// Hints high-entropy values expose the real macOS version (the classic
// user-agent string is frozen at 10.15.7). Firefox ships no Client Hints, so
// the OS version is unreadable there — see detectAppleIntelligenceDevice().
// Safari needs none of this: the host app reports availability directly.
function getPlatformInfo() {
    if (!api?.runtime?.getPlatformInfo) return Promise.resolve(null);
    if (USES_PROMISES) return api.runtime.getPlatformInfo();
    return new Promise(resolve => {
        try {
            chrome.runtime.getPlatformInfo(info => {
                resolve(chrome.runtime.lastError ? null : info);
            });
        } catch (_) {
            resolve(null);
        }
    });
}

async function detectAppleIntelligenceDevice() {
    const result = { checked: true, capable: false, os: '', arch: '', osMajor: 0 };
    try {
        const info = await getPlatformInfo();
        result.os = info?.os || '';
        result.arch = info?.arch || '';

        if (navigator.userAgentData?.getHighEntropyValues) {
            const hints = await navigator.userAgentData
                .getHighEntropyValues(['platformVersion', 'architecture'])
                .catch(() => null);
            result.osMajor = parseInt(hints?.platformVersion, 10) || 0;
            if (!result.arch && hints?.architecture) result.arch = hints.architecture;
        }

        const isMac = result.os === 'mac' || navigator.userAgentData?.platform === 'macOS';
        // Firefox reports Apple Silicon as `aarch64`, Chromium as `arm64`.
        const isAppleSilicon = /^(arm|aarch)/i.test(result.arch);
        // Foundation Models (used by Holan for Safari and the Holan app)
        // requires Apple Silicon and macOS 26+. Where the browser exposes no
        // readable OS version, Apple Silicon stands in for it — every Apple
        // Silicon Mac (M1 onwards) can run macOS 26. This only gates an
        // informational hint, so the looser test is safe.
        const osOk = PLATFORM.exposesOsVersion
            ? result.osMajor >= 26
            : (result.osMajor === 0 || result.osMajor >= 26);
        result.capable = isMac && isAppleSilicon && osOk;
    } catch (err) {
        console.warn('[Holan popup] Apple Intelligence detection failed', err);
    }
    state.appleIntelligence = result;
    updateAppleIntelligenceHint();
    return result;
}

// Shows a hint in Settings and Onboarding when the device supports Apple
// Intelligence, pointing at the Safari extension / app for on-device replies.
function updateAppleIntelligenceHint() {
    const visible = !!state.appleIntelligence?.capable;
    for (const el of [els.appleIntelligenceHint, els.onboardingAppleIntelligenceHint]) {
        if (!el) continue;
        el.textContent = i18n().aiDeviceDetected || '';
        el.hidden = !visible;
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
        console.warn('[Holan popup] local storage read failed', err);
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
        console.warn('[Holan popup] local storage write failed', err);
    }
}

// ── DOM refs ──────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const els = {
    newChat:           $('new-chat'),
    archivePage:       $('archive-page'),
    archivesCount:     $('archives-count'),
    closePopup:        $('close-popup'),
    toggleList:        $('toggle-list'),
    toggleArchives:    $('toggle-archives'),
    toggleSettings:    $('toggle-settings'),
    list:              $('conversation-list'),
    listItems:         $('conversation-items'),
    conversationSearch: $('conversation-search'),
    listClose:         $('list-close'),
    archives:          $('archive-list'),
    archiveItems:      $('archive-items'),
    archiveSearch:     $('archive-search'),
    archivesDeleteSelected: $('archives-delete-selected'),
    archivesCompactToggle: $('archives-compact-toggle'),
    archivesClose:     $('archives-close'),
    emptyState:        $('empty-state'),
    messages:          $('messages'),
    quickActions:      document.querySelector('.quick-actions'),
    composer:          $('composer-input'),
    attach:            $('attach'),
    fileInput:         $('file-input'),
    screenshot:        $('screenshot'),
    pills:             Array.from(document.querySelectorAll('.pill')),
    tabChips:          $('tab-chips'),
    tabMentionMenu:    $('tab-mention-menu'),
    mic:               $('mic'),
    send:              $('send'),
    settings:          $('settings'),
    settingsStatus:    $('settings-status'),
    settingsStatusText: $('settings-status-text'),
    settingLanguage:   $('setting-language'),
    settingTheme:      $('setting-theme'),
    customActionsList: $('custom-actions-list'),
    customActionLabel: $('custom-action-label'),
    customActionPrompt: $('custom-action-prompt'),
    customActionAdd:   $('custom-action-add'),
    settingInlineTranslate: $('setting-inline-translate'),
    settingProofread: $('setting-proofread'),
    proofreadResetSites: $('proofread-reset-sites'),
    // Chrome/Firefox: shown only when the device could run Apple Intelligence.
    appleIntelligenceHint: $('apple-intelligence-hint'),
    onboardingAppleIntelligenceHint: $('onboarding-apple-intelligence-hint'),
    // Safari: the always-on "replies run on-device" note.
    onDeviceHint:      $('ondevice-hint'),
    onboardingOnDeviceHint: $('onboarding-ondevice-hint'),
    providerGrid:      $('provider-grid'),
    settingModel:      $('setting-model'),
    apiKeyField:       $('api-key-field'),
    apiKeyLabel:       $('api-key-label'),
    apiKeyInput:       $('setting-api-key'),
    apiKeyEye:         $('toggle-key-visibility'),
    apiKeyLink:        $('api-key-link'),
    apiKeySave:        $('save-api-key'),
    apiKeyRemove:      $('remove-api-key'),
    apiKeyStatus:      $('api-key-status'),
    apiKeyNote:        $('api-key-note'),
    onDeviceNotes:     $('on-device-notes'),
    modelChip:         $('model-chip'),
    modelChipLabel:    $('model-chip-label'),
    modelMenu:         $('model-menu'),
    exportData:        $('export-data'),
    importData:        $('import-data'),
    importDataInput:   $('import-data-input'),
    clearConversations: $('clear-conversations'),
    settingsClose:     $('settings-close'),
    onboarding:        $('onboarding'),
    onboardingLanguage: $('onboarding-language'),
    onboardingDone:    $('onboarding-done'),
    toast:             $('toast'),
};

// ── Boot ──────────────────────────────────────────────────
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}

async function boot() {
    try {
        archiveButtonDefaultHTML = els.archivePage?.innerHTML || '';
        populateSettings();
        wireEvents();
        await loadModelSettings();
        await loadPrefs();
        await loadCustomActions();
        if (!HAS_SAFARI_BRIDGE) {
            // Safari's loadPrefs() already read availability from the host app.
            detectAppleIntelligenceDevice(); // async, updates its hint when done
            refreshOnDeviceStatus();         // async, gates sending once it lands
        }
        await loadArchives();
        await loadConversations();
        await migrateLegacyArchivedConversations();
        await selectConversationForCurrentTab();
        await selectUnreadReplyConversation();
        applyTheme();
        await attachCurrentPage({ silent: true });
        await loadPreviousPage();
        await (PLATFORM.panel === 'sidebar' ? drainPendingAction() : consumePendingAction());
        render();
        await maybeResumeStream();
        watchPendingReplies().catch(err => console.warn('[Holan popup] pending replies', err));
        refreshMissingModelLists();
        await maybeShowOnboarding();
    } catch (err) {
        showFatal('Init failed: ' + (err?.message || err) + '\n' + (err?.stack || ''));
    }
}

async function loadPrefs() {
    const res = await sendNative({ type: 'getPrefs' });
    const localPrefs = await localGet(LOCAL_PREFS_KEY) || {};
    const nativePrefs = res?.prefs || {};
    if (HAS_SAFARI_BRIDGE) applyBridgeStatus(nativePrefs);
    const prefs = {
        language: nativePrefs.language || localPrefs.language,
        theme: nativePrefs.theme || localPrefs.theme,
    };
    state.prefs = {
        language: prefs.language || DEFAULT_PREFS.language,
        theme:    prefs.theme    || DEFAULT_PREFS.theme,
        ...(HAS_SAFARI_BRIDGE ? { provider: 'onDevice' } : {}),
    };
    els.settingTheme.value    = state.prefs.theme;
    syncModelControls();
    applyLocalizedTexts();
    updateSettingsStatus();
    await localSet(LOCAL_PREFS_KEY, state.prefs);
}

async function savePrefs() {
    await Promise.all([
        sendNative({ type: 'setPrefs', prefs: state.prefs }),
        localSet(LOCAL_PREFS_KEY, state.prefs),
    ]);
}

async function loadArchives() {
    const res = await sendNative({ type: 'getArchives' });
    const localArchives = await localGet(LOCAL_ARCHIVES_KEY);
    const nativeArchives = Array.isArray(res?.archives) ? res.archives : null;
    const list = nativeArchives?.length
        ? nativeArchives
        : (Array.isArray(localArchives) ? localArchives : []);
    state.archives = dedupeArchives(list).sort((a, b) =>
        new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
    );
    await localSet(LOCAL_ARCHIVES_KEY, state.archives);
    updateArchiveNavBadge();
}

async function persistArchives() {
    await Promise.all([
        sendNative({ type: 'setArchives', archives: state.archives }),
        localSet(LOCAL_ARCHIVES_KEY, state.archives),
    ]);
    updateArchiveNavBadge();
}

function dedupeArchives(archives) {
    const byUrl = new Map();
    for (const archive of archives || []) {
        if (!archive?.url) continue;
        const existing = byUrl.get(archive.url);
        if (!existing || new Date(archive.updatedAt || archive.createdAt || 0) > new Date(existing.updatedAt || existing.createdAt || 0)) {
            byUrl.set(archive.url, archive);
        }
    }
    return Array.from(byUrl.values());
}

async function loadConversations() {
    const res = await sendNative({ type: 'getConversations' });
    const localConversations = await localGet(LOCAL_CONVERSATIONS_KEY);
    const nativeConversations = Array.isArray(res?.conversations) ? res.conversations : null;
    const list = nativeConversations !== null
        ? nativeConversations
        : (Array.isArray(localConversations) ? localConversations : []);
    state.conversations = list
        .filter(convo => convo.folder !== 'archived')
        .filter(hasMeaningfulConversation)
        .sort((a, b) =>
            new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
        );
    if (state.conversations.length === 0) {
        state.conversations = [makeNewConversation()];
    }
    state.selectedId = state.conversations[0].id;
    await persistConversations();
}

async function selectConversationForCurrentTab() {
    const tab = await activeBrowserTab();
    const key = tabConversationKey(tab);
    if (!key) return;

    state.currentTabKey = key;
    state.tabConversations = await loadTabConversationMap();

    const mappedId = state.tabConversations[key];
    if (mappedId && state.conversations.some(c => c.id === mappedId)) {
        state.selectedId = mappedId;
        return;
    }

    const convo = shouldReuseInitialConversation()
        ? state.conversations[0]
        : makeNewConversation();

    if (!state.conversations.some(c => c.id === convo.id)) {
        state.conversations.unshift(convo);
    }
    state.selectedId = convo.id;
    state.tabConversations[key] = convo.id;
    await saveTabConversationMap();
    await persistConversations();
}

function shouldReuseInitialConversation() {
    if (state.conversations.length !== 1) return false;
    const convo = state.conversations[0];
    const mappedIds = Object.values(state.tabConversations || {});
    return !mappedIds.includes(convo.id)
        && (convo.messages || []).length === 0
        && (!convo.title || convo.title === 'New conversation');
}

async function loadTabConversationMap() {
    const stored = await localGet(LOCAL_TAB_CONVERSATIONS_KEY);
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
}

async function saveTabConversationMap() {
    await localSet(LOCAL_TAB_CONVERSATIONS_KEY, state.tabConversations || {});
}

async function bindSelectedConversationToCurrentTab() {
    if (!state.currentTabKey || !state.selectedId) return;
    state.tabConversations[state.currentTabKey] = state.selectedId;
    await saveTabConversationMap();
}

function tabConversationKey(tab) {
    if (!tab || tab.id == null) return '';
    return `${tab.windowId || 0}:${tab.id}`;
}

function makeNewConversation() {
    return {
        id: uuid(),
        title: 'New conversation',
        folder: 'workspace',
        updatedAt: nowISO(),
        messages: [],
        tags: [],
        favorite: false,
    };
}

function hasMeaningfulConversation(convo) {
    return (convo?.messages || []).some(message => {
        const hasText = typeof message?.text === 'string' && message.text.trim().length > 0;
        const hasAttachments = Array.isArray(message?.attachments) && message.attachments.length > 0;
        return message?.role === 'user' && (hasText || hasAttachments);
    });
}

function persistableConversations() {
    return state.conversations.filter(hasMeaningfulConversation);
}

async function persistConversations() {
    const conversations = persistableConversations();
    await Promise.all([
        sendNative({ type: 'setConversations', conversations }),
        localSet(LOCAL_CONVERSATIONS_KEY, conversations),
    ]);
}

function exportData() {
    const payload = {
        version: 1,
        exportedAt: nowISO(),
        conversations: state.conversations,
        archives: state.archives,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `holan-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importDataFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
        const payload = JSON.parse(await file.text());
        const conversations = Array.isArray(payload?.conversations) ? payload.conversations : [];
        const archives = Array.isArray(payload?.archives) ? payload.archives : [];
        state.conversations = mergeRecordsByKey(state.conversations, conversations, item => item?.id)
            .filter(convo => convo.folder !== 'archived')
            .filter(hasMeaningfulConversation);
        state.archives = dedupeArchives(mergeRecordsByKey(state.archives, archives, item => item?.url || item?.id))
            .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

        if (!state.conversations.length) {
            state.conversations = [makeNewConversation()];
        }
        if (!state.conversations.some(convo => convo.id === state.selectedId)) {
            state.selectedId = state.conversations[0].id;
        }

        await persistConversations();
        await persistArchives();
        render();
        renderArchives();
        updateArchivePageButtonState();
        showToast(i18n().importedData || 'Data imported');
    } catch (err) {
        console.warn('[Holan popup] import failed', err);
        showToast(i18n().importFailed || 'Unable to import this file');
    }
}

function mergeRecordsByKey(current, incoming, keyFor) {
    const byKey = new Map();
    for (const item of [...(current || []), ...(incoming || [])]) {
        const key = keyFor(item);
        if (!key) continue;
        const existing = byKey.get(key);
        if (!existing || new Date(item.updatedAt || item.createdAt || 0) > new Date(existing.updatedAt || existing.createdAt || 0)) {
            byKey.set(key, item);
        }
    }
    return Array.from(byKey.values());
}

async function migrateLegacyArchivedConversations() {
    const res = await sendNative({ type: 'getConversations' });
    const localConversations = await localGet(LOCAL_CONVERSATIONS_KEY);
    const nativeConversations = Array.isArray(res?.conversations) ? res.conversations : null;
    const stored = nativeConversations !== null
        ? nativeConversations
        : (Array.isArray(localConversations) ? localConversations : []);
    const legacy = stored.filter(convo => convo.folder === 'archived');
    if (!legacy.length) return;

    let changed = false;
    for (const convo of legacy) {
        const archive = await archiveFromLegacyConversation(convo);
        if (archive && !archiveForUrl(archive.url)) {
            state.archives.unshift(archive);
            changed = true;
        }
    }

    state.conversations = stored.filter(convo => convo.folder !== 'archived');
    await persistConversations();
    if (changed) {
        state.archives = dedupeArchives(state.archives).sort((a, b) =>
            new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
        );
        await persistArchives();
    }
}

async function archiveFromLegacyConversation(convo) {
    const message = (convo.messages || []).find(msg =>
        (msg.attachments || []).some(att => att.kind === 'page' && att.url)
    );
    const page = (message?.attachments || []).find(att => att.kind === 'page' && att.url);
    if (!page?.url) return null;
    return await makeArchiveItem(page, convo.updatedAt || message.createdAt || nowISO(), { generateSummary: false });
}

// ── Models & API keys ─────────────────────────────────────
//  The provider grid, model select and key field in the settings, plus the
//  model chip and its menu in the composer. The catalog, the stored shape and
//  the API clients live in providers.js.

function fillTemplate(template, values) {
    return String(template || '').replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}

function usesCloudModel() {
    return activeModel(state.modelSettings).provider.cloud;
}

async function loadModelSettings() {
    state.modelSettings = normalizeModelSettings(await localGet(LOCAL_MODEL_SETTINGS_KEY));
}

async function saveModelSettings() {
    await localSet(LOCAL_MODEL_SETTINGS_KEY, state.modelSettings);
}

// Provider logos (Simple Icons, CC0; Anthropic is shown with the Claude mark).
const PROVIDER_LOGO_PATHS = {
    apple: 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701',
    google: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
    mistral: 'M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z',
    anthropic: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
};

// Brand fills: a flat colour, or gradient stops (top-left to bottom-right).
const PROVIDER_LOGO_FILLS = {
    apple: 'currentColor',
    google: ['#4796e3', '#9168c0', '#d96570'],
    mistral: ['#ffd800', '#ff8205', '#e10500'],
    anthropic: '#d97757',
};

let logoGradientCount = 0;

/** Inline SVG for a provider's logo. Gradient ids are unique per copy: a
 *  shared id breaks every copy once the first one sits in a hidden menu. */
function providerLogoSvg(providerId) {
    const d = PROVIDER_LOGO_PATHS[providerId] || PROVIDER_LOGO_PATHS.apple;
    const fill = PROVIDER_LOGO_FILLS[providerId] || 'currentColor';
    if (!Array.isArray(fill)) {
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${fill}" d="${d}"/></svg>`;
    }
    const id = `holan-logo-${providerId}-${++logoGradientCount}`;
    const stops = fill.map((color, i) =>
        `<stop offset="${(i / (fill.length - 1)) * 100}%" stop-color="${color}"/>`).join('');
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs><path fill="url(#${id})" d="${d}"/></svg>`;
}

function providerMark(provider, extraClass = '') {
    const mark = document.createElement('span');
    mark.className = `provider-mark ${extraClass}`.trim();
    mark.dataset.provider = provider.id;
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = providerLogoSvg(provider.id);
    return mark;
}

function renderModelControls() {
    renderProviderGrid();
    renderModelSelect();
    renderApiKeyField();
    renderModelChip();
    if (els.onDeviceNotes) els.onDeviceNotes.hidden = usesCloudModel();
}

function renderProviderGrid() {
    const grid = els.providerGrid;
    if (!grid) return;
    const current = state.modelSettings.provider;
    const s = i18n();
    grid.innerHTML = '';
    for (const provider of PROVIDER_CATALOG) {
        const hasKey = !!state.modelSettings.keys[provider.id];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'provider-card'
            + (provider.id === current ? ' active' : '')
            + (provider.cloud && !hasKey ? ' locked' : '');
        card.setAttribute('role', 'radio');
        card.setAttribute('aria-checked', String(provider.id === current));
        card.dataset.provider = provider.id;
        card.appendChild(providerMark(provider, 'large'));

        const text = document.createElement('span');
        text.className = 'provider-text';
        const name = document.createElement('span');
        name.className = 'provider-name';
        name.textContent = provider.label;
        const failed = hasKey && state.keyStatus[provider.id]?.kind === 'error';
        const status = document.createElement('span');
        status.className = 'provider-status' + (failed ? ' error' : provider.cloud && hasKey ? ' ok' : '');
        status.textContent = !provider.cloud
            ? (s.onDeviceProvider || 'On-device')
            : failed ? (s.keyRejected || 'Key not working')
            : (hasKey ? (s.keyAdded || 'Key added') : (s.noKey || 'Needs a key'));
        text.append(name, status);
        card.appendChild(text);
        card.addEventListener('click', () => selectProvider(provider.id));
        grid.appendChild(card);
    }
}

function renderModelSelect() {
    const select = els.settingModel;
    if (!select) return;
    const { provider, model } = activeModel(state.modelSettings);
    select.innerHTML = '';
    for (const option of providerModels(state.modelSettings, provider.id)) {
        const el = document.createElement('option');
        el.value = option.id;
        el.textContent = option.label;
        select.appendChild(el);
    }
    select.value = model.id;
    select.disabled = !provider.cloud;
}

function renderApiKeyField() {
    if (!els.apiKeyField) return;
    const { provider } = activeModel(state.modelSettings);
    els.apiKeyField.hidden = !provider.cloud;
    if (!provider.cloud) return;
    const s = i18n();
    const key = state.modelSettings.keys[provider.id] || '';
    const values = { provider: provider.label };

    if (els.apiKeyLabel) els.apiKeyLabel.textContent = fillTemplate(s.apiKeyFor || '{provider} API key', values);
    // Leave what the user is typing alone; refill only when the provider changes.
    if (els.apiKeyInput.dataset.provider !== provider.id) {
        els.apiKeyInput.value = key;
        els.apiKeyInput.type = 'password';
        els.apiKeyInput.dataset.provider = provider.id;
    }
    els.apiKeyInput.placeholder = provider.keyPlaceholder || '';
    els.apiKeyLink.href = provider.keyUrl;
    els.apiKeyRemove.hidden = !key;
    els.apiKeyNote.textContent = fillTemplate(s.apiKeyNote || '', values);
    updateKeyEye();

    const status = state.keyStatus[provider.id];
    els.apiKeyStatus.textContent = status?.text || '';
    els.apiKeyStatus.className = `key-status${status ? ` ${status.kind}` : ''}`;
}

function updateKeyEye() {
    if (!els.apiKeyEye) return;
    const shown = els.apiKeyInput.type === 'text';
    const label = shown ? (i18n().hideKey || 'Hide key') : (i18n().showKey || 'Show key');
    els.apiKeyEye.setAttribute('aria-label', label);
    els.apiKeyEye.title = label;
    els.apiKeyEye.classList.toggle('active', shown);
}

function renderModelChip() {
    if (!els.modelChip) return;
    const { provider, model, key } = activeModel(state.modelSettings);
    els.modelChip.querySelector('.provider-mark').replaceWith(providerMark(provider));
    els.modelChipLabel.textContent = provider.cloud ? model.label : provider.label;
    els.modelChip.classList.toggle('missing-key', provider.cloud && !key);
    els.modelChip.title = i18n().chooseModel || 'Choose a model';
}

async function selectProvider(providerId, modelId) {
    const settings = state.modelSettings;
    const changed = settings.provider !== providerId;
    settings.provider = providerId;
    if (modelId) settings.models[providerId] = modelId;
    await saveModelSettings();
    renderModelControls();
    updateSettingsStatus();

    const provider = providerById(providerId);
    const key = settings.keys[providerId];
    if (provider.cloud && key && !settings.fetched[providerId]) refreshProviderModels(providerId);
    if (changed && provider.cloud && !key && !els.settings?.hidden) els.apiKeyInput?.focus();
}

function setKeyStatus(providerId, kind, text) {
    if (kind) state.keyStatus[providerId] = { kind, text };
    else delete state.keyStatus[providerId];
    if (state.modelSettings.provider === providerId) renderApiKeyField();
    renderProviderGrid();
}

/** Loads the provider's own model list; doubles as the API key check. */
async function refreshProviderModels(providerId) {
    const key = state.modelSettings.keys[providerId];
    if (!key) return;
    setKeyStatus(providerId, 'pending', i18n().checkingKey || 'Checking the key…');
    const res = await sendToBackground({ type: 'listProviderModels', provider: providerId, key });
    // The key may have changed or been removed while the request was out.
    if (state.modelSettings.keys[providerId] !== key) return;
    if (res?.ok && Array.isArray(res.models) && res.models.length) {
        state.modelSettings.fetched[providerId] = res.models;
        await saveModelSettings();
        setKeyStatus(providerId, 'ok', fillTemplate(i18n().keyValid || 'Key works · {n} models available', { n: res.models.length }));
    } else {
        setKeyStatus(providerId, 'error', res?.error || 'Unable to check this key.');
    }
    renderModelControls();
    updateSettingsStatus();
}

/** Fetches the ranked model list of every provider that has a key but no
 *  list yet (first run, or a list saved before the newest-three cap). */
function refreshMissingModelLists() {
    for (const provider of PROVIDER_CATALOG) {
        if (provider.cloud && state.modelSettings.keys[provider.id] && !state.modelSettings.fetched[provider.id]) {
            refreshProviderModels(provider.id);
        }
    }
}

async function saveApiKey() {
    const { provider } = activeModel(state.modelSettings);
    const key = els.apiKeyInput.value.trim();
    if (!provider.cloud || !key) return;
    state.modelSettings.keys[provider.id] = key;
    delete state.modelSettings.fetched[provider.id];
    await saveModelSettings();
    els.apiKeySave.classList.add('saved');
    setTimeout(() => els.apiKeySave.classList.remove('saved'), 700);
    renderModelControls();
    updateSettingsStatus();
    refreshProviderModels(provider.id);
}

async function removeApiKey() {
    const { provider } = activeModel(state.modelSettings);
    delete state.modelSettings.keys[provider.id];
    delete state.modelSettings.fetched[provider.id];
    els.apiKeyInput.value = '';
    setKeyStatus(provider.id, null);
    await saveModelSettings();
    renderModelControls();
    updateSettingsStatus();
}

function closeModelMenu() {
    if (!els.modelMenu || els.modelMenu.hidden) return;
    els.modelMenu.hidden = true;
    els.modelChip?.setAttribute('aria-expanded', 'false');
}

function openModelMenu() {
    const menu = els.modelMenu;
    if (!menu) return;
    const s = i18n();
    const active = activeModel(state.modelSettings);
    menu.innerHTML = '';
    for (const provider of PROVIDER_CATALOG) {
        const group = document.createElement('div');
        group.className = 'model-menu-group';
        const header = document.createElement('div');
        header.className = 'model-menu-header';
        header.appendChild(providerMark(provider));
        header.append(provider.label);
        group.appendChild(header);

        const hasKey = !provider.cloud || !!state.modelSettings.keys[provider.id];
        const items = hasKey ? providerModels(state.modelSettings, provider.id) : [null];
        for (const model of items) {
            const item = document.createElement('button');
            item.type = 'button';
            item.setAttribute('role', 'menuitemradio');
            if (!model) {
                item.className = 'model-menu-item add-key';
                item.textContent = fillTemplate(s.addKeyFor || 'Add a {provider} key…', { provider: provider.short });
                item.addEventListener('click', async () => {
                    closeModelMenu();
                    await selectProvider(provider.id);
                    openOverlay('settings');
                    setTimeout(() => {
                        els.apiKeyInput?.focus();
                        $('model-section')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                    }, 320);
                });
            } else {
                const selected = provider.id === active.provider.id && model.id === active.model.id;
                item.className = 'model-menu-item' + (selected ? ' active' : '');
                item.setAttribute('aria-checked', String(selected));
                item.textContent = provider.cloud ? model.label : provider.label;
                item.addEventListener('click', async () => {
                    closeModelMenu();
                    await selectProvider(provider.id, model.id);
                    els.composer.focus();
                });
            }
            group.appendChild(item);
        }
        menu.appendChild(group);
    }
    menu.hidden = false;
    els.modelChip?.setAttribute('aria-expanded', 'true');
    menu.querySelector('.model-menu-item.active')?.scrollIntoView({ block: 'nearest' });
}

function wireModelControls() {
    els.settingModel?.addEventListener('change', async () => {
        const { provider } = activeModel(state.modelSettings);
        state.modelSettings.models[provider.id] = els.settingModel.value;
        await saveModelSettings();
        renderModelChip();
        updateSettingsStatus();
    });
    els.apiKeySave?.addEventListener('click', saveApiKey);
    els.apiKeyRemove?.addEventListener('click', removeApiKey);
    els.apiKeyInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); saveApiKey(); }
    });
    els.apiKeyEye?.addEventListener('click', () => {
        els.apiKeyInput.type = els.apiKeyInput.type === 'password' ? 'text' : 'password';
        updateKeyEye();
    });
    els.modelChip?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (els.modelMenu.hidden) openModelMenu(); else closeModelMenu();
    });
    document.addEventListener('click', (e) => {
        if (!els.modelMenu?.hidden && !els.modelMenu.contains(e.target)) closeModelMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModelMenu();
    });
}

// ── Wiring ────────────────────────────────────────────────
function populateSettings() {
    const langOptions = LANGUAGES
        .map(([code, label]) => `<option value="${code}">${label}</option>`).join('');
    els.settingLanguage.innerHTML = langOptions;
    if (els.onboardingLanguage) els.onboardingLanguage.innerHTML = langOptions;
}

// Reflect the current language across settings and onboarding. Apple
// Intelligence is the only provider, so there is nothing to pick — Safari's
// on-device hint is always the one shown.
function syncModelControls() {
    if (els.onDeviceHint) els.onDeviceHint.hidden = false;
    if (els.onboardingOnDeviceHint) els.onboardingOnDeviceHint.hidden = false;
    if (els.settingLanguage) els.settingLanguage.value = state.prefs.language;
    if (els.onboardingLanguage) els.onboardingLanguage.value = state.prefs.language;
}

function wireEvents() {
    wireModelControls();
    els.newChat.addEventListener('click', onNewChat);
    els.archivePage?.addEventListener('click', archiveCurrentPage);
    // `window.close()` is a no-op for a Firefox sidebar document — collapse
    // the sidebar itself instead, keeping the popup fallback elsewhere.
    els.closePopup?.addEventListener('click', () => {
        try {
            if (PLATFORM.panel === 'sidebar' && api?.sidebarAction?.close) { api.sidebarAction.close(); return; }
        } catch (_) {}
        window.close();
    });

    els.toggleList.addEventListener('click', () => {
        const willOpen = els.list.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('list');
    });
    els.listClose.addEventListener('click', closeAllOverlays);
    els.conversationSearch?.addEventListener('input', renderConversationList);

    els.toggleArchives?.addEventListener('click', () => {
        const willOpen = els.archives.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('archives');
    });
    els.archivesClose?.addEventListener('click', closeAllOverlays);
    els.archivesDeleteSelected?.addEventListener('click', deleteSelectedArchives);
    els.archivesCompactToggle?.addEventListener('click', toggleArchiveCompactView);
    els.archiveSearch?.addEventListener('input', renderArchives);

    els.toggleSettings.addEventListener('click', () => {
        const willOpen = els.settings.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('settings');
    });
    els.settingsClose.addEventListener('click', closeAllOverlays);

    for (const pill of els.pills) {
        pill.addEventListener('click', () => applyQuickAction(pill.dataset.prompt));
    }

    els.customActionAdd?.addEventListener('click', addCustomActionFromForm);
    els.customActionPrompt?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            addCustomActionFromForm();
        }
    });

    els.settingInlineTranslate?.addEventListener('change', async () => {
        await localSet('holan.inlineTranslate', els.settingInlineTranslate.value);
    });

    els.settingProofread?.addEventListener('change', async () => {
        await localSet(LOCAL_PROOFREAD_KEY, els.settingProofread.value);
    });

    els.proofreadResetSites?.addEventListener('click', async () => {
        await localSet(LOCAL_PROOFREAD_DISABLED_SITES_KEY, []);
        await syncProofreadSettings();
    });

    els.send.addEventListener('click', onSend);
    els.messages.addEventListener('click', async (event) => {
        const copyBtn = event.target.closest('.code-copy');
        if (!copyBtn) return;
        event.stopPropagation();
        const block = copyBtn.closest('.code-block');
        const code = decodeURIComponent(block?.dataset.code || '');
        const ok = await copyText(code);
        const label = copyBtn.querySelector('.code-copy-label');
        copyBtn.classList.toggle('copied', ok);
        if (label) {
            const previous = label.dataset.idle || label.textContent;
            label.dataset.idle = previous;
            label.textContent = ok ? (i18n().copiedMessage || 'Copied') : (i18n().copyFailed || 'Failed');
            setTimeout(() => {
                label.textContent = label.dataset.idle || previous;
                copyBtn.classList.remove('copied');
            }, 1400);
        }
    });
    els.composer.addEventListener('keydown', (e) => {
        if (handleTabMentionKeydown(e)) return;
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            onSend();
        }
    });
    els.composer.addEventListener('input', () => {
        autosizeComposer();
        updateSendIcon();
        updateTabMention();
    });
    els.composer.addEventListener('click', updateTabMention);
    els.composer.addEventListener('focus', updateQuickActionsVisibility);
    els.composer.addEventListener('blur', () => setTimeout(updateQuickActionsVisibility, 120));
    document.addEventListener('mousedown', (e) => {
        if (!els.tabMentionMenu?.contains(e.target) && e.target !== els.composer) {
            closeTabMention();
        }
    });

    els.mic.addEventListener('click', toggleVoiceInput);
    els.attach.addEventListener('click', () => els.fileInput?.click());
    els.fileInput?.addEventListener('change', attachSelectedFiles);
    els.screenshot?.addEventListener('click', attachScreenshot);
    
    els.settingLanguage.addEventListener('change', async (e) => {
        state.prefs.language = e.target.value;
        applyLocalizedTexts();
        updateSettingsStatus();
        await savePrefs();
    });
    els.settingTheme.addEventListener('change', async (e) => {
        state.prefs.theme = e.target.value;
        applyTheme();
        await savePrefs();
    });

    // ── Onboarding controls ──
    els.onboardingLanguage?.addEventListener('change', async (e) => {
        state.prefs.language = e.target.value;
        applyLocalizedTexts();
        syncModelControls();
        await savePrefs();
    });
    els.onboardingDone?.addEventListener('click', finishOnboarding);
    els.exportData?.addEventListener('click', exportData);
    els.importData?.addEventListener('click', () => els.importDataInput?.click());
    els.importDataInput?.addEventListener('change', importDataFile);
    els.clearConversations?.addEventListener('click', clearConversationHistory);
}

function openOverlay(which) {
    if (which === 'list') {
        els.list.hidden = false;
        showOverlayElement(els.list, 'list');
        els.toggleList.classList.add('active');
    } else if (which === 'archives') {
        els.archives.hidden = false;
        showOverlayElement(els.archives, 'archives');
        els.toggleArchives?.classList.add('active');
        renderArchives();
    } else if (which === 'settings') {
        els.settings.hidden = false;
        showOverlayElement(els.settings, 'settings');
        els.toggleSettings.classList.add('active');
    }
}

function showOverlayElement(overlay, name) {
    if (!overlay) return;
    if (overlay._closeTimer) {
        clearTimeout(overlay._closeTimer);
        overlay._closeTimer = null;
    }
    overlay.classList.remove('closing');
    overlay.classList.add('opening');
    overlay.dataset.overlay = name;
    requestAnimationFrame(() => overlay.classList.remove('opening'));
}

function closeAllOverlays(options = {}) {
    const overlays = [els.list, els.archives, els.settings, els.onboarding].filter(Boolean);
    for (const overlay of overlays) {
        if (overlay.hidden) continue;
        if (options.immediate) {
            overlay.hidden = true;
            overlay.classList.remove('opening', 'closing');
        } else {
            overlay.classList.add('closing');
            if (overlay._closeTimer) clearTimeout(overlay._closeTimer);
            overlay._closeTimer = setTimeout(() => {
                overlay.hidden = true;
                overlay.classList.remove('opening', 'closing');
                overlay._closeTimer = null;
            }, 180);
        }
    }
    clearArchiveSelection();
    els.toggleList.classList.remove('active');
    els.toggleArchives?.classList.remove('active');
    els.toggleSettings.classList.remove('active');
}

// ── Onboarding / first-run configuration ──────────────────
function openOnboarding() {
    if (!els.onboarding) return;
    closeAllOverlays({ immediate: true });
    syncModelControls();
    els.onboarding.hidden = false;
    showOverlayElement(els.onboarding, 'onboarding');
}

/**
 * Asks the background to ping the native host, so the panel knows whether the
 * bridge is registered and whether Apple Intelligence is switched on. Both
 * failures look the same to the user otherwise, and they need different fixes.
 */
async function refreshOnDeviceStatus() {
    if (HAS_SAFARI_BRIDGE) {
        // Safari: the host app reports availability alongside its prefs.
        const res = await sendNative({ type: 'getPrefs' });
        applyBridgeStatus(res?.prefs || {});
        updateSettingsStatus();
        return state.onDevice;
    }
    const res = await sendToBackground({ type: 'nativeAvailability' });
    state.onDevice = {
        checked: true,
        installed: !!res?.installed,
        available: !!res?.available,
        reason: res?.reason || '',
    };
    updateSettingsStatus();
    updateAppleIntelligenceHint();
    return state.onDevice;
}

// Safari: the in-bundle handler answers for the host app, so reaching it at all
// means the bridge is installed; whether the model can run comes with the prefs.
function applyBridgeStatus(nativePrefs) {
    state.onDevice = {
        checked: true,
        installed: true,
        available: nativePrefs.onDeviceAvailable === true,
        reason: nativePrefs.onDeviceReason || '',
    };
}

// Surfaced instead of sending when the on-device model can't answer. The
// host's own reason is more specific than anything we could guess here.
function promptForOnDeviceModel() {
    const { provider } = activeModel(state.modelSettings);
    if (provider.cloud) {
        showToast(fillTemplate(i18n().needApiKey || 'Add your {provider} API key to use this model.', { provider: provider.label }), { duration: 3000 });
        closeAllOverlays({ immediate: true });
        openOverlay('settings');
        setTimeout(() => els.apiKeyInput?.focus(), 320);
        return;
    }
    showToast(state.onDevice.reason || i18n().needOnDevice || 'The on-device model is unavailable.');
    closeAllOverlays({ immediate: true });
    openOverlay('settings');
}

async function finishOnboarding() {
    await localSet(LOCAL_ONBOARDED_KEY, true);
    closeAllOverlays();
}

async function maybeShowOnboarding() {
    const done = await localGet(LOCAL_ONBOARDED_KEY);
    if (!done) openOnboarding();
}

function applyTheme() {
    const t = state.prefs.theme;
    if (t === 'system') document.body.removeAttribute('data-theme');
    else document.body.setAttribute('data-theme', t);
}

function applyLocalizedTexts() {
    const s = i18n();
    els.composer.placeholder = state.pageAttachments.length ? s.askPage : s.placeholder;
    if (els.archivePage) {
        updateArchivePageButtonState();
    }
    updateArchiveNavBadge();
    if (els.archivesDeleteSelected) {
        els.archivesDeleteSelected.textContent = selectedArchiveDeleteLabel();
    }
    if (els.archivesCompactToggle) {
        const label = s.compactView || 'Compact view';
        els.archivesCompactToggle.title = label;
        els.archivesCompactToggle.setAttribute('aria-label', label);
    }
    if (els.toggleArchives) {
        els.toggleArchives.title = s.archives || 'Archives';
        els.toggleArchives.setAttribute('aria-label', s.archives || 'Archives');
    }
    for (const pill of els.pills) {
        const key = pill.dataset.prompt;
        const label = pill.querySelector('[data-label]');
        if (label && QUICK_ACTIONS[key]) label.textContent = localizedAction(key, 'label');
    }
    for (const el of document.querySelectorAll('[data-i18n]')) {
        const key = el.dataset.i18n;
        if (s[key]) el.textContent = s[key];
    }
    for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
        const key = el.dataset.i18nPlaceholder;
        if (s[key]) el.placeholder = s[key];
    }
    document.documentElement.lang = state.prefs.language;
    document.documentElement.dir = state.prefs.language === 'ar' ? 'rtl' : 'ltr';
    updateSettingsStatus();
    updateAppleIntelligenceHint();
    renderCustomActionsSettings();
    renderComparePill();
    syncProofreadSettings();
    renderModelControls();
}

function updateSettingsStatus() {
    if (!els.settingsStatus || !els.settingsStatusText) return;
    const { provider, model, key } = activeModel(state.modelSettings);
    if (provider.cloud) {
        setSettingsStatus(!!key, key
            ? `${provider.label} · ${model.label}`
            : fillTemplate(i18n().keyMissingFor || '{provider} · API key missing', { provider: provider.label }));
        return;
    }
    const connected = !!state.onDevice.available;
    // Safari words the status around its host app; the stdio-host builds
    // around the on-device model itself.
    setSettingsStatus(connected, HAS_SAFARI_BRIDGE
        ? (connected ? `${i18n().bridgeConnected} · Apple Intelligence` : (state.onDevice.reason || i18n().bridgeNotConnected))
        : (connected ? i18n().connected : (state.onDevice.reason || i18n().notConnected)));
}

/** A one-line status when all is well; a warning notice (it can run to a few
 *  lines, with `commands` shown as code) when something needs fixing. */
function setSettingsStatus(connected, text) {
    els.settingsStatus.classList.toggle('connected', connected);
    els.settingsStatus.classList.toggle('warning', !connected);
    els.settingsStatusText.replaceChildren(...String(text || '').split(/(`[^`]+`)/).filter(Boolean).map(part => {
        if (!/^`[^`]+`$/.test(part)) return document.createTextNode(part);
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        return code;
    }));
}

function autosizeComposer() {
    const el = els.composer;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function updateSendIcon() {
    const canSend = els.composer.value.trim().length > 0
        || state.pageAttachments.some(att => att.kind === 'screenshot' || att.kind === 'image' || att.kind === 'file');
    els.send.classList.toggle('ready', canSend);
    els.send.disabled = !canSend;
}

function updateQuickActionsVisibility() {
    if (!els.quickActions) return;
    const c = currentConversation();
    const hasMessages = !!c?.messages?.length;
    const shouldShow = !hasMessages || document.activeElement === els.composer;
    els.quickActions.classList.toggle('is-hidden', !shouldShow);
}

let toastTimer = null;

function showToast(message, options = {}) {
    if (!els.toast) return;
    clearTimeout(toastTimer);
    toastTimer = null;
    els.toast.textContent = message;
    els.toast.hidden = false;
    if (options.duration === null) return;
    toastTimer = setTimeout(() => {
        els.toast.hidden = true;
        toastTimer = null;
    }, options.duration || 1800);
}

function hideToast() {
    if (!els.toast) return;
    clearTimeout(toastTimer);
    toastTimer = null;
    els.toast.hidden = true;
}

function setArchiveButtonProgress(message) {
    if (!els.archivePage) return;
    els.archivePage.textContent = message;
    els.archivePage.title = message;
    els.archivePage.setAttribute('aria-label', message);
}

function restoreArchiveButton() {
    if (!els.archivePage) return;
    els.archivePage.innerHTML = archiveButtonDefaultHTML;
    updateArchivePageButtonState();
}

function updateArchivePageButtonState() {
    if (!els.archivePage || state.archiving) return;

    const isArchived = !!state.currentPageUrl && !!archiveForUrl(state.currentPageUrl);
    const label = isArchived
        ? (i18n().alreadyArchived || 'Already archived')
        : (i18n().archivePage || 'Archive page');

    els.archivePage.title = label;
    els.archivePage.setAttribute('aria-label', label);
    els.archivePage.disabled = !state.currentPageUrl || isArchived;
    els.archivePage.classList.toggle('archived', isArchived);
}

function updateArchiveNavBadge() {
    if (!els.archivesCount) return;
    const count = state.archives.length;
    els.archivesCount.hidden = count === 0;
    els.archivesCount.textContent = count > 99 ? '99+' : String(count);
}

function applyQuickAction(key) {
    const prompt = localizedAction(key, 'prompt');
    if (!prompt) return;
    els.composer.value = prompt;
    autosizeComposer();
    updateSendIcon();
    els.composer.focus();
}

// ── Pending actions (context menu / keyboard command) ──────
//  Unlike a toolbar popup, the Firefox sidebar document survives once opened:
//  `sidebarAction.open()` reveals the existing panel rather than building a new
//  one, so a context-menu action fired while Holan is already open never
//  reaches the boot-time consume below. Watch the key instead, and serialize
//  the handling so two quick clicks can't interleave a read with a clear.
//  (Chrome's side panel persists the same way and likely drops those actions
//  too; it still only consumes at boot.)
let pendingActionQueue = Promise.resolve();
function drainPendingAction({ refreshPage } = {}) {
    pendingActionQueue = pendingActionQueue
        .then(async () => {
            // A live action comes from whatever tab the user right-clicked, which
            // is not necessarily the one attached when the sidebar was opened.
            if (refreshPage) await attachCurrentPage({ silent: true });
            await consumePendingAction();
        })
        .catch(err => console.warn('[Holan popup] pending action failed', err));
    return pendingActionQueue;
}

if (PLATFORM.panel === 'sidebar') {
    api?.storage?.onChanged?.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes[LOCAL_PENDING_ACTION_KEY]?.newValue?.type) drainPendingAction({ refreshPage: true });
    });
}

async function consumePendingAction() {
    const action = await localGet(LOCAL_PENDING_ACTION_KEY);
    if (!action?.type) return;

    await localSet(LOCAL_PENDING_ACTION_KEY, null);

    const promptByType = {
        explainSelection: i18n().explainSelectionPrompt,
        summary: i18n().summaryPagePrompt,
        analyze: i18n().analyzePagePrompt,
        translateSelection: i18n().translateSelectionPrompt,
    };
    // Custom quick actions (pills / context menu) carry their prompt directly.
    const prompt = action.type === 'custom'
        ? String(action.prompt || '').trim()
        : promptByType[action.type];
    if (!prompt) return;

    if (action.selection) {
        const page = state.pageAttachments.find(att => att.kind === 'page' && (!action.url || att.url === action.url));
        if (page) {
            page.selection = action.selection;
            page.title = page.title || action.title || 'Current page';
            page.url = page.url || action.url || '';
            renderAttachments();
        }
    }

    els.composer.value = prompt;
    autosizeComposer();
    updateSendIcon();
    if (action.autoSend) {
        await onSend();
    } else {
        els.composer.focus();
    }
}

// ── Custom quick actions ────────────────────────────────────
//  User-defined label+prompt pairs, shown as pills next to the built-in
//  ones and mirrored into the page context menu by background.js (which
//  watches the same storage key).

function normalizeCustomActions(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(a => a && typeof a === 'object' && a.label && a.prompt)
        .map(a => ({
            id: String(a.id || crypto.randomUUID()),
            label: String(a.label).slice(0, 40),
            prompt: String(a.prompt).slice(0, 2000),
        }));
}

async function loadCustomActions() {
    state.customActions = normalizeCustomActions(await localGet(LOCAL_CUSTOM_ACTIONS_KEY));
    renderCustomPills();
    renderCustomActionsSettings();
    if (els.settingInlineTranslate) {
        els.settingInlineTranslate.value =
            (await localGet('holan.inlineTranslate')) === 'off' ? 'off' : 'on';
    }
    await syncProofreadSettings();
}

// Live proofreading runs in proofread.js; the panel only flips its switch and
// clears the sites turned off from the in-page badge.
async function syncProofreadSettings() {
    if (els.settingProofread) {
        els.settingProofread.value = (await localGet(LOCAL_PROOFREAD_KEY)) === 'off' ? 'off' : 'on';
    }
    if (els.proofreadResetSites) {
        const sites = await localGet(LOCAL_PROOFREAD_DISABLED_SITES_KEY);
        const count = Array.isArray(sites) ? sites.length : 0;
        els.proofreadResetSites.hidden = count === 0;
        els.proofreadResetSites.textContent = (i18n().proofreadResetSites || '').replace('{n}', count);
    }
}

async function persistCustomActions() {
    await localSet(LOCAL_CUSTOM_ACTIONS_KEY, state.customActions);
    renderCustomPills();
    renderCustomActionsSettings();
}

function renderCustomPills() {
    if (!els.quickActions) return;
    for (const pill of els.quickActions.querySelectorAll('.pill[data-custom-id]')) pill.remove();
    for (const action of state.customActions) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'pill';
        pill.dataset.customId = action.id;
        pill.title = action.prompt;
        const label = document.createElement('span');
        label.textContent = action.label;
        pill.appendChild(label);
        pill.addEventListener('click', () => {
            els.composer.value = action.prompt;
            autosizeComposer();
            updateSendIcon();
            els.composer.focus();
        });
        els.quickActions.appendChild(pill);
    }
}

function renderCustomActionsSettings() {
    if (!els.customActionsList) return;
    els.customActionsList.innerHTML = '';
    if (!state.customActions.length) {
        const empty = document.createElement('p');
        empty.className = 'custom-actions-empty';
        empty.textContent = i18n().noCustomActions || 'No custom actions yet';
        els.customActionsList.appendChild(empty);
        return;
    }
    for (const action of state.customActions) {
        const row = document.createElement('div');
        row.className = 'custom-action-row';

        const text = document.createElement('div');
        text.className = 'custom-action-text';
        const name = document.createElement('span');
        name.className = 'custom-action-name';
        name.textContent = action.label;
        const prompt = document.createElement('span');
        prompt.className = 'custom-action-prompt';
        prompt.textContent = action.prompt;
        text.appendChild(name);
        text.appendChild(prompt);

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'custom-action-delete';
        remove.title = i18n().deleteQuickAction || 'Delete';
        remove.setAttribute('aria-label', i18n().deleteQuickAction || 'Delete');
        remove.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
        remove.addEventListener('click', async () => {
            state.customActions = state.customActions.filter(a => a.id !== action.id);
            await persistCustomActions();
        });

        row.appendChild(text);
        row.appendChild(remove);
        els.customActionsList.appendChild(row);
    }
}

async function addCustomActionFromForm() {
    const label = (els.customActionLabel?.value || '').trim();
    const prompt = (els.customActionPrompt?.value || '').trim();
    if (!label || !prompt) return;
    state.customActions.push({ id: crypto.randomUUID(), label: label.slice(0, 40), prompt: prompt.slice(0, 2000) });
    els.customActionLabel.value = '';
    els.customActionPrompt.value = '';
    await persistCustomActions();
}

// ── Compare with previous page ──────────────────────────────
//  The background remembers the last page context per tab; when one exists
//  for the active tab, a "Compare pages" pill attaches it alongside the
//  current page so the model can cross-reference both.

async function loadPreviousPage() {
    state.previousPage = null;
    const tab = await activeBrowserTab();
    if (tab?.id != null) {
        try {
            const res = USES_PROMISES
                ? await api.runtime.sendMessage({ type: 'getPreviousPage', tabId: tab.id })
                : await new Promise(resolve =>
                    api.runtime.sendMessage({ type: 'getPreviousPage', tabId: tab.id }, resolve));
            const prev = res?.previous;
            if (prev?.url && prev.url !== (state.currentPageUrl || '')) {
                state.previousPage = prev;
            }
        } catch (_) {}
    }
    renderComparePill();
}

function renderComparePill() {
    if (!els.quickActions) return;
    els.quickActions.querySelector('.pill[data-compare]')?.remove();
    if (!state.previousPage) return;

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.dataset.compare = '1';
    pill.title = state.previousPage.title || state.previousPage.url;
    const label = document.createElement('span');
    label.textContent = i18n().comparePages || 'Compare pages';
    pill.appendChild(label);
    pill.addEventListener('click', applyComparePages);
    els.quickActions.appendChild(pill);
}

function applyComparePages() {
    const prev = state.previousPage;
    if (!prev) return;
    if (!state.pageAttachments.some(att => att.kind === 'page' && att.url === prev.url)) {
        state.pageAttachments.push({
            id: uuid(),
            kind: 'page',
            isPrevious: true,
            title: prev.title || 'Previous page',
            subtitle: safeHost(prev.url),
            url: prev.url,
            favIconUrl: prev.favIconUrl || fallbackFaviconUrl(prev.url),
            selection: '',
            excerpt: prev.excerpt || '',
        });
        renderAttachments();
    }
    els.composer.value = i18n().comparePagesPrompt || 'Compare the current page with the previous page.';
    autosizeComposer();
    updateSendIcon();
    els.composer.focus();
}

// ── Tab mention picker ─────────────────────────────────────
async function updateTabMention() {
    const mention = currentTabMention();
    if (!mention) {
        closeTabMention();
        return;
    }

    state.tabMention.open = true;
    state.tabMention.query = mention.query;
    state.tabMention.start = mention.start;

    const tabs = await openTabs();
    if (!state.tabMention.open || state.tabMention.query !== mention.query) return;

    state.tabMention.tabs = filterMentionTabs(tabs, mention.query);
    state.tabMention.selected = Math.min(
        state.tabMention.selected,
        Math.max(0, state.tabMention.tabs.length - 1)
    );
    renderTabMentionMenu();
}

function currentTabMention() {
    const cursor = els.composer.selectionStart;
    if (cursor !== els.composer.selectionEnd) return null;

    const beforeCursor = els.composer.value.slice(0, cursor);
    const match = /(^|\s)@([^\s@]*)$/.exec(beforeCursor);
    if (!match) return null;

    return {
        start: match.index + match[1].length,
        query: match[2].toLowerCase(),
    };
}

async function openTabs() {
    const tabsApi = api?.tabs;
    if (!tabsApi?.query) return [];
    try {
        const query = {};
        const tabs = USES_PROMISES
            ? await tabsApi.query(query)
            : await new Promise(resolve => tabsApi.query(query, resolve));
        return (tabs || [])
            .filter(tab => tab?.id != null && tab.url)
            .sort((a, b) => (a.windowId - b.windowId) || (a.index - b.index));
    } catch (_) {
        return [];
    }
}

function filterMentionTabs(tabs, query) {
    if (!query) return tabs;
    return tabs.filter(tab => {
        const text = `${tab.title || ''} ${safeHost(tab.url || '')} ${tab.url || ''}`.toLowerCase();
        return text.includes(query);
    });
}

function renderTabMentionMenu() {
    if (!els.tabMentionMenu) return;
    const tabs = state.tabMention.tabs;
    els.tabMentionMenu.innerHTML = '';
    els.tabMentionMenu.hidden = false;

    const header = document.createElement('div');
    header.className = 'tab-mention-header';
    header.textContent = i18n().tabs;
    els.tabMentionMenu.appendChild(header);

    if (!tabs.length) {
        const empty = document.createElement('div');
        empty.className = 'tab-mention-empty';
        empty.textContent = i18n().noTabs;
        els.tabMentionMenu.appendChild(empty);
        return;
    }

    tabs.forEach((tab, index) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'tab-mention-item' + (index === state.tabMention.selected ? ' active' : '');

        const fav = document.createElement('span');
        fav.className = 'cfav';
        applyFavicon(fav, tabAttachmentFromTab(tab));
        item.appendChild(fav);

        const text = document.createElement('span');
        text.className = 'tab-mention-text';
        const title = document.createElement('span');
        title.className = 'tab-mention-title';
        title.textContent = tab.title || safeHost(tab.url) || 'Untitled';
        text.appendChild(title);
        const url = document.createElement('span');
        url.className = 'tab-mention-url';
        url.textContent = safeHost(tab.url);
        text.appendChild(url);
        item.appendChild(text);

        item.addEventListener('mousedown', e => e.preventDefault());
        item.addEventListener('click', () => selectMentionTab(index));
        els.tabMentionMenu.appendChild(item);
    });
}

function handleTabMentionKeydown(e) {
    if (!state.tabMention.open) return false;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveTabMentionSelection(1);
        return true;
    }
    if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveTabMentionSelection(-1);
        return true;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
        if (!state.tabMention.tabs.length) return false;
        e.preventDefault();
        selectMentionTab(state.tabMention.selected);
        return true;
    }
    if (e.key === 'Escape') {
        e.preventDefault();
        closeTabMention();
        return true;
    }
    return false;
}

function moveTabMentionSelection(delta) {
    const count = state.tabMention.tabs.length;
    if (!count) return;
    state.tabMention.selected = (state.tabMention.selected + delta + count) % count;
    renderTabMentionMenu();
    const selected = els.tabMentionMenu?.querySelector('.tab-mention-item.active');
    selected?.scrollIntoView({ block: 'nearest' });
}

async function selectMentionTab(index) {
    const tab = state.tabMention.tabs[index];
    if (!tab) return;

    const attachment = await attachmentForTab(tab);
    attachPageAttachment(attachment);
    removeCurrentMentionText();
    closeTabMention();
    autosizeComposer();
    updateSendIcon();
    els.composer.focus();
}

function removeCurrentMentionText() {
    const cursor = els.composer.selectionStart;
    const start = state.tabMention.start;
    if (start < 0 || cursor < start) return;

    const before = els.composer.value.slice(0, start);
    const after = els.composer.value.slice(cursor);
    els.composer.value = before + after;
    els.composer.selectionStart = start;
    els.composer.selectionEnd = start;
}

function closeTabMention() {
    state.tabMention.open = false;
    state.tabMention.query = '';
    state.tabMention.start = -1;
    state.tabMention.selected = 0;
    state.tabMention.tabs = [];
    if (els.tabMentionMenu) {
        els.tabMentionMenu.hidden = true;
        els.tabMentionMenu.innerHTML = '';
    }
}

// ── Page attachment ───────────────────────────────────────
async function attachCurrentPage({ silent }) {
    const page = await currentPageInfo();
    if (!page) {
        state.currentPageUrl = null;
        updateArchivePageButtonState();
        if (!silent) els.composer.focus();
        renderAttachments();
        return;
    }
    state.currentPageUrl = page.url || null;
    updateArchivePageButtonState();
    attachPageAttachment(page);
}

function attachPageAttachment(attachment) {
    if (!attachment) return;
    if (attachment.kind !== 'page' || !state.pageAttachments.some(att => att.url === attachment.url)) {
        state.pageAttachments.push(attachment);
    }
    renderAttachments();
    applyLocalizedTexts();
    updateSendIcon();
}

async function resetInputAttachmentsAfterSend() {
    const currentPage = await currentPageInfo();
    state.currentPageUrl = currentPage?.url || null;
    state.pageAttachments = currentPage ? [currentPage] : [];
    renderAttachments();
    applyLocalizedTexts();
    updateSendIcon();
}

async function archiveCurrentPage() {
    if (state.archiving) return;
    if (state.currentPageUrl && archiveForUrl(state.currentPageUrl)) {
        updateArchivePageButtonState();
        return;
    }
    state.archiving = true;
    const progress = startArchiveProgress();
    els.archivePage?.classList.add('saving');
    els.archivePage?.setAttribute('disabled', 'true');
    try {
        progress.set(12);
        const page = await currentPageInfo();
        if (!page?.url) {
            state.currentPageUrl = null;
            updateArchivePageButtonState();
            progress.stop();
            showToast(i18n().archiveFailed || 'Unable to archive this page');
            return;
        }

        state.currentPageUrl = page.url;
        progress.set(35);
        const existing = archiveForUrl(page.url);
        if (existing) {
            updateArchivePageButtonState();
            progress.finish(i18n().alreadyArchived || 'Already archived');
            return;
        }

        progress.set(45);
        state.archives.unshift(await makeArchiveItem(page));
        progress.set(88);
        await persistArchives();
        renderArchives();
        playArchiveSuccess();
        progress.finish(i18n().archivedPage || 'Page archived');
    } catch (err) {
        console.warn('[Holan popup] archive failed', err);
        progress.stop();
        showToast(i18n().archiveFailed || 'Unable to archive this page');
    } finally {
        progress.stop();
        state.archiving = false;
        setTimeout(() => {
            restoreArchiveButton();
            els.archivePage?.classList.remove('saving');
            updateArchivePageButtonState();
        }, 520);
    }
}

function playArchiveSuccess() {
    if (!els.archivePage) return;
    els.archivePage.classList.add('archive-success');
    setTimeout(() => els.archivePage?.classList.remove('archive-success'), 850);
}

function archiveForUrl(url) {
    return state.archives.find(archive => archive.url === url);
}

function startArchiveProgress() {
    let percent = 5;
    let finished = false;
    const label = () => i18n().archiveSaving || 'Saving';
    const render = () => {
        hideToast();
        setArchiveButtonProgress(`${label()} ${percent}%`);
    };
    const timer = setInterval(() => {
        if (finished || percent >= 92) return;
        percent += percent < 55 ? 4 : 2;
        if (percent > 92) percent = 92;
        render();
    }, 350);

    render();
    return {
        set(value) {
            if (finished) return;
            percent = Math.max(percent, Math.min(92, Math.round(value)));
            render();
        },
        finish(message) {
            if (finished) return;
            finished = true;
            clearInterval(timer);
            setArchiveButtonProgress(`${label()} 100%`);
            setTimeout(() => showToast(message), 520);
        },
        stop() {
            if (finished) return;
            finished = true;
            clearInterval(timer);
        },
    };
}

function clearArchiveSelection() {
    if (!state.selectedArchiveIds?.size) return;
    state.selectedArchiveIds.clear();
    updateArchiveSelectionControls();
}

function toggleArchiveSelection(id, selected) {
    if (!id) return;
    if (selected) state.selectedArchiveIds.add(id);
    else state.selectedArchiveIds.delete(id);
    renderArchives();
}

function waitForMotion(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function deleteArchive(id, node) {
    if (!id) return;
    if (node) {
        node.classList.add('removing');
        await waitForMotion(170);
    }
    state.archives = state.archives.filter(archive => archive.id !== id);
    state.selectedArchiveIds.delete(id);
    await persistArchives();
    renderArchives();
    updateArchivePageButtonState();
}

async function deleteSelectedArchives() {
    const selected = state.selectedArchiveIds;
    if (!selected?.size) return;
    els.archiveItems?.querySelectorAll('.archive-item').forEach(item => {
        const checkbox = item.querySelector('.archive-select');
        if (checkbox?.checked) item.classList.add('removing');
    });
    await waitForMotion(170);
    state.archives = state.archives.filter(archive => !selected.has(archive.id));
    selected.clear();
    await persistArchives();
    renderArchives();
    updateArchivePageButtonState();
}

function selectedArchiveDeleteLabel() {
    const count = state.selectedArchiveIds?.size || 0;
    const base = i18n().deleteSelectedArchives || 'Delete selected';
    return count > 0 ? `${base} (${count})` : base;
}

function updateArchiveSelectionControls() {
    if (!els.archivesDeleteSelected) return;
    const count = state.selectedArchiveIds?.size || 0;
    els.archivesDeleteSelected.hidden = count === 0;
    els.archivesDeleteSelected.textContent = selectedArchiveDeleteLabel();
}

function toggleArchiveCompactView() {
    state.archiveCompact = !state.archiveCompact;
    els.archivesCompactToggle?.classList.toggle('active', state.archiveCompact);
    renderArchives();
}

async function makeArchiveItem(page, createdAt = nowISO(), options = {}) {
    const url = page.url || '';
    const host = page.subtitle || safeHost(url);
    const existing = archiveForUrl(url);
    return {
        id: existing?.id || uuid(),
        title: page.title || host || 'Archived page',
        url,
        host,
        summary: await archiveSummary(page, options),
        snapshot: archiveSnapshot(page) || existing?.snapshot || '',
        favorite: !!existing?.favorite,
        tags: Array.isArray(existing?.tags) ? existing.tags : [],
        favIconUrl: page.favIconUrl || fallbackFaviconUrl(url),
        createdAt,
        updatedAt: nowISO(),
    };
}

async function archiveSummary(page, options = {}) {
    const source = archiveSourceText(page);
    if (!source) {
        return state.prefs.language === 'fr'
            ? 'Aucun extrait lisible trouvé pour cette page.'
            : 'No readable excerpt found for this page.';
    }

    const fallback = localArchiveSummary(source);
    if (options.generateSummary === false || !canGenerateNow()) return fallback;

    try {
        const generated = await generateArchiveSummary(page, source);
        return normalizeArchiveSummary(generated) || fallback;
    } catch (err) {
        console.warn('[Holan popup] archive summary generation failed', err);
        return fallback;
    }
}

function archiveSourceText(page) {
    return (page.selection || page.excerpt || '').replace(/\s+/g, ' ').trim();
}

function archiveSnapshot(page) {
    return truncateText(archiveSourceText(page), 5000);
}

function localArchiveSummary(source) {
    const sentences = source.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [source];
    const firstSentence = sentences.map(s => s.trim()).find(Boolean) || source;
    return truncateText(firstSentence, 180);
}

async function generateArchiveSummary(page, source) {
    const langName = LANGUAGES.find(([c]) => c === state.prefs.language)?.[1] || 'English';
    const systemText = `You create very short archived-page summaries. Always respond in ${langName}. Use one plain sentence, no Markdown, no preamble, and stay under 22 words.`;
    const prompt = [
        'Summarize this web page from its readable content only.',
        'Keep the summary specific and useful for recognizing the archived page later.',
        '',
        `Title: ${page.title || 'Untitled page'}`,
        page.url ? `URL: ${page.url}` : '',
        '',
        `Readable content:\n${source.slice(0, 10000)}`,
    ].filter(Boolean).join('\n');

    return await generateText(systemText, prompt);
}

function normalizeArchiveSummary(text) {
    const cleaned = String(text || '')
        .replace(/^[-*\u2022\s]+/, '')
        .replace(/[\r\n]+/g, ' ')
        .replace(/^['"]|['"]$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    return truncateText(cleaned, 180);
}

function truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) return text || '';
    const clipped = text.slice(0, maxLength - 1);
    const boundary = Math.max(clipped.lastIndexOf(' '), clipped.lastIndexOf(','));
    return `${clipped.slice(0, boundary > 120 ? boundary : clipped.length).trim()}…`;
}

async function attachSelectedFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const attachments = await Promise.all(files.map(fileAttachment));
    for (const attachment of attachments.filter(Boolean)) {
        state.pageAttachments.push(attachment);
    }
    renderAttachments();
    applyLocalizedTexts();
    updateSendIcon();
    els.composer.focus();
}

function fileAttachment(file) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => {
            const mimeType = file.type || mimeTypeForFilename(file.name) || 'application/octet-stream';
            resolve({
                id: uuid(),
                kind: mimeType.startsWith('image/') ? 'image' : 'file',
                title: file.name || 'File',
                subtitle: formatFileSize(file.size),
                dataUrl: String(reader.result || ''),
                mimeType,
                size: file.size,
            });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
    });
}

function mimeTypeForFilename(name) {
    const ext = (name || '').split('.').pop()?.toLowerCase();
    const types = {
        txt: 'text/plain',
        md: 'text/markdown',
        json: 'application/json',
        csv: 'text/csv',
        pdf: 'application/pdf',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        webp: 'image/webp',
        gif: 'image/gif',
    };
    return types[ext] || '';
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

async function attachScreenshot() {
    const screenshot = await currentScreenshot();
    if (!screenshot) {
        els.composer.focus();
        return;
    }
    state.pageAttachments.push(screenshot);
    renderAttachments();
    applyLocalizedTexts();
    updateSendIcon();
    els.composer.focus();
}

async function currentScreenshot() {
    const dataUrl = await captureVisibleTab();
    if (!dataUrl) return null;

    const page = await currentPageInfo();
    return {
        id: uuid(),
        kind: 'screenshot',
        title: i18n().screenshotTitle,
        subtitle: page?.subtitle || safeHost(page?.url || '') || '',
        url: page?.url || '',
        dataUrl,
        mimeType: mimeTypeFromDataUrl(dataUrl) || 'image/png',
    };
}

async function captureVisibleTab() {
    const tabsApi = api?.tabs;
    if (!tabsApi?.captureVisibleTab) return null;
    try {
        const options = { format: 'png' };
        if (USES_PROMISES) {
            return await tabsApi.captureVisibleTab(null, options);
        }
        return await new Promise(resolve => {
            tabsApi.captureVisibleTab(null, options, dataUrl => {
                if (chrome.runtime.lastError) resolve(null);
                else resolve(dataUrl);
            });
        });
    } catch (_) {
        return null;
    }
}

async function currentPageInfo() {
    const tab = await activeBrowserTab();
    if (!tab?.url) return null;
    return await attachmentForTab(tab);
}

async function activeBrowserTab() {
    const tabsApi = api?.tabs;
    if (!tabsApi?.query) return null;
    try {
        const tabs = USES_PROMISES
            ? await tabsApi.query({ active: true, currentWindow: true })
            : await new Promise(resolve => tabsApi.query({ active: true, currentWindow: true }, resolve));
        return tabs?.[0] || null;
    } catch (_) {
        return null;
    }
}

async function attachmentForTab(tab) {
    const context = await pageContextForTab(tab.id);
    const url = context?.url || tab.url || '';
    // Built-in PDF viewers don't run content scripts (no context) — attach
    // the PDF itself so its name and type at least reach the prompt.
    if (!context && /\.pdf($|[?#])/i.test(url)) {
        const pdf = await pdfAttachmentFromUrl(tab, url);
        if (pdf) return pdf;
    }
    const host = safeHost(url);
    return {
        ...tabAttachmentFromTab(tab),
        title: context?.title || tab.title || host || 'Current page',
        subtitle: host,
        url,
        favIconUrl: context?.favIconUrl || tab?.favIconUrl || fallbackFaviconUrl(url),
        selection: context?.selection || '',
        excerpt: context?.excerpt || '',
        transcript: context?.transcript || '',
    };
}

/// Best-effort download of a PDF shown in the active tab. Fails on
/// cross-origin servers without CORS — the user can still attach the
/// downloaded file manually.
async function pdfAttachmentFromUrl(tab, url) {
    try {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.size || blob.size > 15 * 1024 * 1024) return null;
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
        return {
            id: uuid(),
            kind: 'file',
            title: tab?.title || decodeURIComponent(url.split('/').pop() || 'document.pdf'),
            subtitle: formatFileSize(blob.size),
            url,
            dataUrl: dataUrl.replace(/^data:[^;,]*/, 'data:application/pdf'),
            mimeType: 'application/pdf',
            size: blob.size,
        };
    } catch (_) {
        return null;
    }
}

function tabAttachmentFromTab(tab) {
    const host = safeHost(tab?.url || '');
    return {
        id: uuid(),
        kind: 'page',
        title: tab?.title || host || 'Current page',
        subtitle: host,
        url: tab?.url || '',
        favIconUrl: tab?.favIconUrl || fallbackFaviconUrl(tab?.url || ''),
        selection: '',
        excerpt: '',
    };
}

async function pageContextForTab(tabId) {
    if (tabId == null || !api?.tabs?.sendMessage) return null;
    try {
        return USES_PROMISES
            ? await api.tabs.sendMessage(tabId, { type: 'getPageContext' })
            : await new Promise(resolve => api.tabs.sendMessage(tabId, { type: 'getPageContext' }, resolve));
    } catch (_) {
        return null;
    }
}

function safeHost(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); }
    catch (_) { return ''; }
}

function fallbackFaviconUrl(url) {
    try {
        const parsed = new URL(url);
        if (!/^https?:$/.test(parsed.protocol)) return '';
        return `${parsed.origin}/favicon.ico`;
    } catch (_) {
        return '';
    }
}

function faviconLetter(title) {
    return (title || 'P').trim().slice(0, 1).toUpperCase();
}

function applyFavicon(node, attachment) {
    const canPreviewData = attachment.kind === 'image' || attachment.kind === 'screenshot';
    const imageUrl = (canPreviewData ? attachment.dataUrl : '') || attachment.favIconUrl;
    node.innerHTML = '';
    if (imageUrl) {
        node.classList.add('has-image');
        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = '';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
            node.classList.remove('has-image');
            node.innerHTML = '';
            node.textContent = faviconLetter(attachment.title);
        });
        node.appendChild(img);
    } else {
        node.classList.remove('has-image');
        node.textContent = faviconLetter(attachment.title);
    }
}

function renderAttachments() {
    renderTabChips();
}

function renderTabChips() {
    els.tabChips.innerHTML = '';
    els.tabChips.hidden = state.pageAttachments.length === 0;
    for (const att of state.pageAttachments) {
        els.tabChips.appendChild(tabChip(att));
    }
}

function tabChip(attachment) {
    const chip = document.createElement('span');
    chip.className = 'tab-chip';

    const fav = document.createElement('span');
    fav.className = 'cfav';
    applyFavicon(fav, attachment);
    chip.appendChild(fav);

    const txt = document.createElement('span');
    txt.className = 'ctxt';
    const name = document.createElement('span');
    name.className = 'cname';
    name.textContent = attachment.title || 'Current page';
    txt.appendChild(name);
    if (attachment.subtitle) {
        const url = document.createElement('span');
        url.className = 'curl';
        url.textContent = attachment.subtitle;
        txt.appendChild(url);
    }
    chip.appendChild(txt);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'x';
    close.setAttribute('aria-label', 'Remove');
    close.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    close.addEventListener('click', (e) => {
        e.stopPropagation();
        state.pageAttachments = state.pageAttachments.filter(a => a.id !== attachment.id);
        renderAttachments();
        applyLocalizedTexts();
        updateSendIcon();
    });
    chip.appendChild(close);
    return chip;
}

// ── Voice input ───────────────────────────────────────────
function toggleVoiceInput() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) return;
    if (state.listening) {
        state.recognition?.stop();
        return;
    }
    const rec = new Rec();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;

    const baseValue = els.composer.value;
    rec.onresult = (e) => {
        let transcript = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
            transcript += e.results[i][0].transcript;
        }
        els.composer.value = (baseValue ? baseValue + ' ' : '') + transcript;
        autosizeComposer();
        updateSendIcon();
    };
    rec.onend   = () => { state.listening = false; els.mic.classList.remove('recording'); };
    rec.onerror = () => { state.listening = false; els.mic.classList.remove('recording'); };
    state.recognition = rec;
    state.listening = true;
    els.mic.classList.add('recording');
    rec.start();
}

// ── Render ────────────────────────────────────────────────
function currentConversation() {
    return state.conversations.find(c => c.id === state.selectedId);
}

function render() {
    renderConversationList();
    renderArchives();
    renderMessages();
}

function renderConversationList() {
    els.listItems.innerHTML = '';
    const conversations = sortedConversations(
        state.conversations.filter(convo => convo.folder !== 'archived' && hasMeaningfulConversation(convo))
    );
    if (!conversations.length) {
        els.listItems.appendChild(emptyStateNode('conversation', i18n().noConversations || 'No saved conversations', 'li'));
        return;
    }

    const query = normalizedConversationQuery();
    const visible = query
        ? conversations.filter(convo => conversationMatchesQuery(convo, query))
        : conversations;

    if (!visible.length) {
        els.listItems.appendChild(emptyStateNode('search', i18n().noConversationResults || 'No matching conversations', 'li'));
        return;
    }

    for (const c of visible) {
        const li = document.createElement('li');
        li.className = 'conv-item'
            + (c.id === state.selectedId ? ' active' : '')
            + (c.favorite ? ' favorite' : '')
            + (c.unreadReply && c.id !== state.selectedId ? ' unread' : '');

        const favorite = document.createElement('button');
        favorite.type = 'button';
        favorite.className = 'conv-favorite' + (c.favorite ? ' active' : '');
        favorite.title = c.favorite ? (i18n().unfavoriteConversation || 'Remove favorite') : (i18n().favoriteConversation || 'Favorite');
        favorite.setAttribute('aria-label', favorite.title);
        favorite.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9L12 3.5Z" fill="currentColor"/></svg>';
        favorite.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleConversationFavorite(c.id);
        });
        li.appendChild(favorite);

        const title = document.createElement('span');
        title.className = 'conv-title';
        title.textContent = c.title || 'Untitled';
        li.appendChild(title);

        const del = document.createElement('button');
        del.className = 'conv-delete';
        del.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
        del.title = 'Delete';
        del.addEventListener('click', (e) => {
            e.stopPropagation();
            onDelete(c.id, li);
        });
        li.appendChild(del);

        li.addEventListener('click', async () => {
            state.selectedId = c.id;
            if (c.unreadReply) {
                delete c.unreadReply;
                persistConversations();
            }
            await bindSelectedConversationToCurrentTab();
            unsubscribeStream();
            state.activeTaskId = null;
            render();
            closeAllOverlays();
            maybeResumeStream();
        });

        els.listItems.appendChild(li);
    }
}

function emptyStateNode(type, text, tagName = 'div') {
    const empty = document.createElement(tagName);
    empty.className = `${tagName === 'li' ? 'conv-empty' : 'archive-empty'} rich-empty`;
    const icon = type === 'search'
        ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
        : type === 'archive'
            ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 4.5h12A1.5 1.5 0 0 1 19.5 6v13.2l-7.5-3.8-7.5 3.8V6A1.5 1.5 0 0 1 6 4.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
            : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 4v16" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
    const iconWrap = document.createElement('span');
    iconWrap.className = 'rich-empty-icon';
    iconWrap.innerHTML = icon;
    const label = document.createElement('span');
    label.textContent = text;
    empty.append(iconWrap, label);
    return empty;
}

function sortedConversations(conversations) {
    return [...(conversations || [])].sort((a, b) => {
        if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
        return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    });
}

function normalizedConversationQuery() {
    return (els.conversationSearch?.value || '').trim().toLowerCase();
}

function conversationMatchesQuery(conversation, query) {
    const haystack = [
        conversation.title,
        ...(conversation.messages || []).map(message => message.text),
        ...(conversation.tags || []),
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(query);
}

async function toggleConversationFavorite(id) {
    const conversation = state.conversations.find(item => item.id === id);
    if (!conversation) return;
    conversation.favorite = !conversation.favorite;
    conversation.updatedAt = nowISO();
    await persistConversations();
    renderConversationList();
}

function renderArchives() {
    if (!els.archiveItems) return;
    els.archives?.classList.toggle('compact', state.archiveCompact);
    els.archivesCompactToggle?.classList.toggle('active', state.archiveCompact);
    state.selectedArchiveIds = new Set(
        Array.from(state.selectedArchiveIds || []).filter(id => state.archives.some(archive => archive.id === id))
    );
    updateArchiveSelectionControls();
    els.archiveItems.innerHTML = '';

    if (!state.archives.length) {
        els.archiveItems.appendChild(emptyStateNode('archive', i18n().noArchives || 'No archived pages yet'));
        return;
    }

    const query = normalizedArchiveQuery();
    const archives = sortedArchives(query
        ? state.archives.filter(archive => archiveMatchesQuery(archive, query))
        : state.archives);

    if (!archives.length) {
        els.archiveItems.appendChild(emptyStateNode('search', i18n().noArchiveResults || 'No matching archives'));
        return;
    }

    for (const archive of archives) {
        els.archiveItems.appendChild(archiveItem(archive));
    }
}

function sortedArchives(archives) {
    return [...(archives || [])].sort((a, b) => {
        if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
    });
}

function normalizedArchiveQuery() {
    return (els.archiveSearch?.value || '').trim().toLowerCase();
}

function archiveMatchesQuery(archive, query) {
    const haystack = [
        archive.title,
        archive.host,
        archive.url,
        archive.summary,
        archive.snapshot,
        ...(Array.isArray(archive.tags) ? archive.tags : []),
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(query);
}

function archiveItem(archive) {
    const selected = state.selectedArchiveIds?.has(archive.id);
    const item = document.createElement('article');
    item.className = 'archive-item'
        + (selected ? ' selected' : '')
        + (archive.favorite ? ' favorite' : '');

    const top = document.createElement('div');
    top.className = 'archive-top';

    const select = document.createElement('input');
    select.type = 'checkbox';
    select.className = 'archive-select';
    select.checked = !!selected;
    select.title = 'Select';
    select.setAttribute('aria-label', 'Select archive');
    select.addEventListener('change', () => toggleArchiveSelection(archive.id, select.checked));
    top.appendChild(select);

    const fav = document.createElement('span');
    fav.className = 'cfav archive-fav';
    applyFavicon(fav, {
        kind: 'page',
        title: archive.title,
        favIconUrl: archive.favIconUrl || fallbackFaviconUrl(archive.url),
    });
    top.appendChild(fav);

    const titleWrap = document.createElement('div');
    titleWrap.className = 'archive-title-wrap';
    const title = document.createElement('h3');
    title.textContent = archive.title || archive.host || archive.url || 'Archived page';
    const host = document.createElement('p');
    host.textContent = archive.host || safeHost(archive.url) || archive.url || '';
    titleWrap.appendChild(title);
    titleWrap.appendChild(host);
    top.appendChild(titleWrap);

    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = 'archive-favorite' + (archive.favorite ? ' active' : '');
    favorite.title = archive.favorite ? (i18n().unfavoriteArchive || 'Remove favorite') : (i18n().favoriteArchive || 'Favorite');
    favorite.setAttribute('aria-label', favorite.title);
    favorite.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9L12 3.5Z" fill="currentColor"/></svg>';
    favorite.addEventListener('click', () => toggleArchiveFavorite(archive.id));
    top.appendChild(favorite);

    const tags = document.createElement('button');
    tags.type = 'button';
    tags.className = 'archive-tag-edit';
    tags.title = i18n().editArchiveTags || 'Edit tags';
    tags.setAttribute('aria-label', tags.title);
    tags.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M4.5 5.5v5.8L12.7 19a1.8 1.8 0 0 0 2.5-.1l3.7-3.7a1.8 1.8 0 0 0 .1-2.5L11.3 4.5H5.5a1 1 0 0 0-1 1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8" cy="8" r="1" fill="currentColor"/></svg>';
    tags.addEventListener('click', () => editArchiveTags(archive.id));
    top.appendChild(tags);

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'archive-open';
    open.textContent = i18n().openArchive || 'Open';
    open.addEventListener('click', () => openArchiveUrl(archive.url));
    top.appendChild(open);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'archive-delete';
    del.title = i18n().deleteArchive || 'Delete';
    del.setAttribute('aria-label', i18n().deleteArchive || 'Delete');
    del.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    del.addEventListener('click', () => deleteArchive(archive.id, item));
    top.appendChild(del);

    const summary = document.createElement('p');
    summary.className = 'archive-summary';
    summary.textContent = archive.summary || '';

    item.appendChild(top);
    item.appendChild(summary);

    const snapshot = archiveSnapshotDetails(archive);
    if (snapshot) item.appendChild(snapshot);

    const tagList = archiveTagList(archive);
    if (tagList) item.appendChild(tagList);

    return item;
}

function archiveSnapshotDetails(archive) {
    if (!archive.snapshot) return null;

    const details = document.createElement('details');
    details.className = 'archive-snapshot';

    const summary = document.createElement('summary');
    summary.textContent = i18n().readableSnapshot || 'Readable snapshot';
    details.appendChild(summary);

    const body = document.createElement('p');
    body.textContent = truncateText(archive.snapshot, 1200);
    details.appendChild(body);

    return details;
}

function archiveTagList(archive) {
    const tags = Array.isArray(archive.tags) ? archive.tags : [];
    if (!tags.length) return null;

    const list = document.createElement('div');
    list.className = 'archive-tags';
    for (const tag of tags) {
        const chip = document.createElement('span');
        chip.textContent = tag;
        list.appendChild(chip);
    }
    return list;
}

async function toggleArchiveFavorite(id) {
    const archive = state.archives.find(item => item.id === id);
    if (!archive) return;
    archive.favorite = !archive.favorite;
    archive.updatedAt = nowISO();
    await persistArchives();
    renderArchives();
}

async function editArchiveTags(id) {
    const archive = state.archives.find(item => item.id === id);
    if (!archive) return;

    const current = Array.isArray(archive.tags) ? archive.tags.join(', ') : '';
    const next = prompt(i18n().archiveTagsPrompt || 'Tags separated by commas', current);
    if (next === null) return;

    archive.tags = normalizeArchiveTags(next);
    archive.updatedAt = nowISO();
    await persistArchives();
    renderArchives();
}

function normalizeArchiveTags(value) {
    return Array.from(new Set(String(value || '')
        .split(',')
        .map(tag => tag.trim().toLowerCase())
        .filter(Boolean)))
        .slice(0, 8);
}

async function openArchiveUrl(url) {
    if (!url) return;
    try {
        if (api?.tabs?.create) {
            if (USES_PROMISES) await api.tabs.create({ url });
            else api.tabs.create({ url });
        } else {
            window.open(url, '_blank', 'noopener');
        }
    } catch (_) {
        window.open(url, '_blank', 'noopener');
    }
}

function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

function decodeBasicHtmlEntities(s) {
    return s
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&');
}

function restoreSafeInlineHtml(s) {
    return s
        .replace(/&lt;(\/?)(strong|em|b|i)&gt;/gi, '<$1$2>')
        .replace(/&lt;br\s*\/?&gt;/gi, '<br>');
}

// Language-agnostic syntax highlighter. Colours strings, comments, numbers,
// keywords and call sites — enough to make code legible without bundling a full
// grammar per language. No external dependencies, runs offline.
const HL_KEYWORDS = new Set([
    'func', 'function', 'fn', 'def', 'lambda', 'var', 'let', 'const', 'val',
    'mut', 'static', 'final', 'public', 'private', 'protected', 'internal',
    'open', 'fileprivate', 'if', 'else', 'elif', 'for', 'while', 'do', 'switch',
    'case', 'default', 'match', 'when', 'break', 'continue', 'return', 'yield',
    'guard', 'where', 'in', 'of', 'is', 'as', 'and', 'or', 'not', 'try', 'catch',
    'throw', 'throws', 'finally', 'rescue', 'ensure', 'async', 'await', 'class',
    'struct', 'enum', 'protocol', 'interface', 'trait', 'impl', 'extension',
    'extends', 'implements', 'super', 'self', 'this', 'new', 'delete', 'init',
    'deinit', 'import', 'from', 'export', 'package', 'module', 'use', 'using',
    'require', 'include', 'namespace', 'typedef', 'type', 'typeof', 'instanceof',
    'void', 'int', 'float', 'double', 'bool', 'boolean', 'char', 'string', 'str',
    'true', 'false', 'nil', 'null', 'none', 'None', 'True', 'False', 'undefined',
    'with', 'pass', 'pub', 'loop', 'go', 'defer', 'select', 'chan', 'print',
    'println', 'echo'
]);

const HL_HASH_LANGS = new Set([
    'python', 'py', 'ruby', 'rb', 'bash', 'sh', 'shell', 'zsh', 'fish',
    'yaml', 'yml', 'toml', 'ini', 'r', 'perl', 'pl', 'makefile', 'dockerfile'
]);

function highlightCode(code, lang) {
    const hash = HL_HASH_LANGS.has((lang || '').toLowerCase());
    const s = code;
    const n = s.length;
    let i = 0;
    let out = '';
    const esc = (t) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const span = (cls, t) => `<span class="tok-${cls}">${esc(t)}</span>`;

    while (i < n) {
        const c = s[i];

        if (c === '/' && s[i + 1] === '/') {
            let j = i; while (j < n && s[j] !== '\n') j++;
            out += span('comment', s.slice(i, j)); i = j; continue;
        }
        if (c === '#' && hash) {
            let j = i; while (j < n && s[j] !== '\n') j++;
            out += span('comment', s.slice(i, j)); i = j; continue;
        }
        if (c === '/' && s[i + 1] === '*') {
            let j = i + 2; while (j < n && !(s[j] === '*' && s[j + 1] === '/')) j++;
            j = Math.min(j + 2, n);
            out += span('comment', s.slice(i, j)); i = j; continue;
        }
        if (c === '"' || c === "'" || c === '`') {
            const q = c; let j = i + 1;
            while (j < n) {
                if (s[j] === '\\') { j += 2; continue; }
                if (s[j] === q) { j++; break; }
                if (s[j] === '\n' && q !== '`') break;
                j++;
            }
            out += span('string', s.slice(i, j)); i = j; continue;
        }
        if (c >= '0' && c <= '9') {
            let j = i; while (j < n && /[0-9a-fA-F._xXbBoO]/.test(s[j])) j++;
            out += span('number', s.slice(i, j)); i = j; continue;
        }
        if (/[A-Za-z_$]/.test(c)) {
            let j = i; while (j < n && /[A-Za-z0-9_$]/.test(s[j])) j++;
            const word = s.slice(i, j);
            if (HL_KEYWORDS.has(word)) out += span('keyword', word);
            else if (s[j] === '(') out += span('function', word);
            else out += esc(word);
            i = j; continue;
        }
        out += esc(c); i++;
    }
    return out;
}

function renderCodeBlock(code, lang) {
    const language = (lang || '').replace(/[^a-z0-9+#.-]/gi, '').toLowerCase();
    const label = language || 'code';
    const copyLabel = (i18n().copyMessage || 'Copy').replace(/\s.*/, '');
    return `<div class="code-block" data-code="${encodeURIComponent(code)}">`
        + `<div class="code-head"><span class="code-lang">${escapeHtml(label)}</span>`
        + `<button type="button" class="code-copy" aria-label="${escapeHtml(i18n().copyMessage || 'Copy code')}">`
        + `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><rect x="8" y="8" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
        + `<span class="code-copy-label">${escapeHtml(copyLabel)}</span></button></div>`
        + `<pre><code>${highlightCode(code, language)}</code></pre></div>`;
}

// Minimal, safe Markdown → HTML.
function renderMarkdown(src) {
    if (!src) return '';

    // Pull fenced code blocks out of the RAW source first so syntax
    // highlighting runs on un-escaped text. They are re-inserted untouched at
    // the very end, after the rest of the Markdown has been processed.
    const codeBlocks = [];
    const withoutCode = String(src).replace(/```([^\n`]*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
        const token = `\u0000CODE${codeBlocks.length}\u0000`;
        codeBlocks.push(renderCodeBlock(code.replace(/\n+$/g, '').replace(/^\n+/g, ''), (lang || '').trim()));
        return token;
    });

    let text = restoreSafeInlineHtml(escapeHtml(decodeBasicHtmlEntities(withoutCode)));
    text = text.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    text = text.replace(/^####\s+(.+)$/gm, '<h4>$1</h4>');
    text = text.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
    text = text.replace(/^##\s+(.+)$/gm, '<h3>$1</h3>');
    text = text.replace(/^#\s+(.+)$/gm, '<h3>$1</h3>');

    const lines = text.split(/\n/);
    const out = [];
    let listType = null;
    let para = [];

    const flushPara = () => {
        if (para.length) { out.push(`<p>${para.join('<br>')}</p>`); para = []; }
    };
    const closeList = () => {
        if (listType) { out.push(`</${listType}>`); listType = null; }
    };

    for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const quote = /^\s*&gt; ?(.*)$/.exec(raw);
        const ul = /^\s*[-*]\s+(.+)$/.exec(raw);
        const ol = /^\s*\d+\.\s+(.+)$/.exec(raw);
        if (quote) {
            const quoteLines = [quote[1]];
            while (i + 1 < lines.length) {
                const nextQuote = /^\s*&gt; ?(.*)$/.exec(lines[i + 1]);
                if (!nextQuote) break;
                quoteLines.push(nextQuote[1]);
                i++;
            }
            flushPara();
            closeList();
            out.push(`<blockquote>${renderMarkdown(quoteLines.join('\n'))}</blockquote>`);
        } else if (isTableStart(lines, i)) {
            flushPara();
            closeList();
            const parsed = consumeTable(lines, i);
            out.push(parsed.html);
            i = parsed.nextIndex - 1;
        } else if (/^\s*-{3,}\s*$/.test(raw)) {
            flushPara();
            closeList();
            out.push('<hr>');
        } else if (ul) {
            flushPara();
            if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
            out.push(`<li>${ul[1]}</li>`);
        } else if (ol) {
            flushPara();
            if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
            out.push(`<li>${ol[1]}</li>`);
        } else if (raw.trim() === '') {
            flushPara();
            closeList();
        } else {
            closeList();
            if (/^\u0000CODE\d+\u0000$/.test(raw) || /^<(pre|h3|h4|table|hr)/.test(raw) || /<\/(pre|h3|h4|table)>$/.test(raw)) {
                flushPara();
                out.push(raw);
            } else {
                para.push(raw);
            }
        }
    }
    flushPara();
    closeList();
    return out.join('').replace(/\u0000CODE(\d+)\u0000/g, (_, index) => codeBlocks[Number(index)] || '');
}

function isTableStart(lines, index) {
    return tableCells(lines[index]).length > 1 && isTableDivider(lines[index + 1] || '');
}

function tableCells(line) {
    const trimmed = (line || '').trim();
    if (!trimmed.includes('|')) return [];
    return trimmed
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map(cell => cell.trim());
}

function isTableDivider(line) {
    const cells = tableCells(line);
    return cells.length > 1 && cells.every(cell => /^:?-{3,}:?$/.test(cell));
}

function tableAlignments(line) {
    return tableCells(line).map(cell => {
        if (/^:-+:$/.test(cell)) return 'center';
        if (/^-+:$/.test(cell)) return 'right';
        return 'left';
    });
}

function consumeTable(lines, startIndex) {
    const headers = tableCells(lines[startIndex]);
    const alignments = tableAlignments(lines[startIndex + 1]);
    let i = startIndex + 2;
    const rows = [];
    while (i < lines.length) {
        const cells = tableCells(lines[i]);
        if (cells.length !== headers.length) break;
        rows.push(cells);
        i += 1;
    }

    const th = headers.map((cell, index) =>
        `<th style="text-align:${alignments[index] || 'left'}">${cell}</th>`
    ).join('');
    const tr = rows.map(row =>
        `<tr>${row.map((cell, index) =>
            `<td style="text-align:${alignments[index] || 'left'}">${cell}</td>`
        ).join('')}</tr>`
    ).join('');

    return {
        html: `<div class="md-table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`,
        nextIndex: i,
    };
}

function renderMessages() {
    const c = currentConversation();
    const hasMessages = c && c.messages.length > 0;
    els.emptyState.hidden = hasMessages;
    els.messages.hidden = !hasMessages;
    els.messages.innerHTML = '';
    updateQuickActionsVisibility();
    if (!hasMessages) return;

    // Only messages this panel hasn't shown yet play the entrance animation;
    // re-renders (title updates, switching back) stay still.
    if (state.renderedConversationId !== c.id) {
        state.renderedConversationId = c.id;
        state.renderedMessageIds = new Set();
    }
    let entering = 0;
    const markEntering = (node, id) => {
        if (state.renderedMessageIds.has(id)) return;
        state.renderedMessageIds.add(id);
        node.classList.add('msg-enter');
        node.style.setProperty('--enter-delay', `${Math.min(entering++, 6) * 45}ms`);
    };

    for (const m of c.messages) {
        if (m.role === 'user') {
            if (Array.isArray(m.attachments) && m.attachments.length) {
                const wrap = document.createElement('div');
                wrap.className = 'message-attachments';
                for (const att of m.attachments) wrap.appendChild(tabChipReadonly(att));
                els.messages.appendChild(wrap);
            }
            const node = document.createElement('div');
            node.className = 'msg-user';
            if ((m.text || '').length > 90) node.classList.add('long');
            node.dataset.messageId = m.id;
            const text = document.createElement('span');
            text.className = 'msg-text';
            text.textContent = m.text || '';
            node.appendChild(text);
            node.appendChild(copyMessageButton(() => m.text || ''));
            markEntering(node, m.id);
            els.messages.appendChild(node);
        } else {
            const node = document.createElement('div');
            node.className = 'msg-ai';
            node.dataset.messageId = m.id;

            // Meta line + body container
            const meta = document.createElement('button');
            meta.type = 'button';
            meta.className = 'meta-line';
            meta.innerHTML = '<span class="chev"><svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span><span class="meta-label"></span>';
            meta.querySelector('.meta-label').textContent = metaLabelFor(m);
            node.appendChild(meta);

            const body = document.createElement('div');
            body.className = 'body';
            if (!m.text && state.activeTaskId === m.id) {
                body.appendChild(typingDots());
            } else {
                body.innerHTML = renderMarkdown(m.text || '');
            }
            node.appendChild(body);
            node.appendChild(copyMessageButton(() => m.text || ''));
            node.classList.toggle('streaming', state.activeTaskId === m.id && !!m.text);
            markEntering(node, m.id);

            els.messages.appendChild(node);
        }
    }
    els.messages.scrollTop = els.messages.scrollHeight;
    updateQuickActionsVisibility();
}

/** `source` is the text, or a function returning it for a reply that is
 *  still streaming when the button is made. */
function copyMessageButton(source) {
    const textOf = typeof source === 'function' ? source : () => source;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'msg-copy';
    button.title = i18n().copyMessage || 'Copy message';
    button.setAttribute('aria-label', i18n().copyMessage || 'Copy message');
    button.disabled = !textOf();
    button.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="8" y="8" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    button.addEventListener('click', async (event) => {
        event.stopPropagation();
        const ok = await copyText(textOf());
        showToast(ok ? (i18n().copiedMessage || 'Copied') : (i18n().copyFailed || 'Unable to copy'));
    });
    return button;
}

async function copyText(text) {
    if (!text) return false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (_) {}

    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        textarea.remove();
        return copied;
    } catch (_) {
        return false;
    }
}

function tabChipReadonly(attachment) {
    const chip = document.createElement('span');
    chip.className = 'tab-chip';
    chip.style.cursor = 'default';

    const fav = document.createElement('span');
    fav.className = 'cfav';
    applyFavicon(fav, attachment);
    chip.appendChild(fav);

    const txt = document.createElement('span');
    txt.className = 'ctxt';
    const name = document.createElement('span');
    name.className = 'cname';
    name.textContent = attachment.title || 'Current page';
    txt.appendChild(name);
    if (attachment.subtitle) {
        const url = document.createElement('span');
        url.className = 'curl';
        url.textContent = attachment.subtitle;
        txt.appendChild(url);
    }
    chip.appendChild(txt);
    return chip;
}

function typingDots() {
    const wrap = document.createElement('span');
    wrap.className = 'typing';
    wrap.innerHTML = '<span></span><span></span><span></span>';
    return wrap;
}

function metaLabelFor(m) {
    const suffix = m.model ? ` · ${m.model}` : '';
    if (state.activeTaskId === m.id && !m.text) return i18n().thinking + suffix;
    const seconds = m.thoughtSeconds || 0;
    if (seconds >= 2) return i18n().thoughtFor.replace('{n}', seconds) + suffix;
    return i18n().justThought + suffix;
}

// ── Actions ───────────────────────────────────────────────
async function onNewChat() {
    unsubscribeStream();
    state.activeTaskId = null;
    const convo = makeNewConversation();
    state.conversations.unshift(convo);
    state.selectedId = convo.id;
    await bindSelectedConversationToCurrentTab();
    closeAllOverlays();
    render();
    els.composer.focus();
}

async function onDelete(id, node) {
    if (node) {
        node.classList.add('removing');
        await waitForMotion(170);
    }
    state.conversations = state.conversations.filter(c => c.id !== id);
    for (const [key, conversationId] of Object.entries(state.tabConversations || {})) {
        if (conversationId === id) delete state.tabConversations[key];
    }
    if (state.selectedId === id) {
        if (state.conversations.length === 0) state.conversations = [makeNewConversation()];
        state.selectedId = state.conversations[0].id;
        await bindSelectedConversationToCurrentTab();
        unsubscribeStream();
        state.activeTaskId = null;
    }
    await saveTabConversationMap();
    await persistConversations();
    render();
}

async function clearConversationHistory() {
    if (!confirm(i18n().clearConfirm)) return;
    unsubscribeStream();
    state.activeTaskId = null;
    state.thinkStarts.clear();
    state.conversations = [makeNewConversation()];
    state.selectedId = state.conversations[0].id;
    state.tabConversations = {};
    await bindSelectedConversationToCurrentTab();
    await persistConversations();
    closeAllOverlays();
    render();
    els.composer.focus();
}

async function onSend() {
    let text = els.composer.value.trim();
    if (!text && state.pageAttachments.some(att => att.kind === 'screenshot')) {
        text = i18n().screenshotDefaultPrompt;
    } else if (!text && state.pageAttachments.some(att => att.kind === 'image' || att.kind === 'file')) {
        text = i18n().fileDefaultPrompt;
    }
    if (!text) return;
    const convo = currentConversation();
    if (!convo) return;

    // Every reply comes from the on-device model — if it can't run, say why
    // rather than starting a generation that is certain to fail.
    if (!usesCloudModel() && !state.onDevice.checked) await refreshOnDeviceStatus();
    if (!canGenerateNow()) {
        promptForOnDeviceModel();
        return;
    }

    const runtimeAttachments = state.pageAttachments.map(att => ({ ...att }));

    const userMessage = {
        id: uuid(),
        role: 'user',
        text,
        createdAt: nowISO(),
        attachments: state.pageAttachments.map(persistableAttachment),
    };
    const placeholder = {
        id: uuid(),
        role: 'assistant',
        text: '',
        createdAt: nowISO(),
        attachments: [],
        thoughtSeconds: 0,
        model: activeModel(state.modelSettings).model.label,
        // Persisted with the conversation: if the panel closes before the
        // reply lands, the next panel knows to wait for it.
        pending: true,
    };

    convo.messages.push(userMessage);
    convo.messages.push(placeholder);
    convo.updatedAt = nowISO();

    state.thinkStarts.set(placeholder.id, Date.now());
    // Mark the placeholder as the active task before rendering so the assistant
    // bubble shows the "generating…" animation (typing dots + label) right away,
    // including for Safari's non-streaming on-device path.
    state.activeTaskId = placeholder.id;
    els.composer.value = '';
    await resetInputAttachmentsAfterSend();
    autosizeComposer();
    updateSendIcon();
    render();
    await persistConversations();

    // Generate the reply (availability is guaranteed by the gate above).
    await startStreaming(convo, placeholder.id, text, runtimeAttachments);
}

function persistableAttachment(attachment) {
    const copy = { ...attachment };
    if (copy.dataUrl) {
        copy.hasData = true;
        delete copy.dataUrl;
    }
    return copy;
}

function promptWithAttachmentContext(text, attachments, options = {}) {
    const pages = (attachments || []).filter(att => att.kind === 'page');
    const files = (attachments || []).filter(att => att.kind === 'file' || att.kind === 'image' || att.kind === 'screenshot');
    if (!pages.length && !files.length) return text;

    // The on-device model has a small context window.
    const transcriptLimit = options.transcriptLimit || 12000;

    const blocks = [];
    if (pages.length) {
        blocks.push(pages.map(page => [
            page.isPrevious ? 'Previous page context:' : 'Current page context:',
            `Title: ${page.title || 'Untitled page'}`,
            page.url ? `URL: ${page.url}` : '',
            page.subtitle ? `Site: ${page.subtitle}` : '',
            page.selection ? `Selected text: ${page.selection}` : '',
            // For videos the transcript is the real content — the page excerpt
            // is mostly player UI and comments, so prefer the transcript.
            page.transcript
                ? `Video transcript: ${page.transcript.slice(0, transcriptLimit)}`
                : (page.excerpt ? `Page excerpt: ${page.excerpt}` : ''),
        ].filter(Boolean).join('\n')).join('\n\n'));
    }
    if (files.length) {
        blocks.push('Attached files:\n' + files.map(file => [
            `Name: ${file.title || 'File'}`,
            file.mimeType ? `MIME type: ${file.mimeType}` : '',
            file.subtitle ? `Size: ${file.subtitle}` : '',
            file.kind ? `Kind: ${file.kind}` : '',
        ].filter(Boolean).join('\n')).join('\n\n'));
    }

    return `${blocks.join('\n\n')}\n\nUser request:\n${text}`;
}

async function updateConversationTitle(convo, options = {}) {
    const fallback = fallbackTitleForConversation(convo);
    if (options.allowAI === false || !canGenerateNow()) {
        convo.title = fallback;
        return;
    }

    try {
        const generated = await generateConversationTitle(convo);
        convo.title = normalizeGeneratedTitle(generated) || fallback;
    } catch (err) {
        console.warn('[Holan popup] conversation title generation failed', err);
        convo.title = fallback;
    }
}

function fallbackTitleForConversation(convo) {
    const messages = (convo?.messages || []).filter(message => message.role === 'user');
    const pageTitle = firstPageAttachmentTitle(messages);
    const textTitles = messages
        .map(message => titleCandidateFromText(message.text || ''))
        .filter(Boolean);

    if (pageTitle && (!textTitles.length || textTitles.every(isGenericPagePrompt))) {
        return truncateTitle(pageTitle);
    }

    const parts = [];
    for (const title of textTitles) {
        if (!parts.some(existing => existing.toLowerCase() === title.toLowerCase())) {
            parts.push(title);
        }
        if (parts.length >= 2) break;
    }

    if (parts.length) return truncateTitle(parts.join(' · '));
    if (pageTitle) return truncateTitle(pageTitle);
    return 'New conversation';
}

function firstPageAttachmentTitle(messages) {
    for (const message of messages) {
        const page = (message.attachments || []).find(att => att.kind === 'page' && att.title);
        if (page?.title) return page.title;
    }
    return '';
}

function titleCandidateFromText(text) {
    const cleaned = String(text || '')
        .replace(/\s+/g, ' ')
        .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
        .trim();
    if (!cleaned) return '';

    const sentence = cleaned.match(/[^.!?]+[.!?]?/)?.[0] || cleaned;
    return truncateTitle(sentence.replace(/[.!?]+$/, '').trim());
}

function isGenericPagePrompt(text) {
    const normalized = String(text || '').toLowerCase();
    return [
        'summarize this page',
        'résume cette page',
        'analyze this page',
        'analyse cette page',
        'explain this page',
        'explique cette page',
        'translate this selected text',
        'traduis ce texte sélectionné',
    ].some(prefix => normalized.startsWith(prefix));
}

// Whether the on-device model can produce a real reply right now.
function canGenerateNow() {
    const { provider, key } = activeModel(state.modelSettings);
    return provider.cloud ? !!key : !!state.onDevice.available;
}

// Short one-shot generation (conversation titles, archive summaries). Safari
// asks its in-bundle handler directly; Chrome and Firefox go through the
// background, which owns the stdio native host.
async function generateText(systemText, prompt) {
    if (HAS_SAFARI_BRIDGE && !usesCloudModel()) {
        const res = await sendNative({
            type: 'generate',
            system: systemText,
            language: state.prefs.language,
            prompt,
            history: [],
        });
        if (!res || res.ok !== true) {
            throw new Error(res?.reason || res?.error || 'Generation failed');
        }
        return res.text || '';
    }

    const res = await sendToBackground({
        type: 'generateOnce',
        system: systemText,
        prompt,
        language: state.prefs.language,
        maxTokens: 120,
    });
    if (!res?.ok) throw new Error(res?.error || 'on-device generation failed');
    return res.text || '';
}

async function generateConversationTitle(convo) {
    const langName = LANGUAGES.find(([c]) => c === state.prefs.language)?.[1] || 'English';
    const systemText = `You name chat conversations. Always respond in ${langName}. Return only one concise title, no quotes, no Markdown, no punctuation at the end, maximum 6 words.`;
    const prompt = [
        'Create a useful title for this conversation based on the whole exchange, not only the first user message.',
        'Prefer the main topic or task. Do not use generic titles like "New conversation".',
        '',
        conversationTitleTranscript(convo),
    ].join('\n');

    return await generateText(systemText, prompt);
}

function conversationTitleTranscript(convo) {
    return (convo?.messages || [])
        .filter(message => (message.role === 'user' || message.role === 'assistant') && (message.text || (message.attachments || []).length))
        .slice(-8)
        .map(message => {
            const role = message.role === 'assistant' ? 'Assistant' : 'User';
            const attachments = (message.attachments || [])
                .map(attachment => attachment.title || attachment.subtitle || attachment.kind)
                .filter(Boolean)
                .join(', ');
            const text = truncateText(String(message.text || '').replace(/\s+/g, ' ').trim(), 700);
            return `${role}: ${[text, attachments ? `Attachments: ${attachments}` : ''].filter(Boolean).join(' | ')}`;
        })
        .join('\n');
}

function normalizeGeneratedTitle(text) {
    const cleaned = String(text || '')
        .replace(/[\r\n]+/g, ' ')
        .replace(/^[-*\u2022\s]+/, '')
        .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
        .replace(/[.!?。！？]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    return truncateTitle(cleaned);
}

function truncateTitle(text) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (cleaned.length <= 62) return cleaned;
    const clipped = cleaned.slice(0, 61);
    const boundary = Math.max(clipped.lastIndexOf(' '), clipped.lastIndexOf(','));
    return `${clipped.slice(0, boundary > 24 ? boundary : clipped.length).trim()}…`;
}

// ── Streaming ─────────────────────────────────────────────
function buildGenerationRequest(convo, prompt, attachments = []) {
    const langName = LANGUAGES.find(([c]) => c === state.prefs.language)?.[1] || 'English';
    const systemText = `You are Holan, a helpful AI assistant. Answer the user's request directly and concisely. Do not introduce yourself, state your name, or mention who created or developed you unless the user explicitly asks, and never begin a reply with phrases like "I am Holan" or "As an AI". You MUST always respond in ${langName} regardless of the input language. Use Markdown when helpful, but write in natural prose: never format your entire answer as JSON or wrap it in a code block unless the user explicitly asks for that format. If the provided page or document context lacks the information you need, say briefly what is missing and ask for it once instead of repeating a disclaimer.`;

    // The on-device model is text-only: binary attachments (images, PDFs) cannot
    // be sent. `promptWithAttachmentContext` already folds page text, selections
    // and file metadata into the prompt, which is what the model actually sees.
    const prior = convo.messages.slice(0, -2)
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .slice(-20)
        .map(m => ({ role: m.role, text: m.text }));

    return {
        system: systemText,
        language: state.prefs.language,
        // Safari keeps video transcripts short for the on-device model's small
        // window; the stdio-host builds send the default 12000 characters.
        prompt: promptWithAttachmentContext(prompt, attachments,
            HAS_SAFARI_BRIDGE && !usesCloudModel() ? { transcriptLimit: 3500 } : {}),
        history: prior,
    };
}

function mimeTypeFromDataUrl(dataUrl) {
    return /^data:([^;,]+)[;,]/i.exec(dataUrl)?.[1] || '';
}

async function startStreaming(convo, messageId, prompt, attachments = []) {
    // Cloud providers stream from the background on every browser, so the
    // reply survives the Safari popup closing too.
    if (HAS_SAFARI_BRIDGE && !usesCloudModel()) {
        state.activeTaskId = messageId;
        // Safari: Foundation Models generation runs through the native handler
        // straight from the popup — the background can't reach the native host
        // reliably, and routing through it fails with a generic "Generation failed".
        await generateOnDevice(convo, messageId, prompt, attachments);
        return;
    }

    const request = buildGenerationRequest(convo, prompt, attachments);
    const taskId = uuid();
    state.activeTaskId = messageId;
    // Lets a click on the "response ready" notification reopen this window's panel.
    const windowId = (await activeBrowserTab())?.windowId;

    const started = await sendToBackground({
        type: 'startGeneration',
        taskId,
        conversationId: convo.id,
        messageId,
        windowId,
        request,
    });

    if (started?.ok) {
        subscribeStream(taskId);
        return;
    }

    // The background holds the only native port, so there is no in-panel
    // fallback to fall back to — surface why it could not start.
    showError(messageId, started?.error || 'Could not reach the on-device model.');
}

// Safari: one-shot on-device generation routed straight to the native
// Foundation Models handler. Native messaging is request/response, so the full
// reply arrives at once.
async function generateOnDevice(convo, messageId, prompt, attachments = []) {
    try {
        const request = buildGenerationRequest(convo, prompt, attachments);
        // The ids let the Swift handler save the reply and notify on its own
        // when the popup closes mid-generation (it does whenever the user
        // clicks back into the page) and this script dies with it.
        const res = await sendNative({
            type: 'generate',
            ...request,
            conversationId: convo.id,
            messageId,
            notificationTitle: i18n().replyReadyTitle || 'Holan',
        });
        // Still open, so the reply shows up here: drop the notification the
        // handler queued for the popup-closed case.
        sendNative({ type: 'cancelReplyNotification', messageId });
        if (res === null) {
            showError(messageId, "Couldn't reach the Holan app. Rebuild it and re-enable the extension in Safari Settings.");
        } else if (res.ok) {
            const text = res.text || '(empty response)';
            await revealProgressively(messageId, text);
        } else if (res.error === 'unknown type generate') {
            showError(messageId, 'The Holan app is out of date. Rebuild and relaunch it, then re-enable the extension in Safari.');
        } else {
            showError(messageId, res.reason || res.error || 'Generation failed');
        }
    } catch (err) {
        showError(messageId, err?.message || String(err));
    }
}

// The Safari bridge returns the whole reply at once, so we reveal it
// character-by-character to mimic a streamed response. The reveal targets a
// fixed total duration so long answers don't crawl. Aborts cleanly if the
// message stops being the active task (e.g. the user sends something new).
function revealProgressively(messageId, text) {
    return new Promise((resolve) => {
        const total = text.length;
        const TICK_MS = 16;
        const TARGET_MS = 1800;
        const perTick = Math.max(2, Math.ceil(total / (TARGET_MS / TICK_MS)));
        let shown = 0;

        const step = () => {
            // Stop if a newer task took over; show the full text and finish.
            if (state.activeTaskId !== messageId) {
                finishStream(messageId, text);
                resolve();
                return;
            }
            shown = Math.min(total, shown + perTick);
            if (shown < total) {
                updateAssistantText(messageId, text.slice(0, shown));
                setTimeout(step, TICK_MS);
            } else {
                finishStream(messageId, text);
                resolve();
            }
        };
        step();
    });
}


function unsubscribeStream() {
    if (state.activePort) {
        try { state.activePort.disconnect(); } catch (_) {}
        state.activePort = null;
    }
}

function subscribeStream(taskId) {
    if (!api?.runtime?.connect) return;
    unsubscribeStream();
    const port = api.runtime.connect({ name: `subscribe:${taskId}` });
    state.activePort = port;

    port.onMessage.addListener((msg) => {
        if (!msg || msg.taskId !== taskId) return;
        if (msg.type === 'snapshot' || msg.type === 'chunk') {
            updateAssistantText(msg.messageId || taskId, msg.accumulated || '');
            if (msg.type === 'snapshot' && msg.status === 'done') {
                finishStream(msg.messageId || taskId, msg.accumulated || '');
            } else if (msg.type === 'snapshot' && msg.status === 'error') {
                showError(msg.messageId || taskId, msg.error || 'Generation failed');
            }
        } else if (msg.type === 'done') {
            finishStream(msg.messageId || taskId, msg.accumulated || '');
        } else if (msg.type === 'error') {
            showError(msg.messageId || taskId, msg.error || 'Generation failed');
        } else if (msg.type === 'unknown') {
            state.activeTaskId = null;
            render();
        }
    });
    port.onDisconnect.addListener(() => {
        if (state.activePort === port) state.activePort = null;
    });
}

// Resolve the conversation that actually owns a streamed message, regardless of
// which conversation is currently selected. Switching conversations mid-reply
// changes `state.selectedId`, so relying on `currentConversation()` here would
// route the reply (or its persistence) to the wrong conversation and lose it.
function conversationOwning(messageId) {
    return state.conversations.find(c =>
        (c.messages || []).some(m => m.id === messageId)
    ) || currentConversation();
}

// Streaming chunks arrive many times a second; re-rendering the Markdown for
// each one is what made long replies stutter. Store the text right away and
// paint at most once per frame.
const pendingTextPaints = new Set();
let textPaintFrame = 0;

function isNearBottom(el, slack = 80) {
    return el.scrollHeight - el.scrollTop - el.clientHeight < slack;
}

function updateAssistantText(messageId, text) {
    const convo = conversationOwning(messageId);
    if (!convo) return;
    const msg = convo.messages.find(m => m.id === messageId);
    if (!msg) return;
    msg.text = text;
    pendingTextPaints.add(messageId);
    if (!textPaintFrame) textPaintFrame = requestAnimationFrame(paintPendingTexts);
}

function paintPendingTexts() {
    textPaintFrame = 0;
    // Follow the reply only if the user hasn't scrolled up to read.
    const follow = isNearBottom(els.messages);
    for (const messageId of pendingTextPaints) {
        const msg = conversationOwning(messageId)?.messages.find(m => m.id === messageId);
        const node = els.messages.querySelector(`[data-message-id="${messageId}"]`);
        if (!msg || !node) continue;
        const body = node.querySelector('.body');
        if (body) {
            if (!msg.text) {
                body.innerHTML = '';
                body.appendChild(typingDots());
            } else {
                body.innerHTML = renderMarkdown(msg.text);
            }
        }
        node.classList.toggle('streaming', state.activeTaskId === messageId && !!msg.text);
        const copy = node.querySelector('.msg-copy');
        if (copy) copy.disabled = !msg.text;
        const label = node.querySelector('.meta-label');
        if (label) label.textContent = metaLabelFor(msg);
    }
    pendingTextPaints.clear();
    if (follow) els.messages.scrollTop = els.messages.scrollHeight;
}

async function finishStream(messageId, finalText) {
    const convo = conversationOwning(messageId);
    const msg = convo?.messages.find(m => m.id === messageId);
    const start = state.thinkStarts.get(messageId);
    if (msg && start) {
        msg.thoughtSeconds = Math.max(1, Math.round((Date.now() - start) / 1000));
        state.thinkStarts.delete(messageId);
    }
    updateAssistantText(messageId, finalText);
    if (msg) delete msg.pending;
    if (state.activeTaskId === messageId) {
        state.activeTaskId = null;
        unsubscribeStream();
    }
    if (convo) {
        noteReplyElsewhere(convo);
        convo.updatedAt = nowISO();
        await updateConversationTitle(convo);
        await persistConversations();
        renderConversationList();
    }
    // Re-render so the meta-line label updates to the final "thought for…" text
    const node = els.messages.querySelector(`[data-message-id="${messageId}"]`);
    if (node && msg) {
        const label = node.querySelector('.meta-label');
        if (label) label.textContent = metaLabelFor(msg);
    }
}

async function showError(messageId, errorText) {
    const convo = conversationOwning(messageId);
    if (!convo) return;
    const msg = convo.messages.find(m => m.id === messageId);
    if (!msg) return;
    msg.text = `Error: ${errorText}`;
    delete msg.pending;
    convo.updatedAt = nowISO();
    const node = els.messages.querySelector(`[data-message-id="${messageId}"]`);
    if (node) {
        const body = node.querySelector('.body');
        if (body) body.textContent = msg.text;
        node.classList.add('error');
    }
    if (state.activeTaskId === messageId) {
        state.activeTaskId = null;
        unsubscribeStream();
    }
    noteReplyElsewhere(convo);
    await persistConversations();
    renderConversationList();
}

async function refreshConversationsFromDisk() {
    const res = await sendNative({ type: 'getConversations' });
    if (Array.isArray(res?.conversations)) {
        state.conversations = res.conversations
            .filter(convo => convo.folder !== 'archived')
            .filter(hasMeaningfulConversation)
            .sort((a, b) =>
                new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
            );
        await localSet(LOCAL_CONVERSATIONS_KEY, state.conversations);
    }
}

async function maybeResumeStream() {
    const convo = currentConversation();
    if (!convo) return;
    // Safari has no background task to reattach to: watchPendingReplies()
    // waits for the Swift handler to save the reply; just show it as running.
    if (HAS_SAFARI_BRIDGE) {
        const running = convo.messages.find(m => m.role === 'assistant' && m.pending);
        if (running) {
            state.activeTaskId = running.id;
            renderMessages();
        }
        return;
    }
    const resp = await sendToBackground({
        type: 'getActiveTaskForConversation',
        conversationId: convo.id,
    });
    if (resp?.ok && resp.taskId) {
        state.activeTaskId = resp.messageId;
        if (resp.accumulated) updateAssistantText(resp.messageId, resp.accumulated);
        if (resp.status === 'streaming') {
            subscribeStream(resp.taskId);
        } else if (resp.status === 'done') {
            finishStream(resp.messageId, resp.accumulated || '');
        } else if (resp.status === 'error') {
            showError(resp.messageId, resp.error || 'Generation failed');
        }
    }
}

// ── Replies that finish while the panel is closed or elsewhere ──
//  A reply keeps generating when the panel closes (the background owns it on
//  Chrome/Firefox, the Swift handler on Safari) and is saved into the
//  conversation with `unreadReply` set. These helpers pick that up.

const PENDING_REPLY_TIMEOUT_MS = 5 * 60 * 1000;
const PENDING_REPLY_POLL_MS = 1500;

function findMessage(messageId) {
    for (const convo of state.conversations) {
        const msg = (convo.messages || []).find(m => m.id === messageId);
        if (msg) return { convo, msg };
    }
    return null;
}

/** Flags a reply that landed in a conversation the user is not looking at. */
function noteReplyElsewhere(convo) {
    if (convo.id === state.selectedId) {
        delete convo.unreadReply;
        return;
    }
    convo.unreadReply = true;
    const template = i18n().replyReadyIn || 'Response ready: {title}';
    showToast(template.replace('{title}', convo.title || 'Holan'), { duration: 3500 });
}

/** Opens the panel on a reply that finished while it was closed. */
async function selectUnreadReplyConversation() {
    const unread = state.conversations
        .filter(c => c.unreadReply)
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))[0];
    if (!unread) return;
    state.selectedId = unread.id;
    delete unread.unreadReply;
    await persistConversations();
}

/**
 * Settles the placeholders this panel found still pending when it opened:
 * replies started by an earlier panel that are still running, finished after
 * this panel loaded, or were lost (browser restart, extension reload).
 */
async function watchPendingReplies() {
    const isStale = msg => Date.now() - new Date(msg.createdAt || 0) > PENDING_REPLY_TIMEOUT_MS;
    const interrupted = () => i18n().replyInterrupted || 'The response was interrupted. Send your message again.';
    const waiting = new Set();
    for (const convo of state.conversations) {
        for (const msg of convo.messages || []) {
            if (msg.role === 'assistant' && msg.pending) waiting.add(msg.id);
        }
    }
    if (!waiting.size) return;

    if (!HAS_SAFARI_BRIDGE) {
        // The background either still runs the task (it announces the end
        // through `generationFinished`) or has lost it.
        for (const messageId of waiting) {
            const found = findMessage(messageId);
            if (!found) continue;
            const resp = await sendToBackground({
                type: 'getActiveTaskForConversation',
                conversationId: found.convo.id,
            });
            if (resp?.ok && resp.messageId === messageId) {
                if (resp.status === 'done') finishStream(messageId, resp.accumulated || '');
                else if (resp.status === 'error') showError(messageId, resp.error || 'Generation failed');
                else if (found.convo.id === state.selectedId) state.activeTaskId = messageId;
                continue;
            }
            if (found.msg.pending) showError(messageId, interrupted());
        }
        render();
        return;
    }

    // Safari: the Swift handler writes the reply into the shared store when it
    // is done. Show the current one as in progress and poll the store.
    // (maybeResumeStream() already shows the current one as running.)
    for (const messageId of waiting) {
        const createdAt = findMessage(messageId)?.msg.createdAt;
        state.thinkStarts.set(messageId, new Date(createdAt || Date.now()).getTime());
    }

    while (waiting.size) {
        await new Promise(resolve => setTimeout(resolve, PENDING_REPLY_POLL_MS));
        const res = await sendNative({ type: 'getConversations' });
        const stored = Array.isArray(res?.conversations) ? res.conversations : [];
        for (const messageId of [...waiting]) {
            const found = findMessage(messageId);
            if (!found?.msg.pending) { waiting.delete(messageId); continue; }
            const saved = stored
                .find(c => c.id === found.convo.id)?.messages
                ?.find(m => m.id === messageId);
            if (saved && !saved.pending && saved.text) {
                waiting.delete(messageId);
                await finishStream(messageId, saved.text);
            } else if (isStale(found.msg)) {
                waiting.delete(messageId);
                await showError(messageId, interrupted());
            }
        }
    }
}

// Chrome/Firefox: the background announces every finished reply, so one that
// belongs to a conversation this panel is not streaming still lands here
// instead of being overwritten by the empty placeholder on the next save.
api?.runtime?.onMessage?.addListener((msg) => {
    if (msg?.type !== 'generationFinished') return;
    // The subscribed port delivers its own task.
    if (state.activePort && state.activeTaskId === msg.messageId) return;
    const found = findMessage(msg.messageId);
    if (!found?.msg.pending) return;
    if (msg.error) showError(msg.messageId, msg.error);
    else finishStream(msg.messageId, msg.text || '');
});
