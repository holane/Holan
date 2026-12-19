// ══════════════════════════════════════════════════════════
//  Holane — popup chat (Dia-inspired)
//
//  The Safari toolbar popup (manifest `action.default_popup`).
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

// Safari's `browser` namespace is promise-based.
const api = (typeof browser !== 'undefined') ? browser
          : (typeof chrome  !== 'undefined') ? chrome
          : null;

// Safari ignores the id and always routes to the containing app's extension,
// but the argument is still required: called with the message alone, the call
// fails and every reply reads as "unavailable".
const SAFARI_APP_ID = 'com.davidamz.Holan';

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
    en: { placeholder: 'Ask Holane…', askPage: 'Ask a question about this page…', askAnother: 'Ask another question…',
          emptyTitle: 'Ask with the full picture', emptySub: 'Before you chat, Holane can gather every related tab you have open, so it has all the context.',
          gatherContext: 'Gather full context for me', gatheringContext: 'Gathering context…', skipContext: 'No thanks, ask about this page only',
          sourcesCount: '{n} sources', sourceCount: '1 source', captureLabel: 'Capture',
          readingAttachments: 'Reading {n} attachments', readingAttachment: 'Reading 1 attachment', readingSources: 'Reading {n} sources',
          tryAsking: 'Try asking:', seeAll: 'See all', showLess: 'Show less',
          contextFallback: 'Some extra context: you have {n} related tabs open, including {list}. Holane reads all of them before answering, so you can ask across every source at once.',
          contextSuggestSummary: 'Summarize what these {n} sources cover', contextSuggestCompare: 'Compare {a} and {b}', contextSuggestCommon: 'What do these sources agree and disagree on?',
          attachFiles: 'Attach files', mentionTab: 'Add a tab', addMenu: 'Add', menu: 'Menu', close: 'Close', newConversation: 'New conversation',
          send: 'Send', stop: 'Stop', stopped: 'Stopped', editMessage: 'Edit', noTabsToGather: 'No other tabs to gather in this window',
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
          replyReadyTitle: 'Holane — Response ready', replyReadyIn: 'Response ready: {title}', replyInterrupted: 'The response was interrupted. Send your message again.',
          screenshotTitle: 'Screenshot', screenshotDefaultPrompt: 'Analyze the attached screenshot.',
          fileDefaultPrompt: 'Analyze the attached file.',
          explainSelectionPrompt: 'Explain this selected text clearly and concisely.',
          summaryPagePrompt: 'Summarize this page clearly and concisely.',
          analyzePagePrompt: 'Analyze this page: key points, structure, arguments, and implications.',
          translateSelectionPrompt: 'Translate this selected text into my selected response language.',
          readableSnapshot: 'Readable snapshot',
          general: 'General', model: 'Model', data: 'Data',
          assistant: 'Assistant',
          modelHint: 'Replies run on-device with Apple Intelligence. No API key needed; nothing leaves your device.',
          bridgeConnected: 'Connected', bridgeNotConnected: 'Apple Intelligence unavailable — replies are simulated',
          bridgeReconnecting: 'Reconnecting to Apple Intelligence…',
          bridgeLost: "Lost the connection to Apple Intelligence. Holane keeps trying: send your message again in a moment.",
          exportData: 'Export data', importData: 'Import data',
          importedData: 'Data imported', importFailed: 'Unable to import this file',
          clearConversations: 'Clear conversations',
          clearConversationsHint: 'Removes local conversations. Archives stay available unless deleted from Archives.',
          clearConfirm: 'Clear all conversations?',
          welcomeTitle: 'Welcome to Holane', welcomeSub: 'Pick your language and model to get started.',
          getStarted: 'Get started', needOnDevice: 'Holane needs Apple Intelligence to reply.',
          quickActionsSection: 'Quick actions',
          quickActionsHint: 'Your actions show up in the composer’s + menu and in the right-click menu on any page.',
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
    fr: { placeholder: 'Demande à Holane…', askPage: 'Une question sur cette page…', askAnother: 'Pose une autre question…',
          emptyTitle: 'Demande avec une vue d’ensemble', emptySub: 'Avant de discuter, Holane peut rassembler tous les onglets liés que tu as ouverts, pour avoir tout le contexte.',
          gatherContext: 'Rassemble tout le contexte', gatheringContext: 'Rassemblement du contexte…', skipContext: 'Non merci, seulement cette page',
          sourcesCount: '{n} sources', sourceCount: '1 source', captureLabel: 'Capture',
          readingAttachments: 'Lecture de {n} pièces jointes', readingAttachment: 'Lecture d’une pièce jointe', readingSources: 'Lecture de {n} sources',
          tryAsking: 'Essaie de demander :', seeAll: 'Tout voir', showLess: 'Réduire',
          contextFallback: 'Un peu de contexte : tu as {n} onglets liés ouverts, dont {list}. Holane les lit tous avant de répondre, tu peux donc poser une question sur toutes les sources à la fois.',
          contextSuggestSummary: 'Résume ce que couvrent ces {n} sources', contextSuggestCompare: 'Compare {a} et {b}', contextSuggestCommon: 'Sur quoi ces sources sont-elles d’accord ou non ?',
          attachFiles: 'Joindre des fichiers', mentionTab: 'Ajouter un onglet', addMenu: 'Ajouter', menu: 'Menu', close: 'Fermer', newConversation: 'Nouvelle conversation',
          send: 'Envoyer', stop: 'Arrêter', stopped: 'Arrêté', editMessage: 'Modifier', noTabsToGather: 'Aucun autre onglet à rassembler dans cette fenêtre',
          browseSkills: 'Browse Skills', skillsTagline: 'Rendez les tâches complexes simples et répétables.',
          conversations: 'Conversations', archives: 'Archives', settings: 'Réglages', back: 'Retour', done: 'OK',
          tabs: 'Onglets', noTabs: 'Aucun onglet trouvé', noConversations: 'Aucune conversation enregistrée', noConversationResults: 'Aucune conversation trouvée',
          noArchives: 'Aucune page archivée', noArchiveResults: 'Aucune archive trouvée', searchConversations: 'Rechercher dans les conversations', searchArchives: 'Rechercher dans les archives', openArchive: 'Ouvrir',
          archivePage: 'Archiver la page', archivedPage: 'Page archivée', alreadyArchived: 'Déjà archivée', archiveFailed: "Impossible d'archiver cette page",
          compactView: 'Vue compacte',
          favoriteConversation: 'Ajouter aux favoris', unfavoriteConversation: 'Retirer des favoris',
          archiveSaving: 'Archivage', favoriteArchive: 'Ajouter aux favoris', unfavoriteArchive: 'Retirer des favoris', editArchiveTags: 'Modifier les tags', archiveTagsPrompt: 'Tags séparés par des virgules', deleteArchive: 'Supprimer', deleteSelectedArchives: 'Supprimer la sélection',
          copyMessage: 'Copier le message', copiedMessage: 'Copié', copyFailed: 'Impossible de copier',
          language: 'Langue', theme: 'Thème',
          themeSystem: 'Système', themeDark: 'Sombre', themeLight: 'Clair',
          modelLabel: 'Modèle', apiKey: 'Clé d\'API', apiKeyFor: 'Clé d\'API {provider}', getApiKey: 'Obtenir une clé', saveKey: 'Enregistrer', removeKey: 'Supprimer',
          showKey: 'Afficher la clé', hideKey: 'Masquer la clé', checkingKey: 'Vérification de la clé…', keyValid: 'Clé valide · {n} modèles disponibles',
          keyAdded: 'Clé ajoutée', noKey: 'Clé requise', keyRejected: 'Clé invalide', onDeviceProvider: 'Sur l\'appareil', addKeyFor: 'Ajouter une clé {provider}…',
          apiKeyNote: 'Enregistrée uniquement dans ce navigateur et envoyée uniquement à {provider}. L\'utilisation est facturée sur ton compte {provider}.',
          keyMissingFor: '{provider} · clé d\'API manquante', needApiKey: 'Ajoute ta clé d\'API {provider} pour utiliser ce modèle.',
          chooseModel: 'Choisir un modèle',
          replyReadyTitle: 'Holane — Réponse prête', replyReadyIn: 'Réponse prête : {title}', replyInterrupted: 'La réponse a été interrompue. Renvoie ton message.',
          thinking: 'Réflexion…', thoughtFor: 'A réfléchi pendant {n} secondes', justThought: 'A réfléchi un instant',
          screenshotTitle: "Capture d'écran", screenshotDefaultPrompt: "Analyse la capture d'écran jointe.",
          fileDefaultPrompt: 'Analyse le fichier joint.',
          explainSelectionPrompt: 'Explique clairement et brièvement ce texte sélectionné.',
          summaryPagePrompt: 'Résume cette page clairement et brièvement.',
          analyzePagePrompt: 'Analyse cette page : points clés, structure, arguments et implications.',
          translateSelectionPrompt: 'Traduis ce texte sélectionné dans ma langue de réponse.',
          readableSnapshot: 'Snapshot lisible',
          general: 'Général', model: 'Modèle', data: 'Données',
          assistant: 'Assistant',
          modelHint: 'Les réponses sont générées sur l\'appareil avec Apple Intelligence. Aucune clé API ; rien ne quitte votre appareil.',
          bridgeConnected: 'Connecté', bridgeNotConnected: 'Apple Intelligence indisponible — les réponses sont simulées',
          bridgeReconnecting: 'Reconnexion à Apple Intelligence…',
          bridgeLost: "Connexion à Apple Intelligence perdue. Holane se reconnecte tout seul : renvoie ton message dans un instant.",
          exportData: 'Exporter les données', importData: 'Importer les données',
          importedData: 'Données importées', importFailed: "Impossible d'importer ce fichier",
          clearConversations: 'Effacer les conversations',
          clearConversationsHint: "Supprime les conversations locales. Les archives restent disponibles sauf suppression depuis Archives.",
          clearConfirm: 'Effacer toutes les conversations ?',
          welcomeTitle: 'Bienvenue dans Holane', welcomeSub: 'Choisis ta langue et ton modèle pour commencer.',
          getStarted: 'Commencer', needOnDevice: "Holane a besoin d'Apple Intelligence pour répondre.",
          quickActionsSection: 'Actions rapides',
          quickActionsHint: 'Tes actions apparaissent dans le menu + du champ de saisie et dans le menu clic droit sur les pages.',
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
    // The host app keeps a provider in the shared prefs; Apple Intelligence
    // is the only one.
    provider: 'onDevice',
};

// ── State ─────────────────────────────────────────────────
// The archive button's original children, restored after a save finishes.
let archiveButtonDefaultNodes = [];

const state = {
    prefs: { ...DEFAULT_PREFS },
    // Filled by refreshOnDeviceStatus() or loadPrefs() (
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
    // Replies the user stopped: late results for these are dropped.
    stoppedIds: new Set(),
    // Background task id of the cloud reply being streamed (for Stop).
    activeCloudTaskId: null,
    // Conversations whose empty-state hero was dismissed ("No thanks").
    heroDismissed: new Set(),
    gathering: false,
    heroShot: null,
    // Suggested question previewed in the composer while a suggestion is hovered.
    ghostPreview: null,
    renderedChipIds: new Set(),
    renderedSuggestionIds: new Set(),
    renderedConversationId: null,
    renderedMessageIds: new Set(),
    // Provider, model per provider and API keys (providers.js, storage.local).
    modelSettings: normalizeModelSettings(null),
    // provider id -> { kind: 'pending'|'ok'|'error', text } for the key check line
    keyStatus: {},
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

// Safari suspends or relaunches the extension's native process whenever it
// likes, and the first message after that often fails. One failed call is not
// a lost connection, so every message is retried with a short backoff.
const NATIVE_RETRY_DELAYS_MS = [250, 700, 1500];
// A `generate` that fails this fast never reached the handler, so sending it
// again can't run the model twice.
const NATIVE_FAST_FAILURE_MS = 1500;

/** `meta.slowFailure` is set when a `generate` failed after the handler had
 *  time to start on it (so it may still be running). */
async function sendNative(message, meta = {}) {
    // The extension syncs through the native Swift host (App Group).
    if (!api?.runtime?.sendNativeMessage) return null;
    const delays = message?.type === 'generate' ? NATIVE_RETRY_DELAYS_MS.slice(0, 1) : NATIVE_RETRY_DELAYS_MS;
    for (let attempt = 0; ; attempt++) {
        const startedAt = Date.now();
        try {
            const res = await api.runtime.sendNativeMessage(SAFARI_APP_ID, message);
            if (res !== undefined && res !== null) return res;
        } catch (err) {
            console.warn(`[Holane popup] native bridge failed (attempt ${attempt + 1})`, err);
        }
        meta.slowFailure = message?.type === 'generate' && Date.now() - startedAt > NATIVE_FAST_FAILURE_MS;
        if (attempt >= delays.length || meta.slowFailure) return null;
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
    }
}

async function sendToBackground(message) {
    if (!api?.runtime?.sendMessage) return null;
    try {
        return await api.runtime.sendMessage(message);
    } catch (err) {
        console.warn('[Holane popup] background message failed', err);
        return null;
    }
}

async function localGet(key) {
    if (!api?.storage?.local?.get) return undefined;
    try {
        const result = await api.storage.local.get(key);
        return result?.[key];
    } catch (err) {
        console.warn('[Holane popup] local storage read failed', err);
        return undefined;
    }
}

async function localSet(key, value) {
    if (!api?.storage?.local?.set) return;
    try {
        await api.storage.local.set({ [key]: value });
    } catch (err) {
        console.warn('[Holane popup] local storage write failed', err);
    }
}

// ── DOM refs ──────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const els = {
    newChat:           $('new-chat'),
    archivePage:       $('archive-page'),
    archivesCount:     $('archives-count'),
    archivePageLabel:  $('archive-page-label'),
    closePopup:        $('close-popup'),
    panelMenuBtn:      $('panel-menu-btn'),
    panelMenu:         $('panel-menu'),
    heroStack:         $('hero-stack'),
    heroShot:          $('hero-shot'),
    heroFav:           $('hero-fav'),
    heroTitle:         $('hero-title'),
    heroHost:          $('hero-host'),
    heroSources:       $('hero-sources'),
    heroBadge:         $('hero-badge'),
    gatherContext:     $('gather-context'),
    skipContext:       $('skip-context'),
    inputCard:         $('input-card'),
    composerGhost:     $('composer-ghost'),
    plusMenu:          $('plus-menu'),
    plusAttach:        $('plus-attach'),
    plusMention:       $('plus-mention'),
    contextChips:      $('context-chips'),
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
    // The always-on "replies run on-device" note.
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
        archiveButtonDefaultNodes = [...(els.archivePage?.childNodes || [])].map(n => n.cloneNode(true));
        populateSettings();
        wireEvents();
        await loadModelSettings();
        await loadPrefs();
        await loadCustomActions();
        await loadArchives();
        await loadConversations();
        await migrateLegacyArchivedConversations();
        await selectConversationForCurrentTab();
        await selectUnreadReplyConversation();
        applyTheme();
        await attachCurrentPage({ silent: true });
        restoreConversationContext();
        await loadPreviousPage();
        await consumePendingAction();
        render();
        await maybeResumeStream();
        watchPendingReplies().catch(err => console.warn('[Holane popup] pending replies', err));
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
    applyBridgeStatus(nativePrefs, !!res);
    const prefs = {
        language: nativePrefs.language || localPrefs.language,
        theme: nativePrefs.theme || localPrefs.theme,
    };
    state.prefs = {
        language: prefs.language || DEFAULT_PREFS.language,
        theme:    prefs.theme    || DEFAULT_PREFS.theme,
        provider: 'onDevice',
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
        // A gathered-context brief is worth keeping on its own.
        if (message?.kind === 'context') return hasText && !message.pending;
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
        console.warn('[Holane popup] import failed', err);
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
    setTrustedHTML(mark, providerLogoSvg(provider.id));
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
        closePlusMenu();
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
    const langOptions = () => LANGUAGES.map(([code, label]) => new Option(label, code));
    els.settingLanguage.replaceChildren(...langOptions());
    if (els.onboardingLanguage) els.onboardingLanguage.replaceChildren(...langOptions());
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
    els.archivePage?.addEventListener('click', () => {
        closePanelMenu();
        archiveCurrentPage();
    });
    els.closePopup?.addEventListener('click', () => window.close());
    els.panelMenuBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (els.panelMenu.hidden) openPanelMenu(); else closePanelMenu();
    });

    els.toggleList.addEventListener('click', () => {
        closePanelMenu();
        const willOpen = els.list.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('list');
    });
    els.listClose.addEventListener('click', closeAllOverlays);
    els.conversationSearch?.addEventListener('input', renderConversationList);

    els.toggleArchives?.addEventListener('click', () => {
        closePanelMenu();
        const willOpen = els.archives.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('archives');
    });
    els.archivesClose?.addEventListener('click', closeAllOverlays);
    els.archivesDeleteSelected?.addEventListener('click', deleteSelectedArchives);
    els.archivesCompactToggle?.addEventListener('click', toggleArchiveCompactView);
    els.archiveSearch?.addEventListener('input', renderArchives);

    els.toggleSettings.addEventListener('click', () => {
        closePanelMenu();
        const willOpen = els.settings.hidden;
        closeAllOverlays({ immediate: true });
        if (willOpen) openOverlay('settings');
    });
    els.settingsClose.addEventListener('click', closeAllOverlays);

    for (const pill of els.pills) {
        pill.addEventListener('click', () => applyQuickAction(pill.dataset.prompt));
    }
    // Any action in the "+" menu (built-in, custom or compare) closes it.
    els.plusMenu?.addEventListener('click', (e) => {
        if (e.target.closest('.pill')) closePlusMenu();
    });
    els.plusAttach?.addEventListener('click', () => {
        closePlusMenu();
        els.fileInput?.click();
    });
    els.plusMention?.addEventListener('click', () => {
        closePlusMenu();
        insertMentionTrigger();
    });

    els.gatherContext?.addEventListener('click', gatherFullContext);
    els.skipContext?.addEventListener('click', skipContextHero);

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

    els.send.addEventListener('click', () => {
        if (state.activeTaskId) stopGeneration();
        else onSend();
    });
    els.messages.addEventListener('click', onMessagesClick);
    els.messages.addEventListener('mouseover', (event) => {
        const suggestion = event.target.closest('.ai-suggestion');
        previewSuggestion(suggestion?.dataset.suggestion || null);
    });
    els.messages.addEventListener('mouseleave', () => previewSuggestion(null));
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
        const ghost = currentGhost();
        if (e.key === 'Tab' && !e.shiftKey && ghost && !els.composer.value) {
            // Tab takes the suggestion into the field to edit it first.
            e.preventDefault();
            els.composer.value = ghost;
            state.ghostPreview = null;
            autosizeComposer();
            onComposerChanged();
            return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (e.isComposing) return;
            if (state.activeTaskId) return;
            if (!els.composer.value.trim() && ghost) onSend(ghost);
            else onSend();
        }
    });
    els.composer.addEventListener('input', () => {
        autosizeComposer();
        onComposerChanged();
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
    els.attach.addEventListener('click', (e) => {
        e.stopPropagation();
        if (els.plusMenu.hidden) openPlusMenu(); else closePlusMenu();
    });
    document.addEventListener('click', (e) => {
        if (!els.plusMenu?.hidden && !els.plusMenu.contains(e.target) && !els.attach.contains(e.target)) closePlusMenu();
        if (!els.panelMenu?.hidden && !els.panelMenu.contains(e.target) && !els.panelMenuBtn.contains(e.target)) closePanelMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        closePlusMenu();
        closePanelMenu();
        if (state.ghostPreview) previewSuggestion(null);
    });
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

/** The host app reports whether Apple Intelligence is available alongside its prefs. */
async function refreshOnDeviceStatus() {
    const res = await sendNative({ type: 'getPrefs' });
    applyBridgeStatus(res?.prefs || {}, !!res);
    updateSettingsStatus();
    return state.onDevice;
}

// The in-bundle handler answers for the host app, so reaching it at all
// means the bridge is installed; whether the model can run comes with the prefs.
// A bridge that didn't answer is left unchecked, so the next send asks again
// instead of reporting Apple Intelligence as gone.
function applyBridgeStatus(nativePrefs, reached = true) {
    state.onDevice = {
        checked: reached,
        installed: reached,
        available: reached && nativePrefs.onDeviceAvailable === true,
        // Apple Intelligence is on but its model is loading or downloading:
        // it will come back on its own, so keep checking.
        preparing: reached && nativePrefs.onDeviceState === 'notReady',
        reason: reached ? (nativePrefs.onDeviceReason || '') : '',
    };
    watchOnDeviceStatus();
}

// While the on-device model can't answer, check again on a backoff (and as
// soon as the panel comes back into view), so Apple Intelligence reconnects
// by itself, on this Mac or any other, without reopening the panel.
const ONDEVICE_WATCH_DELAYS_MS = [2000, 3000, 5000, 8000, 15000];
let onDeviceWatchTimer = null;
let onDeviceWatchStep = 0;

function watchOnDeviceStatus() {
    if (state.onDevice.available) {
        clearTimeout(onDeviceWatchTimer);
        onDeviceWatchTimer = null;
        onDeviceWatchStep = 0;
        return;
    }
    if (onDeviceWatchTimer) return;
    const delay = ONDEVICE_WATCH_DELAYS_MS[Math.min(onDeviceWatchStep, ONDEVICE_WATCH_DELAYS_MS.length - 1)];
    onDeviceWatchStep++;
    onDeviceWatchTimer = setTimeout(() => {
        onDeviceWatchTimer = null;
        if (document.hidden) { watchOnDeviceStatus(); return; }
        refreshOnDeviceStatus().catch(err => console.warn('[Holane popup] on-device status', err));
    }, delay);
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden || state.onDevice.available) return;
    clearTimeout(onDeviceWatchTimer);
    onDeviceWatchTimer = null;
    onDeviceWatchStep = 0;
    refreshOnDeviceStatus().catch(err => console.warn('[Holane popup] on-device status', err));
});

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
    updateComposerPlaceholder();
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
    // The archive item's label says whether this page is already saved.
    updateArchivePageButtonState();
    for (const [el, key] of [[els.newChat, 'newConversation'], [els.panelMenuBtn, 'menu'], [els.closePopup, 'close'], [els.attach, 'addMenu']]) {
        if (!el || !s[key]) continue;
        el.title = s[key];
        el.setAttribute('aria-label', s[key]);
    }
    if (state.gathering && els.gatherContext) {
        const label = els.gatherContext.querySelector('.gather-label');
        if (label) label.textContent = s.gatheringContext;
    }
    updateSendIcon();
    for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
        const key = el.dataset.i18nPlaceholder;
        if (s[key]) el.placeholder = s[key];
    }
    document.documentElement.lang = state.prefs.language;
    document.documentElement.dir = state.prefs.language === 'ar' ? 'rtl' : 'ltr';
    updateSettingsStatus();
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
    if (connected) {
        setSettingsStatus(true, `${i18n().bridgeConnected} · Apple Intelligence`);
    } else if (!state.onDevice.installed) {
        setSettingsStatus(false, i18n().bridgeReconnecting || 'Reconnecting to Apple Intelligence…');
    } else {
        setSettingsStatus(false, state.onDevice.reason || i18n().bridgeNotConnected);
    }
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
    updateComposerLayout();
}

