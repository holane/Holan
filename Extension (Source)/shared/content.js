// Holan content script — provides lightweight page context to the popup.

const api = (typeof browser !== 'undefined') ? browser
          : (typeof chrome !== 'undefined') ? chrome
          : null;

api?.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
    if (message?.type === 'getPageContext') {
        buildPageContext(!!message.light).then(sendResponse);
        return true; // asynchronous sendResponse (YouTube transcript fetch)
    }
    if (message?.type === 'holanRewrite') {
        handleRewrite(message).then(sendResponse);
        return true;
    }
});

// ── In-place writing help ──────────────────────────────────
//  Triggered from the "editable" context-menu entries. The field text (or
//  its selection) is sent to the background for generation, then replaced
//  in place; execCommand keeps the browser's native undo working.

let lastEditable = null;
document.addEventListener('contextmenu', (event) => {
    lastEditable = editableFrom(event.target);
}, true);

function editableFrom(node) {
    if (!node) return null;
    if (node instanceof HTMLTextAreaElement) return node;
    if (node instanceof HTMLInputElement) {
        const type = (node.getAttribute('type') || 'text').toLowerCase();
        return ['text', 'search', 'email', 'url'].includes(type) ? node : null;
    }
    if (node instanceof Element && node.closest?.('[contenteditable]')) {
        const host = node.closest('[contenteditable]');
        return host?.isContentEditable ? host : null;
    }
    return null;
}

async function handleRewrite(message) {
    const field = lastEditable || editableFrom(document.activeElement);
    if (!field) {
        holanToast(uiText('noField'));
        return { ok: false };
    }

    const selection = fieldSelection(field);
    const original = selection || fieldText(field);
    if (!original.trim()) {
        holanToast(uiText('emptyField'));
        return { ok: false };
    }

    const toast = holanToast(uiText('working'), { sticky: true });
    let res = null;
    try {
        res = await api.runtime.sendMessage({
            type: 'rewriteText', mode: message.mode, text: original,
        });
    } catch (_) {}
    toast.remove();

    if (!res?.ok || !res.text) {
        holanToast('Holan: ' + (res?.error || uiText('failed')));
        return { ok: false };
    }

    replaceFieldText(field, res.text, !!selection);
    holanToast(uiText('done'));
    return { ok: true };
}

function fieldSelection(field) {
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
        const { selectionStart, selectionEnd, value } = field;
        if (selectionStart == null || selectionEnd == null || selectionStart === selectionEnd) return '';
        return value.slice(selectionStart, selectionEnd);
    }
    const sel = window.getSelection?.();
    if (!sel?.rangeCount || sel.isCollapsed) return '';
    return field.contains(sel.anchorNode) ? String(sel).trim() : '';
}

function fieldText(field) {
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) return field.value;
    return field.innerText || '';
}

function replaceFieldText(field, text, selectionOnly) {
    field.focus();
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
        if (!selectionOnly) field.setSelectionRange(0, field.value.length);
        if (!document.execCommand('insertText', false, text)) {
            // execCommand can be refused (some frameworks) — fall back hard.
            const { selectionStart, selectionEnd, value } = field;
            const start = selectionOnly ? selectionStart : 0;
            const end = selectionOnly ? selectionEnd : value.length;
            field.value = value.slice(0, start) + text + value.slice(end);
            field.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return;
    }
    // contenteditable host
    const sel = window.getSelection?.();
    if (!selectionOnly && sel) {
        const range = document.createRange();
        range.selectNodeContents(field);
        sel.removeAllRanges();
        sel.addRange(range);
    }
    if (!document.execCommand('insertText', false, text)) {
        field.innerText = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
    }
}

function uiText(key) {
    const fr = (document.documentElement.lang || navigator.language || '').toLowerCase().startsWith('fr');
    const texts = {
        working:    fr ? 'Holan rédige…' : 'Holan is writing…',
        done:       fr ? 'Texte remplacé — ⌘Z pour annuler' : 'Text replaced — ⌘Z to undo',
        failed:     fr ? 'échec de la génération' : 'generation failed',
        noField:    fr ? 'Holan : place le curseur dans un champ texte' : 'Holan: put the cursor in a text field',
        emptyField: fr ? 'Holan : le champ est vide' : 'Holan: the field is empty',
        translate:   fr ? 'Traduire avec Holan' : 'Translate with Holan',
        translating: fr ? 'Traduction…' : 'Translating…',
        copy:        fr ? 'Copier' : 'Copy',
    };
    return texts[key] || key;
}

// ── Inline selection translation ───────────────────────────
//  Selecting text on a page shows a small "⇄" button near the selection;
//  clicking it translates in place (bubble overlay) into the user's Holan
//  language. Can be turned off in the popup settings
//  (storage.local key `holan.inlineTranslate`).