/** Text, the ghost suggestion or the field changed: refresh what depends on it. */
function onComposerChanged() {
    renderGhost();
    updateSendIcon();
    updateComposerLayout();
}

function updateSendIcon() {
    const s = i18n();
    const busy = !!state.activeTaskId;
    const canSend = els.composer.value.trim().length > 0
        || !!currentGhost()
        || state.pageAttachments.some(att => att.kind === 'screenshot' || att.kind === 'image' || att.kind === 'file')
        // Empty chat with this page (or a gathered context) attached: sending
        // asks for the summary, so the button is ready.
        || (!currentConversation()?.messages?.length && state.pageAttachments.length > 0);
    els.send.classList.toggle('stop', busy);
    els.send.classList.toggle('ready', !busy && canSend);
    els.send.disabled = !busy && !canSend;
    const label = busy ? (s.stop || 'Stop') : (s.send || 'Send');
    els.send.title = label;
    els.send.setAttribute('aria-label', label);
}

// The quick actions live in the "+" menu now; nothing to show or hide.
function updateQuickActionsVisibility() {}

/** Empty chat: the field and every control share one line under the context card. */
function updateComposerLayout() {
    if (!els.inputCard) return;
    const hasMessages = !!currentConversation()?.messages?.length;
    const multiline = els.composer.value.includes('\n') || els.composer.scrollHeight > 40;
    els.inputCard.classList.toggle('compact', !hasMessages && !multiline);
}

// ── Menus (header "panel" switch and the composer's "+") ──
function openPanelMenu() {
    closePlusMenu();
    closeModelMenu();
    els.panelMenu.hidden = false;
    els.panelMenuBtn.setAttribute('aria-expanded', 'true');
    updateArchivePageButtonState();
}

function closePanelMenu() {
    if (!els.panelMenu || els.panelMenu.hidden) return;
    els.panelMenu.hidden = true;
    els.panelMenuBtn?.setAttribute('aria-expanded', 'false');
}

function openPlusMenu() {
    closePanelMenu();
    closeModelMenu();
    closeTabMention();
    els.plusMenu.hidden = false;
    els.attach.setAttribute('aria-expanded', 'true');
}

function closePlusMenu() {
    if (!els.plusMenu || els.plusMenu.hidden) return;
    els.plusMenu.hidden = true;
    els.attach?.setAttribute('aria-expanded', 'false');
}

/** "Add a tab": types "@" at the caret, which opens the tab picker. */
function insertMentionTrigger() {
    const el = els.composer;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const before = el.value.slice(0, start);
    const insert = (before && !/\s$/.test(before) ? ' ' : '') + '@';
    el.value = before + insert + el.value.slice(end);
    const caret = start + insert.length;
    el.focus();
    el.setSelectionRange(caret, caret);
    autosizeComposer();
    onComposerChanged();
    updateTabMention();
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

// The archive command sits in the header menu, which closes on click:
// progress shows in the toast instead.
function setArchiveButtonProgress(message) {
    showToast(message, { duration: null });
}

function restoreArchiveButton() {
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
    if (els.archivePageLabel) els.archivePageLabel.textContent = label;
    els.archivePage.disabled = !state.currentPageUrl || isArchived;
    els.archivePage.classList.toggle('archived', isArchived);
}

function updateArchiveNavBadge() {
    if (!els.archivesCount) return;
    const count = state.archives.length;
    els.archivesCount.hidden = count === 0;
    els.archivesCount.removeAttribute('data-i18n');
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
//  The popup is rebuilt each time it opens, so the action queued by the
//  background is consumed once at boot.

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
            const res = await api.runtime.sendMessage({ type: 'getPreviousPage', tabId: tab.id });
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
        const tabs = await tabsApi.query(query);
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
    page.isCurrent = true;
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

async function resetInputAttachmentsAfterSend(options = {}) {
    // A gathered context stays attached for the follow-ups.
    const context = options.keepContext === false ? [] : state.pageAttachments.filter(att => att.kind === 'context');
    const currentPage = await currentPageInfo();
    if (currentPage) currentPage.isCurrent = true;
    state.currentPageUrl = currentPage?.url || null;
    const pageInContext = currentPage && context.some(ctx => (ctx.sources || []).some(src => src.url === currentPage.url));
    state.pageAttachments = [...context, ...(currentPage && !pageInContext ? [currentPage] : [])];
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
        console.warn('[Holane popup] archive failed', err);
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
        console.warn('[Holane popup] archive summary generation failed', err);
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
        if (attachment.kind === 'image') attachment.thumbUrl = await captureThumbnail(attachment.dataUrl);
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
        // Named after the page it captures, like "Figma | Dia Browser · Capture".
        title: page?.title || i18n().screenshotTitle,
        subtitle: page?.subtitle || safeHost(page?.url || '') || '',
        url: page?.url || '',
        dataUrl,
        thumbUrl: await captureThumbnail(dataUrl),
        mimeType: mimeTypeFromDataUrl(dataUrl) || 'image/png',
    };
}

async function captureVisibleTab() {
    const tabsApi = api?.tabs;
    if (!tabsApi?.captureVisibleTab) return null;
    try {
        const options = { format: 'png' };
        return await tabsApi.captureVisibleTab(null, options);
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
        const tabs = await tabsApi.query({ active: true, currentWindow: true });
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
        return await api.tabs.sendMessage(tabId, { type: 'getPageContext' });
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
    updateComposerPlaceholder();
}

/** Once the chat has started, the gathered context and the current page ride
 *  along as chips in the bottom row; anything added on top of them (a capture,
 *  files, another tab) is a card above the field. */
function isChipAttachment(att) {
    const started = !!currentConversation()?.messages?.length;
    return started && (att.kind === 'context' || !!att.isCurrent);
}

function renderTabChips() {
    const cards = state.pageAttachments.filter(att => !isChipAttachment(att));
    const chips = state.pageAttachments.filter(isChipAttachment);
    els.tabChips.replaceChildren(...cards.map(tabChip));
    els.tabChips.hidden = cards.length === 0;
    if (els.contextChips) {
        els.contextChips.replaceChildren(...chips.map(contextChip));
        els.contextChips.hidden = chips.length === 0;
    }
    updateComposerLayout();
}

/** Plays the entrance once per attachment and place (card or chip). */
function markChipEntering(node, attachment) {
    const key = `${attachment.id}:${isChipAttachment(attachment) ? 'chip' : 'card'}`;
    if (state.renderedChipIds.has(key)) return;
    state.renderedChipIds.add(key);
    node.classList.add('enter');
}

function sourcesLabel(n) {
    const s = i18n();
    return n === 1 ? (s.sourceCount || '1 source') : fillTemplate(s.sourcesCount || '{n} sources', { n });
}

function attachmentSubtitle(att) {
    if (att.kind === 'context') return sourcesLabel(att.sources?.length || 0);
    if (att.kind === 'screenshot') return i18n().captureLabel || 'Capture';
    return att.subtitle || '';
}

const CAMERA_GLYPH = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 7.5 8.5 5h7L17 7.5h2.5A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9a1.5 1.5 0 0 1 1.5-1.5H7Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';

/** Stacked favicons of a gathered context's first sources. */
function iconStack(sources) {
    const stack = document.createElement('span');
    stack.className = 'icon-stack';
    for (const src of (sources || []).slice(0, 3)) {
        const tile = document.createElement('span');
        applyFavicon(tile, { ...src, kind: 'page' });
        stack.appendChild(tile);
    }
    return stack;
}

/** Thumbnail tile: stacked favicons, a capture, or the site's favicon. */
function attachmentThumb(att, className) {
    const node = document.createElement('span');
    node.className = className;
    const picture = (att.kind === 'screenshot' || att.kind === 'image') ? (att.dataUrl || att.thumbUrl) : '';
    if (att.kind === 'context') {
        node.classList.add('stack');
        node.appendChild(iconStack(att.sources));
    } else if (picture) {
        node.classList.add('shot');
        applyFavicon(node, { ...att, dataUrl: picture });
    } else if (att.kind === 'screenshot') {
        setTrustedHTML(node, CAMERA_GLYPH);
    } else {
        applyFavicon(node, att);
    }
    return node;
}

function removeAttachmentButton(attachment, node) {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'x';
    close.setAttribute('aria-label', i18n().deleteQuickAction || 'Remove');
    close.innerHTML = '<svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
    close.addEventListener('click', (e) => {
        e.stopPropagation();
        node.classList.add('leaving');
        setTimeout(() => {
            state.pageAttachments = state.pageAttachments.filter(a => a.id !== attachment.id);
            renderAttachments();
            updateSendIcon();
        }, 200);
    });
    return close;
}

function tabChip(attachment) {
    const chip = document.createElement('span');
    chip.className = 'tab-chip';
    chip.appendChild(attachmentThumb(attachment, 'cfav'));

    const txt = document.createElement('span');
    txt.className = 'ctxt';
    const name = document.createElement('span');
    name.className = 'cname';
    name.textContent = attachment.title || 'Current page';
    txt.appendChild(name);
    const subtitle = attachmentSubtitle(attachment);
    if (subtitle) {
        const url = document.createElement('span');
        url.className = 'curl';
        url.textContent = subtitle;
        txt.appendChild(url);
    }
    chip.appendChild(txt);
    chip.title = attachment.kind === 'context'
        ? (attachment.sources || []).map(src => src.title).join('\n')
        : (attachment.url || attachment.title || '');
    chip.appendChild(removeAttachmentButton(attachment, chip));
    markChipEntering(chip, attachment);
    return chip;
}

/** Bottom-row chip for the gathered context (or this page). */
function contextChip(attachment) {
    const chip = document.createElement('span');
    chip.className = 'context-chip';
    if (attachment.kind === 'context') {
        chip.appendChild(iconStack(attachment.sources));
        chip.title = `${attachment.title} · ${sourcesLabel(attachment.sources?.length || 0)}\n`
            + (attachment.sources || []).map(src => `• ${src.title}`).join('\n');
    } else {
        const fav = document.createElement('span');
        fav.className = 'chip-fav';
        applyFavicon(fav, attachment);
        chip.appendChild(fav);
        chip.title = attachment.url || attachment.title || '';
    }
    const label = document.createElement('span');
    label.className = 'chip-label';
    label.textContent = attachment.title || 'Current page';
    chip.appendChild(label);
    chip.appendChild(removeAttachmentButton(attachment, chip));
    markChipEntering(chip, attachment);
    return chip;
}

function updateComposerPlaceholder() {
    const s = i18n();
    const started = !!currentConversation()?.messages?.length;
    const base = started
        ? (s.askAnother || s.placeholder)
        : (state.pageAttachments.length ? s.askPage : s.placeholder);
    els.composer.placeholder = currentGhost() ? '' : base;
}

// ── Suggested question in the composer ("Try asking", with ↵) ──
/** The next unused suggestion of a context brief the user hasn't answered yet. */
function defaultGhost() {
    const convo = currentConversation();
    const last = convo?.messages?.[convo.messages.length - 1];
    if (!last || last.kind !== 'context' || last.pending || state.activeTaskId) return null;
    const used = last.usedSuggestions || [];
    return (last.suggestions || []).find(q => !used.includes(q)) || null;
}

function currentGhost() {
    if (els.composer.value) return null;
    return state.ghostPreview || defaultGhost();
}

function renderGhost() {
    const node = els.composerGhost;
    if (!node) return;
    const ghost = currentGhost();
    const text = node.querySelector('.composer-ghost-text');
    if (!ghost) {
        node.hidden = true;
    } else if (node.hidden || text.textContent !== ghost) {
        text.textContent = ghost;
        node.hidden = false;
        // Replay the slide-in for each new suggestion.
        node.style.animation = 'none';
        void node.offsetWidth;
        node.style.animation = '';
    }
    updateComposerPlaceholder();
}

function previewSuggestion(text) {
    if ((state.ghostPreview || null) === (text || null)) return;
    state.ghostPreview = text || null;
    onComposerChanged();
}

// ── Gather full context ───────────────────────────────────
//  "Gather full context for me" reads every web tab of this window, flies
//  them into the hero card, attaches them as one context and writes a short
//  italic brief with questions to try.

const GATHER_LIMIT = 8;

function withTimeout(promise, ms, fallback) {
    return Promise.race([
        Promise.resolve(promise).catch(() => fallback()),
        new Promise(resolve => setTimeout(() => resolve(fallback()), ms)),
    ]);
}

async function tabsToGather() {
    if (!api?.tabs?.query) return [];
    let tabs = [];
    try {
        tabs = await api.tabs.query({ currentWindow: true });
    } catch (_) {
        return [];
    }
    const seen = new Set();
    const usable = (tabs || []).filter(tab => {
        if (!/^https?:/i.test(tab.url || '') || seen.has(tab.url)) return false;
        seen.add(tab.url);
        return true;
    });
    // This page first, then the tabs used most recently.
    usable.sort((a, b) => (Number(!!b.active) - Number(!!a.active)) || ((b.lastAccessed || 0) - (a.lastAccessed || 0)));
    return usable.slice(0, GATHER_LIMIT);
}

/** Each tab's icon swoops in from around the panel and lands in the card. */
function flySources(tabs) {
    const box = els.heroSources;
    if (!box) return;
    box.replaceChildren();
    const n = Math.max(1, tabs.length);
    tabs.forEach((tab, i) => {
        const node = document.createElement('span');
        node.className = 'hero-source';
        applyFavicon(node, { kind: 'page', title: tab.title, favIconUrl: tab.favIconUrl || fallbackFaviconUrl(tab.url) });
        const angle = (-165 + (330 / n) * (i + 0.5)) * Math.PI / 180;
        const radius = 132 + (i % 2) * 26;
        node.style.setProperty('--fx', `${Math.round(Math.cos(angle) * radius)}px`);
        node.style.setProperty('--fy', `${Math.round(Math.sin(angle) * radius * 0.62)}px`);
        node.style.setProperty('--fr', `${(i % 2 ? 1 : -1) * (10 + i * 4)}deg`);
        node.style.setProperty('--delay', `${i * 110}ms`);
        box.appendChild(node);
    });
}

/** "Figma | Dia Browser" → "Figma": the most specific part of a title. */
function contextTitleFrom(title) {
    const parts = String(title || '').split(/\s+[|·•–—-]\s+/).map(part => part.trim()).filter(Boolean);
    return truncateText(parts[0] || String(title || '').trim() || 'Context', 42);
}

function makeContextAttachment(sources) {
    const current = sources.find(src => src.isCurrent) || sources[0];
    return {
        id: uuid(),
        kind: 'context',
        title: contextTitleFrom(current?.title),
        subtitle: '',
        url: current?.url || '',
        favIconUrl: current?.favIconUrl || '',
        sources,
    };
}

function listFormat(items) {
    try {
        return new Intl.ListFormat(state.prefs.language || 'en', { style: 'long', type: 'conjunction' }).format(items);
    } catch (_) {
        return items.join(', ');
    }
}

/** The brief when no model can write one: the sources and three questions. */
function localContextBrief(sources) {
    const s = i18n();
    const names = sources.map(src => src.title).filter(Boolean);
    const list = listFormat(names.slice(0, 3).map(name => `*${truncateText(name, 48)}*`));
    const text = fillTemplate(s.contextFallback, { n: sources.length, list });
    const suggestions = [fillTemplate(s.contextSuggestSummary, { n: sources.length })];
    if (names.length >= 2) {
        suggestions.push(fillTemplate(s.contextSuggestCompare, { a: contextTitleFrom(names[0]), b: contextTitleFrom(names[1]) }));
    }
    suggestions.push(s.contextSuggestCommon);
    return { title: '', text, suggestions };
}

function contextBriefRequest(sources) {
    const langName = LANGUAGES.find(([c]) => c === state.prefs.language)?.[1] || 'English';
    const budget = usesCloudModel() ? 24000 : 5000;
    const perSource = Math.max(300, Math.floor(budget / Math.max(1, sources.length)));
    const blocks = sources.map((src, i) => [
        `Source ${i + 1}: ${src.title || 'Untitled'}`,
        src.url ? `URL: ${src.url}` : '',
        (src.transcript || src.excerpt || src.selection || '').slice(0, perSource),
    ].filter(Boolean).join('\n'));
    const system = `You brief the user on the tabs they have open before they start a chat. Always respond in ${langName}. Follow the output format exactly: no Markdown headings, no preamble, nothing after the questions.`;
    const prompt = `${blocks.join('\n\n')}\n\nWrite exactly:\nTITLE: a 2 to 5 word name for what these sources are about\nBRIEF: 2 or 3 sentences with the key facts these sources share (names, dates, versions, status) and the obvious next step for the user\nASK:\n- a question the user could ask about these sources (under 10 words)\n- another one\n- another one`;
    return { system, prompt };
}

function parseContextBrief(raw) {
    const text = String(raw || '').replace(/\r/g, '').trim();
    if (!text) return null;
    const clean = line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/^["“”*_]+|["“”*_]+$/g, '').trim();
    const title = /^\s*\**TITLE\**\s*:\s*(.+)$/im.exec(text)?.[1];
    const briefMatch = /\**BRIEF\**\s*:\s*([\s\S]*?)(?=\n\s*\**ASK\**\s*:|$)/i.exec(text);
    const ask = /\**ASK\**\s*:\s*([\s\S]*)$/i.exec(text)?.[1] || '';
    const suggestions = ask.split('\n').map(clean).filter(line => line && line.length < 140).slice(0, 3);
    let brief = briefMatch?.[1]?.trim();
    if (!brief) {
        // The model ignored the format: keep its prose, drop list lines.
        brief = text.split('\n')
            .filter(line => !/^\s*\**(TITLE|ASK)\**\s*:/i.test(line) && !/^\s*(?:[-*•]|\d+[.)])\s/.test(line))
            .join('\n').trim();
    }
    return { title: title ? contextTitleFrom(clean(title)) : '', text: brief, suggestions };
}