const INLINE_TRANSLATE_KEY = 'holan.inlineTranslate';
let inlineTranslateEnabled = true;
let translateButton = null;
let translateBubble = null;

(async () => {
    try {
        const stored = USES_PROMISES
            ? (await api.storage.local.get(INLINE_TRANSLATE_KEY))?.[INLINE_TRANSLATE_KEY]
            : await new Promise(resolve =>
                chrome.storage.local.get(INLINE_TRANSLATE_KEY, r => resolve(r?.[INLINE_TRANSLATE_KEY])));
        inlineTranslateEnabled = stored !== 'off';
    } catch (_) {}
})();

api?.storage?.onChanged?.addListener((changes, area) => {
    if (area === 'local' && changes[INLINE_TRANSLATE_KEY]) {
        inlineTranslateEnabled = changes[INLINE_TRANSLATE_KEY].newValue !== 'off';
        if (!inlineTranslateEnabled) clearTranslateUI();
    }
});

document.addEventListener('mouseup', (event) => {
    if (translateBubble?.contains(event.target) || translateButton?.contains(event.target)) return;
    // Let the selection settle before measuring it.
    setTimeout(maybeShowTranslateButton, 10);
});
document.addEventListener('mousedown', (event) => {
    if (translateBubble?.contains(event.target) || translateButton?.contains(event.target)) return;
    clearTranslateUI();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') clearTranslateUI();
});
window.addEventListener('scroll', clearTranslateUI, { passive: true });

function maybeShowTranslateButton() {
    if (!inlineTranslateEnabled) return;
    const sel = window.getSelection?.();
    if (!sel?.rangeCount || sel.isCollapsed) return;
    const text = String(sel).trim();
    if (text.length < 2 || text.length > 1000) return;
    // Skip editable fields — the rewrite context menu covers those.
    if (editableFrom(sel.anchorNode?.parentElement)) return;

    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) return;

    clearTranslateUI();
    translateButton = document.createElement('button');
    translateButton.id = 'holan-translate-btn';
    translateButton.type = 'button';
    translateButton.textContent = '⇄';
    translateButton.title = uiText('translate');
    translateButton.style.cssText = [
        'position:fixed',
        `left:${Math.min(rect.right + 6, window.innerWidth - 40)}px`,
        `top:${Math.max(rect.top - 6, 8)}px`,
        'z-index:2147483647', 'width:26px', 'height:26px',
        'border:none', 'border-radius:13px', 'cursor:pointer',
        'background:rgba(20,20,22,0.92)', 'color:#fff',
        'font:600 13px/1 -apple-system,system-ui,sans-serif',
        'box-shadow:0 2px 12px rgba(0,0,0,0.3)',
    ].join(';');
    translateButton.addEventListener('click', () => translateSelection(text, rect));
    document.documentElement.appendChild(translateButton);
}

async function translateSelection(text, rect) {
    showTranslateBubble(uiText('translating'), rect, { loading: true });
    let res = null;
    try {
        res = await api.runtime.sendMessage({ type: 'translateText', text });
    } catch (_) {}
    if (!res?.ok || !res.text) {
        showTranslateBubble('Holan: ' + (res?.error || uiText('failed')), rect, {});
        return;
    }
    showTranslateBubble(res.text, rect, { copyable: true });
}

function showTranslateBubble(message, rect, options) {
    clearTranslateUI();
    translateBubble = document.createElement('div');
    translateBubble.id = 'holan-translate-bubble';
    const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
    const left = Math.min(Math.max(rect.left, 8), window.innerWidth - 340);
    translateBubble.style.cssText = [
        'position:fixed', `left:${left}px`, `top:${top}px`, 'z-index:2147483647',
        'max-width:330px', 'max-height:220px', 'overflow:auto',
        'padding:10px 12px', 'border-radius:12px',
        'background:rgba(20,20,22,0.95)', 'color:#fff',
        'font:400 13px/1.5 -apple-system,system-ui,sans-serif',
        'box-shadow:0 6px 28px rgba(0,0,0,0.35)',
        options.loading ? 'opacity:0.75' : '',
    ].filter(Boolean).join(';');

    const body = document.createElement('div');
    body.textContent = message;
    body.style.cssText = 'user-select:text;-webkit-user-select:text';
    translateBubble.appendChild(body);

    if (options.copyable) {
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.textContent = uiText('copy');
        copy.style.cssText = [
            'margin-top:8px', 'padding:4px 10px', 'border:none', 'border-radius:8px',
            'background:rgba(255,255,255,0.14)', 'color:#fff', 'cursor:pointer',
            'font:500 11.5px/1 -apple-system,system-ui,sans-serif',
        ].join(';');
        copy.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(message); copy.textContent = '✓'; } catch (_) {}
        });
        translateBubble.appendChild(copy);
    }
    document.documentElement.appendChild(translateBubble);
}

function clearTranslateUI() {
    translateButton?.remove(); translateButton = null;
    translateBubble?.remove(); translateBubble = null;
}