async function gatherFullContext() {
    if (state.gathering || state.activeTaskId) return;
    const convo = currentConversation();
    if (!convo) return;
    const s = i18n();
    const button = els.gatherContext;
    const label = button?.querySelector('.gather-label');
    state.gathering = true;
    button.disabled = true;
    button.classList.add('busy');
    if (label) label.textContent = s.gatheringContext;
    els.skipContext.disabled = true;
    els.heroStack?.classList.add('gathering');
    const startedAt = Date.now();
    try {
        let tabs = await tabsToGather();
        let sources;
        if (tabs.length) {
            flySources(tabs);
            sources = await Promise.all(tabs.map(tab => withTimeout(attachmentForTab(tab), 2500, () => tabAttachmentFromTab(tab))));
            sources.forEach((src, i) => {
                src.tabId = tabs[i].id;
                src.isCurrent = !!tabs[i].active;
            });
        } else {
            // No tab access: the current page is the whole context.
            sources = state.pageAttachments.filter(att => att.kind === 'page').map(att => ({ ...att }));
        }
        if (!sources.length) {
            showToast(s.noTabsToGather || 'No tabs to gather');
            return;
        }
        if (sources.length === 1) showToast(s.noTabsToGather || 'No other tabs to gather');
        // Let the last icon land before the card settles.
        await waitForMotion(Math.max(0, 900 + tabs.length * 110 - (Date.now() - startedAt)));
        const context = makeContextAttachment(sources);
        const gatheredUrls = new Set(sources.map(src => src.url));
        state.pageAttachments = [
            context,
            ...state.pageAttachments.filter(att => att.kind !== 'context' && !(att.kind === 'page' && (att.isCurrent || gatheredUrls.has(att.url)))),
        ];
        els.heroStack?.classList.remove('gathering');
        els.heroStack?.classList.add('gathered');
        await waitForMotion(460);
        await addContextBrief(convo, context);
    } catch (err) {
        console.warn('[Holane popup] gather failed', err);
        showToast(String(err?.message || err));
    } finally {
        state.gathering = false;
        button.disabled = false;
        button.classList.remove('busy');
        if (label) label.textContent = s.gatherContext;
        els.skipContext.disabled = false;
        els.heroStack?.classList.remove('gathering');
    }
}

/** Adds the italic brief (status pill first, then the text streams in). */
async function addContextBrief(convo, context) {
    const msg = {
        id: uuid(),
        role: 'assistant',
        kind: 'context',
        text: '',
        createdAt: nowISO(),
        attachments: [],
        sources: context.sources.map(slimSource),
        contextTitle: context.title,
        suggestions: [],
        model: activeModel(state.modelSettings).model.label,
        pending: true,
    };
    convo.messages.push(msg);
    convo.updatedAt = nowISO();
    state.activeTaskId = msg.id;
    state.thinkStarts.set(msg.id, Date.now());
    render();

    let brief = null;
    if (!usesCloudModel() && !state.onDevice.available) await refreshOnDeviceStatus().catch(() => {});
    if (canGenerateNow()) {
        try {
            const { system, prompt } = contextBriefRequest(context.sources);
            brief = parseContextBrief(await generateText(system, prompt, { maxTokens: 500 }));
        } catch (err) {
            console.warn('[Holane popup] context brief failed', err);
        }
    }
    if (state.stoppedIds.has(msg.id)) return;
    const fallback = localContextBrief(context.sources);
    const result = brief?.text ? brief : fallback;
    msg.suggestions = (brief?.suggestions?.length ? brief.suggestions : fallback.suggestions).slice(0, 3);
    if (brief?.title) {
        msg.contextTitle = brief.title;
        context.title = brief.title;
        renderAttachments();
    }
    await revealProgressively(msg.id, result.text);
    if (state.stoppedIds.has(msg.id)) return;
    renderMessages();
    // The ghost suggestion is one ↵ away: put the caret where Enter sends it.
    if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest?.('#empty-state, #gather-context')) {
        els.composer?.focus({ preventScroll: true });
    }
}

function skipContextHero() {
    const convo = currentConversation();
    if (convo) state.heroDismissed.add(convo.id);
    setEmptyStateVisible(false);
    els.composer.focus();
}

/** Reopening a chat with a gathered context: attach it again, then re-read
 *  the tabs that are still open so follow-ups see their text. */
function restoreConversationContext() {
    const convo = currentConversation();
    const brief = [...(convo?.messages || [])].reverse().find(m => m.kind === 'context' && m.sources?.length);
    if (!brief || state.pageAttachments.some(att => att.kind === 'context')) return;
    const sources = brief.sources.map(src => ({ ...src }));
    const context = {
        id: uuid(),
        kind: 'context',
        title: brief.contextTitle || contextTitleFrom(sources[0]?.title),
        subtitle: '',
        url: sources[0]?.url || '',
        favIconUrl: sources[0]?.favIconUrl || '',
        sources,
    };
    const urls = new Set(sources.map(src => src.url));
    state.pageAttachments = [context, ...state.pageAttachments.filter(att => !(att.kind === 'page' && urls.has(att.url)))];
    for (const src of sources) {
        if (src.tabId == null) continue;
        withTimeout(pageContextForTab(src.tabId), 2500, () => null).then(page => {
            if (!page || (page.url && page.url !== src.url)) return;
            src.excerpt = page.excerpt || '';
            src.selection = page.selection || '';
            src.transcript = page.transcript || '';
        });
    }
}