function holanToast(message, options = {}) {
    document.getElementById('holan-toast')?.remove();
    const node = document.createElement('div');
    node.id = 'holan-toast';
    node.textContent = message;
    node.style.cssText = [
        'position:fixed', 'right:16px', 'bottom:16px', 'z-index:2147483647',
        'max-width:320px', 'padding:10px 14px', 'border-radius:10px',
        'background:rgba(20,20,22,0.92)', 'color:#fff',
        'font:500 12.5px/1.4 -apple-system,system-ui,sans-serif',
        'box-shadow:0 4px 24px rgba(0,0,0,0.25)', 'pointer-events:none',
    ].join(';');
    document.documentElement.appendChild(node);
    if (!options.sticky) setTimeout(() => node.remove(), 2600);
    return node;
}

async function buildPageContext(light = false) {
    const context = {
        ok: true,
        title: document.title || '',
        url: location.href,
        favIconUrl: pageFaviconUrl(),
        selection: selectedText(),
        excerpt: pageExcerpt(),
    };
    // `light` skips the YouTube transcript fetch (used by the background's
    // per-tab history snapshots, taken on every navigation).
    if (!light) {
        const transcript = await youtubeTranscript();
        if (transcript) context.transcript = transcript;
    }
    return context;
}

// ── YouTube transcript ─────────────────────────────────────
//  On watch pages, pull the caption track so the assistant can summarize
//  the actual video instead of the page chrome. Fails silently — the
//  regular excerpt is used as fallback.

async function youtubeTranscript() {
    if (!/(^|\.)youtube\.com$/.test(location.hostname)) return '';
    if (!location.pathname.startsWith('/watch')) return '';

    try {
        // Re-fetch the watch page: YouTube is a SPA, so page globals and the
        // initial HTML can describe a previous video, while a same-origin
        // fetch of the current URL always matches it.
        const res = await fetch(location.href, { credentials: 'same-origin' });
        const html = await res.text();
        const tracks = extractCaptionTracks(html);
        if (!tracks?.length) return '';

        // Prefer human captions over auto-generated ones.
        const track = tracks.find(t => t.kind !== 'asr') || tracks[0];
        if (!track?.baseUrl) return '';

        const captionRes = await fetch(track.baseUrl + '&fmt=json3', { credentials: 'same-origin' });
        const data = await captionRes.json();
        const text = (data?.events || [])
            .flatMap(event => (event.segs || []).map(seg => seg.utf8 || ''))
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
        return text.slice(0, 15000);
    } catch (_) {
        return '';
    }
}

/// Locates the `"captionTracks": [...]` array in the watch page HTML and
/// parses it, scanning brackets with string/escape awareness (track names
/// may contain brackets, e.g. "[CC]").
function extractCaptionTracks(html) {
    const marker = '"captionTracks":';
    const markerIndex = html.indexOf(marker);
    if (markerIndex === -1) return null;

    const start = html.indexOf('[', markerIndex);
    if (start === -1) return null;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < html.length; i++) {
        const ch = html[i];
        if (escaped) { escaped = false; continue; }
        if (ch === '\\') { escaped = true; continue; }
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (ch === '[') depth += 1;
        else if (ch === ']') {
            depth -= 1;
            if (depth === 0) {
                try { return JSON.parse(html.slice(start, i + 1)); }
                catch (_) { return null; }
            }
        }
    }
    return null;
}

function selectedText() {
    return String(window.getSelection?.() || '').trim().slice(0, 8000);
}

function pageFaviconUrl() {
    const icons = Array.from(document.querySelectorAll('link[rel]'))
        .filter(link => {
            const rel = (link.getAttribute('rel') || '').toLowerCase();
            return rel.includes('icon') || rel.includes('apple-touch-icon') || rel.includes('mask-icon');
        })
        .sort((a, b) => iconScore(b) - iconScore(a));
    const href = icons[0]?.getAttribute('href');
    if (!href) return '';

    try {
        return new URL(href, location.href).href;
    } catch (_) {
        return '';
    }
}

function iconScore(link) {
    const rel = (link.getAttribute('rel') || '').toLowerCase();
    const sizes = (link.getAttribute('sizes') || '').match(/\d+/g) || [];
    const maxSize = Math.max(0, ...sizes.map(Number));
    const relScore = rel.includes('apple-touch-icon') ? 1000
        : rel.includes('shortcut') ? 500
        : rel.includes('icon') ? 700
        : 0;
    return relScore + maxSize;
}

function pageExcerpt() {
    const root = document.querySelector('main, article, [role="main"]') || document.body;
    if (!root) return '';

    const clone = root.cloneNode(true);
    clone.querySelectorAll('script, style, noscript, svg, canvas, iframe, nav, footer, aside').forEach(el => el.remove());

    return (clone.innerText || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 12000);
}