// ── Stop ──────────────────────────────────────────────────
async function stopGeneration() {
    const messageId = state.activeTaskId;
    if (!messageId) return;
    const s = i18n();
    state.stoppedIds.add(messageId);
    const taskId = state.activeCloudTaskId;
    state.activeCloudTaskId = null;
    unsubscribeStream();
    const found = findMessage(messageId);
    if (taskId) {
        sendToBackground({ type: 'cancelGeneration', taskId, stoppedText: `*${s.stopped || 'Stopped'}*` }).catch(() => {});
    }
    let text = found?.msg.text || '';
    if (found?.msg.kind === 'context' && !text) {
        // Stopped before the brief arrived: the local one still lists the sources.
        const fallback = localContextBrief(found.msg.sources || []);
        found.msg.suggestions = fallback.suggestions;
        text = fallback.text;
    }
    await finishStream(messageId, text || `*${s.stopped || 'Stopped'}*`);
    renderMessages();
}

/** A small capture thumbnail that is kept with the message (the full
 *  screenshot is not persisted). */
function captureThumbnail(dataUrl, width = 120) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
            try {
                const scale = Math.min(1, width / (img.naturalWidth || width));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            } catch (_) {
                resolve('');
            }
        };
        img.onerror = () => resolve('');
        img.src = dataUrl;
    });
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
    setTrustedHTML(iconWrap, icon);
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
            await api.tabs.create({ url });
        } else {
            window.open(url, '_blank', 'noopener');
        }
    } catch (_) {
        window.open(url, '_blank', 'noopener');
    }
}

// Swaps an element's children for markup the extension produced itself: the
// bundled SVG icons, or renderMarkdown()'s output, which escapes all text
// first. DOMParser rather than innerHTML because AMO's linter flags every
// innerHTML assignment that isn't a string literal.
function setTrustedHTML(el, html) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    el.replaceChildren(...doc.body.childNodes);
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
    const hasMessages = !!(c && c.messages.length > 0);
    setEmptyStateVisible(!hasMessages && !!c && !state.heroDismissed.has(c.id));
    els.messages.hidden = !hasMessages;
    els.messages.innerHTML = '';
    // Cards turn into chips (and back) when the chat starts or is emptied.
    renderAttachments();
    onComposerChanged();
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

    const lastIndex = role => c.messages.reduce((found, m, i) => (m.role === role ? i : found), -1);
    const lastUser = lastIndex('user');
    const lastAssistant = lastIndex('assistant');
    const today = new Date().toDateString();
    let lastDay = null;
    c.messages.forEach((m, index) => {
        // A day label when the thread crosses into another day.
        const time = Date.parse(m.createdAt || '');
        if (Number.isFinite(time)) {
            const day = new Date(time).toDateString();
            if (day !== lastDay && (lastDay !== null || day !== today)) els.messages.appendChild(dayStamp(time));
            lastDay = day;
        }
        els.messages.appendChild(m.role === 'user'
            ? userMessageNode(m, index === lastUser, markEntering)
            : assistantMessageNode(m, c, index === lastAssistant, markEntering));
    });
    els.messages.scrollTop = els.messages.scrollHeight;
}

/** Shows the page-capture hero, or lets it drift away once the chat starts. */
function setEmptyStateVisible(show) {
    const el = els.emptyState;
    if (!el) return;
    if (show) {
        el.classList.remove('leaving');
        if (el.hidden) {
            els.heroStack?.classList.remove('gathering', 'gathered');
            els.heroSources?.replaceChildren();
        }
        el.hidden = false;
        renderHero();
        return;
    }
    if (el.hidden || el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    setTimeout(() => {
        if (!el.classList.contains('leaving')) return;
        el.hidden = true;
        el.classList.remove('leaving');
        els.heroStack?.classList.remove('gathering', 'gathered');
        els.heroSources?.replaceChildren();
    }, 260);
}

/** Fills the hero card: a capture of the visible page, or its title and icon. */
let heroShotRequested = false;
let heroTabsRequested = false;

/** The cards behind the page stand for the other open tabs: pin the favicon of
 *  the two used most recently to their corners (shown on hover). */
function fillHeroTabs() {
    if (heroTabsRequested) return;
    heroTabsRequested = true;
    tabsToGather().then(tabs => {
        const others = tabs.filter(tab => !tab.active);
        els.heroStack?.querySelectorAll('.hero-back-fav').forEach((slot, i) => {
            const tab = others[i];
            slot.hidden = !tab;
            if (tab) {
                applyFavicon(slot, { kind: 'page', title: tab.title, favIconUrl: tab.favIconUrl || fallbackFaviconUrl(tab.url) });
            }
        });
    }).catch(() => {});
}
function renderHero() {
    const page = state.pageAttachments.find(att => att.isCurrent)
        || state.pageAttachments.find(att => att.kind === 'page' || att.kind === 'context');
    if (els.heroTitle) els.heroTitle.textContent = page?.title || 'Holane';
    if (els.heroHost) els.heroHost.textContent = page?.subtitle || safeHost(page?.url || '') || '';
    if (els.heroFav) {
        if (page) applyFavicon(els.heroFav, { ...page, kind: 'page' });
        else els.heroFav.textContent = 'H';
    }
    // The badge on the page card is that tab's own icon, like the tiles of the other tabs.
    if (els.heroBadge) {
        if (page) applyFavicon(els.heroBadge, { ...page, kind: 'page' });
        else els.heroBadge.textContent = 'H';
    }
    fillHeroTabs();
    if (state.heroShot) {
        if (els.heroShot.getAttribute('src') !== state.heroShot) els.heroShot.src = state.heroShot;
        els.heroShot.hidden = false;
    } else if (!heroShotRequested && /^https?:/i.test(page?.url || '')) {
        heroShotRequested = true;
        captureVisibleTab().then(url => {
            if (!url) return;
            state.heroShot = url;
            els.heroShot.onerror = () => { els.heroShot.hidden = true; };
            els.heroShot.src = url;
            els.heroShot.hidden = false;
        });
    }
}

/** "Today", "Yesterday" or "Tue 3 Mar" in the UI language. */
function dayStamp(time) {
    const lang = state.prefs.language || 'en';
    const date = new Date(time);
    const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
    let day;
    try {
        day = days >= 0 && days <= 1
            ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-days, 'day')
            : date.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' });
    } catch (_) {
        day = date.toLocaleDateString();
    }
    const node = document.createElement('div');
    node.className = 'day-stamp';
    node.textContent = day;
    return node;
}

function shortTime(time) {
    const lang = state.prefs.language || 'en';
    try {
        return new Date(time).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
    } catch (_) {
        return new Date(time).toLocaleTimeString();
    }
}

const EDIT_GLYPH = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M4.5 19.5 5.6 15 16 4.6a2 2 0 0 1 2.8 2.8L8.4 17.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
const CLIP_GLYPH = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="m19 11.5-7.1 7.1a4.6 4.6 0 0 1-6.5-6.5l7.4-7.4a3 3 0 0 1 4.3 4.3l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1l6.8-6.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SPARK_GLYPH = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 3.5c.5 4.4 3.1 7 7.5 7.5-4.4.5-7 3.1-7.5 7.5-.5-4.4-3.1-7-7.5-7.5 4.4-.5 7-3.1 7.5-7.5Z" fill="currentColor"/></svg>';
const EXPAND_GLYPH = '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M3 7V3h4M13 9v4H9M3 3l3.5 3.5M13 13l-3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Your turn: the attachments as a deck, the text, then time · copy · edit. */
function userMessageNode(m, isLast, markEntering) {
    const group = document.createElement('div');
    group.className = 'msg-user-group' + (isLast ? ' last' : '');

    if (Array.isArray(m.attachments) && m.attachments.length) {
        const deck = attachmentDeck(m.attachments);
        markEntering(deck, `${m.id}:deck`);
        group.appendChild(deck);
    }

    const node = document.createElement('div');
    node.className = 'msg-user';
    if ((m.text || '').length > 90 || (m.text || '').includes('\n')) node.classList.add('long');
    node.dataset.userMessageId = m.id;
    const text = document.createElement('span');
    text.className = 'msg-text';
    text.textContent = m.text || '';
    node.appendChild(text);
    markEntering(node, m.id);
    group.appendChild(node);

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    const time = Date.parse(m.createdAt || '');
    if (Number.isFinite(time)) {
        const stamp = document.createElement('time');
        stamp.dateTime = new Date(time).toISOString();
        stamp.textContent = shortTime(time);
        meta.appendChild(stamp);
    }
    const copy = copyMessageButton(() => m.text || '');
    copy.className = 'msg-meta-btn';
    meta.appendChild(copy);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'msg-meta-btn';
    edit.dataset.editMessage = m.id;
    edit.title = i18n().editMessage || 'Edit';
    edit.setAttribute('aria-label', edit.title);
    setTrustedHTML(edit, EDIT_GLYPH);
    meta.appendChild(edit);
    group.appendChild(meta);
    return group;
}

/** The first attachment in front; up to two more fan out behind it. */
function attachmentDeck(attachments) {
    const deck = document.createElement('div');
    deck.className = 'att-deck';
    const shown = Math.min(attachments.length, 3);
    deck.style.setProperty('--n', String(shown));
    attachments.forEach((att, i) => {
        const card = attachmentCard(att);
        card.dataset.depth = String(Math.min(i, 3));
        // Back cards land first, the front one last.
        card.style.setProperty('--d', String(Math.max(0, shown - 1 - i)));
        deck.appendChild(card);
    });
    if (attachments.length > 3) deck.title = attachments.map(att => att.title).join('\n');
    return deck;
}

function attachmentCard(att) {
    const openable = /^https?:/i.test(att.url || '') && (att.kind === 'page' || att.kind === 'file');
    const card = document.createElement(openable ? 'button' : 'div');
    card.className = 'att-card';
    if (openable) {
        card.type = 'button';
        card.dataset.openUrl = att.url;
        card.title = att.url;
    } else if (att.kind === 'context') {
        card.title = (att.sources || []).map(src => src.title).join('\n');
    }
    card.appendChild(attachmentThumb(att, 'att-thumb'));
    const text = document.createElement('span');
    text.className = 'att-text';
    const title = document.createElement('span');
    title.className = 'att-title';
    title.textContent = att.title || 'Attachment';
    text.appendChild(title);
    const subtitle = attachmentSubtitle(att);
    if (subtitle) {
        const sub = document.createElement('span');
        sub.className = 'att-sub';
        sub.textContent = subtitle;
        text.appendChild(sub);
    }
    card.appendChild(text);
    return card;
}

/** A reply: plain text on the panel. A context brief is in italics and lists
 *  questions to try and the sources it read. */
function assistantMessageNode(m, convo, isLast, markEntering) {
    const node = document.createElement('div');
    const running = state.activeTaskId === m.id || !!m.pending;
    node.className = 'msg-ai';
    if (m.kind === 'context') node.classList.add('context');
    if (isLast) node.classList.add('last');
    if (running && !m.text) node.classList.add('pending');
    if (/^Error: /.test(m.text || '')) node.classList.add('error');
    node.dataset.messageId = m.id;

    const body = document.createElement('div');
    body.className = 'body';
    if (!m.text && running) body.appendChild(statusPill(m, convo));
    else setTrustedHTML(body, renderMarkdown(m.text || ''));
    node.appendChild(body);

    if (m.kind === 'context' && m.text && !running) {
        for (const part of contextExtras(m)) node.appendChild(part);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-ai-actions';
    actions.appendChild(copyMessageButton(() => m.text || ''));
    const label = document.createElement('span');
    label.className = 'msg-model';
    label.textContent = modelLabelFor(m);
    actions.appendChild(label);
    node.appendChild(actions);

    node.classList.toggle('streaming', state.activeTaskId === m.id && !!m.text);
    markEntering(node, m.id);
    return node;
}

function modelLabelFor(m) {
    const seconds = m.thoughtSeconds || 0;
    return [m.model, seconds >= 2 ? `${seconds}s` : ''].filter(Boolean).join(' · ');
}

/** "Reading 2 attachments" (or "Thinking…") while a reply is on its way. */
function statusPill(m, convo) {
    const pill = document.createElement('span');
    pill.className = 'status-pill';
    const { label, attachments } = statusLabelFor(m, convo);
    setTrustedHTML(pill, attachments ? CLIP_GLYPH : SPARK_GLYPH);
    const text = document.createElement('span');
    text.className = 'status-label';
    text.textContent = label;
    pill.appendChild(text);
    return pill;
}

function statusLabelFor(m, convo) {
    const s = i18n();
    if (m.kind === 'context') {
        return { label: fillTemplate(s.readingSources || 'Reading {n} sources', { n: m.sources?.length || 0 }), attachments: true };
    }
    const index = (convo?.messages || []).indexOf(m);
    const asked = (convo?.messages || []).slice(0, Math.max(0, index)).reverse().find(x => x.role === 'user');
    const count = asked?.attachments?.length || 0;
    if (!count) return { label: s.thinking || 'Thinking…', attachments: false };
    return {
        label: count === 1
            ? (s.readingAttachment || 'Reading 1 attachment')
            : fillTemplate(s.readingAttachments || 'Reading {n} attachments', { n: count }),
        attachments: true,
    };
}

/** "Try asking" questions, then "See all" for the sources the brief read. */
function contextExtras(m) {
    const s = i18n();
    const parts = [];
    const suggestions = (m.suggestions || []).filter(Boolean);
    const fresh = !state.renderedSuggestionIds.has(m.id);
    state.renderedSuggestionIds.add(m.id);
    if (suggestions.length) {
        const title = document.createElement('p');
        title.className = 'ai-suggest-title';
        title.textContent = s.tryAsking || 'Try asking:';
        const list = document.createElement('ul');
        list.className = 'ai-suggestions' + (fresh ? ' fresh' : '');
        suggestions.forEach((question, i) => {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'ai-suggestion';
            if ((m.usedSuggestions || []).includes(question)) button.classList.add('used');
            button.dataset.suggestion = question;
            button.style.setProperty('--i', String(i));
            button.textContent = question;
            li.appendChild(button);
            list.appendChild(li);
        });
        parts.push(title, list);
    }
    const sources = m.sources || [];
    if (sources.length) {
        const foot = document.createElement('div');
        foot.className = 'ai-foot' + (fresh ? ' fresh' : '');
        const seeAll = document.createElement('button');
        seeAll.type = 'button';
        seeAll.className = 'see-all';
        seeAll.setAttribute('aria-expanded', 'false');
        const label = document.createElement('span');
        label.textContent = s.seeAll || 'See all';
        seeAll.appendChild(label);
        const icon = document.createElement('span');
        setTrustedHTML(icon, EXPAND_GLYPH);
        seeAll.appendChild(icon.firstChild);
        foot.appendChild(seeAll);

        const panel = document.createElement('div');
        panel.className = 'ai-sources';
        const inner = document.createElement('div');
        inner.className = 'ai-sources-inner';
        sources.forEach((src, i) => {
            const row = document.createElement(/^https?:/i.test(src.url || '') ? 'button' : 'div');
            row.className = 'ai-source';
            if (row.tagName === 'BUTTON') {
                row.type = 'button';
                row.dataset.openUrl = src.url;
            }
            row.style.setProperty('--i', String(i));
            row.appendChild(attachmentThumb({ ...src, kind: 'page' }, 'att-thumb'));
            const text = document.createElement('span');
            text.className = 'ai-source-text';
            const title = document.createElement('span');
            title.className = 'ai-source-title';
            title.textContent = src.title || src.url || '';
            const host = document.createElement('span');
            host.className = 'ai-source-host';
            host.textContent = src.subtitle || safeHost(src.url || '');
            text.append(title, host);
            row.appendChild(text);
            inner.appendChild(row);
        });
        panel.appendChild(inner);
        parts.push(foot, panel);
    }
    return parts;
}

function onMessagesClick(event) {
    const suggestion = event.target.closest('.ai-suggestion');
    if (suggestion) {
        if (!state.activeTaskId) onSend(suggestion.dataset.suggestion || '');
        return;
    }
    const seeAll = event.target.closest('.see-all');
    if (seeAll) {
        const panel = seeAll.closest('.msg-ai')?.querySelector('.ai-sources');
        if (!panel) return;
        const open = !panel.classList.contains('open');
        panel.classList.toggle('open', open);
        seeAll.setAttribute('aria-expanded', String(open));
        const label = seeAll.querySelector('span');
        if (label) label.textContent = open ? (i18n().showLess || 'Show less') : (i18n().seeAll || 'See all');
        if (open) setTimeout(() => panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120);
        return;
    }
    const opener = event.target.closest('[data-open-url]');
    if (opener) {
        openArchiveUrl(opener.dataset.openUrl);
        return;
    }
    const edit = event.target.closest('[data-edit-message]');
    if (edit) editUserMessage(edit.dataset.editMessage);
}

/** Puts an earlier question back in the composer to change and ask again. */
function editUserMessage(messageId) {
    const m = currentConversation()?.messages.find(x => x.id === messageId);
    if (!m) return;
    els.composer.value = m.text || '';
    autosizeComposer();
    onComposerChanged();
    els.composer.focus();
    const end = els.composer.value.length;
    els.composer.setSelectionRange(end, end);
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
    state.activeCloudTaskId = null;
    state.ghostPreview = null;
    els.composer.value = '';
    autosizeComposer();
    await resetInputAttachmentsAfterSend({ keepContext: false });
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

async function onSend(textOverride) {
    if (state.activeTaskId) return;
    const fromSuggestion = typeof textOverride === 'string';
    let text = (fromSuggestion ? textOverride : els.composer.value).trim();
    if (!text && state.pageAttachments.some(att => att.kind === 'screenshot')) {
        text = i18n().screenshotDefaultPrompt;
    } else if (!text && state.pageAttachments.some(att => att.kind === 'image' || att.kind === 'file')) {
        text = i18n().fileDefaultPrompt;
    } else if (!text && !currentConversation()?.messages?.length && state.pageAttachments.length) {
        const context = state.pageAttachments.find(att => att.kind === 'context');
        text = context
            ? fillTemplate(i18n().contextSuggestSummary, { n: context.sources?.length || 0 })
            : (i18n().summaryPagePrompt || 'Summarize this page clearly and concisely.');
    }
    if (!text) return;
    const convo = currentConversation();
    if (!convo) return;

    // Every reply comes from the on-device model — if it can't run, say why
    // rather than starting a generation that is certain to fail.
    // Ask again whenever the last answer wasn't "available": a stale status from
    // a dropped connection must not block a model that is back.
    if (!usesCloudModel() && !state.onDevice.available) await refreshOnDeviceStatus();
    if (!canGenerateNow()) {
        promptForOnDeviceModel();
        return;
    }

    const runtimeAttachments = state.pageAttachments.map(att => ({ ...att }));

    // A "Try asking" question moves on to the next one.
    const brief = [...convo.messages].reverse().find(m => m.kind === 'context');
    if (brief?.suggestions?.includes(text)) {
        brief.usedSuggestions = [...new Set([...(brief.usedSuggestions || []), text])];
    }
    state.ghostPreview = null;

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
    if (!fromSuggestion) els.composer.value = '';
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
    // A gathered context keeps who its sources were, not their text.
    if (Array.isArray(copy.sources)) copy.sources = copy.sources.map(slimSource);
    return copy;
}

function slimSource(src) {
    return {
        id: src.id || uuid(),
        kind: 'page',
        title: src.title || '',
        subtitle: src.subtitle || safeHost(src.url || ''),
        url: src.url || '',
        favIconUrl: src.favIconUrl || '',
        tabId: src.tabId ?? null,
        isCurrent: !!src.isCurrent,
    };
}

function promptWithAttachmentContext(text, attachments, options = {}) {
    // A gathered context stands for each of its sources.
    const expanded = (attachments || []).flatMap(att => att.kind === 'context'
        ? (att.sources || []).map(src => ({ ...src, kind: 'page', fromContext: true }))
        : [att]);
    const seenUrls = new Set();
    const pages = expanded.filter(att => att.kind === 'page' && !(att.url && seenUrls.has(att.url)) && (seenUrls.add(att.url), true));
    const files = expanded.filter(att => att.kind === 'file' || att.kind === 'image' || att.kind === 'screenshot');
    if (!pages.length && !files.length) return text;

    // The on-device model has a small context window.
    const transcriptLimit = options.transcriptLimit || 12000;
    // Several sources share the room one page would have had.
    const excerptLimit = Math.max(600, Math.floor((options.contextBudget || 40000) / Math.max(1, pages.length)));

    const blocks = [];
    if (pages.length) {
        blocks.push(pages.map(page => [
            page.isPrevious ? 'Previous page context:' : (page.fromContext && !page.isCurrent ? 'Open tab context:' : 'Current page context:'),
            `Title: ${page.title || 'Untitled page'}`,
            page.url ? `URL: ${page.url}` : '',
            page.subtitle ? `Site: ${page.subtitle}` : '',
            page.selection ? `Selected text: ${page.selection}` : '',
            // For videos the transcript is the real content — the page excerpt
            // is mostly player UI and comments, so prefer the transcript.
            page.transcript
                ? `Video transcript: ${page.transcript.slice(0, Math.min(transcriptLimit, excerptLimit))}`
                : (page.excerpt ? `Page excerpt: ${page.excerpt.slice(0, excerptLimit)}` : ''),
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
    const asked = (convo?.messages || []).some(message => message.role === 'user');
    if (options.allowAI === false || !asked || !canGenerateNow()) {
        convo.title = fallback;
        return;
    }

    try {
        const generated = await generateConversationTitle(convo);
        convo.title = normalizeGeneratedTitle(generated) || fallback;
    } catch (err) {
        console.warn('[Holane popup] conversation title generation failed', err);
        convo.title = fallback;
    }
}

function fallbackTitleForConversation(convo) {
    const messages = (convo?.messages || []).filter(message => message.role === 'user');
    const brief = (convo?.messages || []).find(message => message.kind === 'context');
    if (!messages.length && brief?.contextTitle) return truncateTitle(brief.contextTitle);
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

// Short one-shot generation (conversation titles, archive summaries). The
// on-device model asks the in-bundle handler directly; cloud providers go
// through the background.
async function generateText(systemText, prompt, options = {}) {
    if (!usesCloudModel()) {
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
        maxTokens: options.maxTokens || 120,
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
    const systemText = `You are Holane, a helpful AI assistant. Answer the user's request directly and concisely. Do not introduce yourself, state your name, or mention who created or developed you unless the user explicitly asks, and never begin a reply with phrases like "I am Holane" or "As an AI". You MUST always respond in ${langName} regardless of the input language. Use Markdown when helpful, but write in natural prose: never format your entire answer as JSON or wrap it in a code block unless the user explicitly asks for that format. If the provided page or document context lacks the information you need, say briefly what is missing and ask for it once instead of repeating a disclaimer.`;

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
        // Video transcripts stay short for the on-device model's small window.
        prompt: promptWithAttachmentContext(prompt, attachments,
            !usesCloudModel() ? { transcriptLimit: 3500, contextBudget: 12000 } : {}),
        history: prior,
    };
}

function mimeTypeFromDataUrl(dataUrl) {
    return /^data:([^;,]+)[;,]/i.exec(dataUrl)?.[1] || '';
}

async function startStreaming(convo, messageId, prompt, attachments = []) {
    // Cloud providers stream from the background, so the reply survives the
    // popup closing.
    if (!usesCloudModel()) {
        state.activeTaskId = messageId;
        // Foundation Models generation runs through the native handler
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
        if (state.activeTaskId === messageId) state.activeCloudTaskId = taskId;
        subscribeStream(taskId);
        return;
    }

    // No in-popup fallback exists for cloud replies — surface why it could not start.
    showError(messageId, started?.error || 'Could not reach the model.');
}

// One-shot on-device generation routed straight to the native
// Foundation Models handler. Native messaging is request/response, so the full
// reply arrives at once.
async function generateOnDevice(convo, messageId, prompt, attachments = []) {
    try {
        const request = buildGenerationRequest(convo, prompt, attachments);
        // The ids let the Swift handler save the reply and notify on its own
        // when the popup closes mid-generation (it does whenever the user
        // clicks back into the page) and this script dies with it.
        const message = {
            type: 'generate',
            ...request,
            conversationId: convo.id,
            messageId,
            notificationTitle: i18n().replyReadyTitle || 'Holane',
        };
        let res = null;
        const meta = {};
        for (let round = 0; round < 2 && res === null && !meta.slowFailure; round++) {
            // The request never reached the handler: once the bridge answers
            // again, send it one more time rather than failing the reply.
            if (round > 0 && !(await refreshOnDeviceStatus()).available) break;
            res = await sendNative(message, meta);
        }
        if (state.stoppedIds.has(messageId)) return;
        if (res === null) {
            if (meta.slowFailure) {
                // The connection dropped while the model was working. The
                // handler keeps going and writes the reply into the shared
                // store itself, so wait for it there instead of failing.
                refreshOnDeviceStatus().catch(() => {});
                await watchPendingReplies();
                return;
            }
            showError(messageId, i18n().bridgeLost || 'Lost the connection to Apple Intelligence. Send your message again in a moment.');
            return;
        }
        // Still open, so the reply shows up here: drop the notification the
        // handler queued for the popup-closed case.
        sendNative({ type: 'cancelReplyNotification', messageId });
        // Stopped while the model worked: keep what the user saw.
        if (state.stoppedIds.has(messageId)) return;
        if (res.ok) {
            const text = res.text || '(empty response)';
            await revealProgressively(messageId, text);
        } else if (res.error === 'unknown type generate') {
            showError(messageId, 'The Holane app is out of date. Rebuild and relaunch it, then re-enable the extension in Safari.');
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
            // Stopped by the user: the partial text is already final.
            if (state.stoppedIds.has(messageId)) {
                resolve();
                return;
            }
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
                if (!body.querySelector('.status-pill')) body.replaceChildren(statusPill(msg, conversationOwning(messageId)));
            } else {
                setTrustedHTML(body, renderMarkdown(msg.text));
            }
        }
        node.classList.toggle('pending', !msg.text);
        node.classList.toggle('streaming', state.activeTaskId === messageId && !!msg.text);
        const copy = node.querySelector('.msg-copy');
        if (copy) copy.disabled = !msg.text;
        const label = node.querySelector('.msg-model');
        if (label) label.textContent = modelLabelFor(msg);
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
        state.activeCloudTaskId = null;
        unsubscribeStream();
    }
    updateSendIcon();
    renderGhost();
    if (convo) {
        noteReplyElsewhere(convo);
        convo.updatedAt = nowISO();
        await updateConversationTitle(convo);
        await persistConversations();
        renderConversationList();
    }
    // The final "model · 3s" label under the reply.
    const node = els.messages.querySelector(`[data-message-id="${messageId}"]`);
    if (node && msg) {
        const label = node.querySelector('.msg-model');
        if (label) label.textContent = modelLabelFor(msg);
        node.classList.remove('pending', 'streaming');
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
        node.classList.remove('pending', 'streaming');
    }
    if (state.activeTaskId === messageId) {
        state.activeTaskId = null;
        state.activeCloudTaskId = null;
        unsubscribeStream();
    }
    updateSendIcon();
    noteReplyElsewhere(convo);
    await persistConversations();
    renderConversationList();
}

async function maybeResumeStream() {
    const convo = currentConversation();
    if (!convo) return;
    // No background task to reattach to: watchPendingReplies() waits for the
    // Swift handler to save the reply; just show it as running.
    const running = convo.messages.find(m => m.role === 'assistant' && m.pending);
    if (running) {
        state.activeTaskId = running.id;
        renderMessages();
    }
}

// ── Replies that finish while the panel is closed or elsewhere ──
//  A reply keeps generating when the popup closes (the Swift handler owns it)
//  and is saved into the conversation with `unreadReply` set. These helpers
//  pick that up.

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
    showToast(template.replace('{title}', convo.title || 'Holane'), { duration: 3500 });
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

    // The Swift handler writes the reply into the shared store when it is
    // done. Show the current one as in progress and poll the store.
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

// The background announces every finished cloud reply, so one that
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
