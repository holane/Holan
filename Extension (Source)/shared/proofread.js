// @no-prelude
// ══════════════════════════════════════════════════════════
//  Holan — live proofreading in page text fields
//
//  While the user types in a textarea, a text input or a contenteditable
//  area, the field's text is sent (after a short pause) to the background,
//  which asks the on-device model for spelling, grammar and punctuation
//  mistakes. Each mistake comes back as a verbatim excerpt plus its fix, so
//  it can be located in the text and underlined:
//    • textarea / input — a transparent "mirror" laid over the field copies
//      its text layout and carries the wavy underlines (form controls cannot
//      style their own text);
//    • contenteditable — the CSS Custom Highlight API underlines the real
//      text ranges without touching the page's DOM.
//  Clicking an underlined word opens a suggestion bubble; a badge in the
//  corner of the field shows the count and offers "Fix all". Fixes go
//  through execCommand('insertText') so the browser's undo keeps working.
//
//  Loaded after content.js and shares its global scope: `api` and
//  `USES_PROMISES` come from there (hence the @no-prelude marker).
//  Settings: storage.local `holan.proofread` ('on' | 'off') and
//  `holan.proofreadDisabledSites` (hostnames).
// ══════════════════════════════════════════════════════════

(() => {
    if (window.top !== window || !api?.runtime?.sendMessage) return;

    const ENABLED_KEY = 'holan.proofread';
    const DISABLED_SITES_KEY = 'holan.proofreadDisabledSites';
    const PREFS_KEY = 'holan.preferences';

    const DEBOUNCE_MS = 1100;
    const MIN_CHARS = 8;
    const MAX_CHARS = 2000; // matches PROOFREAD_MAX_CHARS in background.js
    const COLORS = { spelling: '#FF3B30', grammar: '#0A84FF', punctuation: '#FF9F0A' };

    const TEXTS = {
        en: {
            spelling: 'Spelling', grammar: 'Grammar', punctuation: 'Punctuation',
            ignore: 'Ignore', fixAll: 'Fix all', retry: 'Retry',
            checking: 'Checking…', noIssues: 'No mistakes found',
            failed: 'Could not check this text', disableSite: 'Turn off on this site',
            count: n => (n === 1 ? '1 correction' : `${n} corrections`),
            badgeTitle: 'Holan proofreading',
        },
        fr: {
            spelling: 'Orthographe', grammar: 'Grammaire', punctuation: 'Ponctuation',
            ignore: 'Ignorer', fixAll: 'Tout corriger', retry: 'Réessayer',
            checking: 'Analyse…', noIssues: 'Aucune faute détectée',
            failed: "Impossible d'analyser ce texte", disableSite: 'Désactiver sur ce site',
            count: n => (n === 1 ? '1 correction' : `${n} corrections`),
            badgeTitle: 'Correction Holan',
        },
    };

    let enabled = true;
    let disabledSites = [];
    let language = 'en';
    const t = key => (TEXTS[language] || TEXTS.en)[key] ?? TEXTS.en[key];
    const siteDisabled = () => disabledSites.includes(location.hostname);

    // ── Extension plumbing ──────────────────────────────────

    function storageGet(keys) {
        try {
            if (USES_PROMISES) return api.storage.local.get(keys).catch(() => ({}));
            return new Promise(resolve => chrome.storage.local.get(keys, r => resolve(r || {})));
        } catch (_) {
            return Promise.resolve({});
        }
    }

    function storageSet(items) {
        try {
            if (USES_PROMISES) return api.storage.local.set(items).catch(() => {});
            return new Promise(resolve => chrome.storage.local.set(items, resolve));
        } catch (_) {
            return Promise.resolve();
        }
    }

    function sendToBackground(message) {
        try {
            if (USES_PROMISES) return api.runtime.sendMessage(message).catch(() => null);
            return new Promise(resolve => chrome.runtime.sendMessage(message, res => {
                void chrome.runtime.lastError; // a closed worker is not an error here
                resolve(res || null);
            }));
        } catch (_) {
            return Promise.resolve(null);
        }
    }

    function applySettings(values) {
        if (ENABLED_KEY in values) enabled = values[ENABLED_KEY] !== 'off';
        if (DISABLED_SITES_KEY in values) {
            disabledSites = Array.isArray(values[DISABLED_SITES_KEY]) ? values[DISABLED_SITES_KEY] : [];
        }
        if (PREFS_KEY in values) language = values[PREFS_KEY]?.language === 'fr' ? 'fr' : 'en';
        if ((!enabled || siteDisabled()) && active) deactivate(true);
    }

    storageGet([ENABLED_KEY, DISABLED_SITES_KEY, PREFS_KEY]).then(applySettings);
    api.storage?.onChanged?.addListener((changes, area) => {
        if (area !== 'local') return;
        const values = {};
        for (const key of [ENABLED_KEY, DISABLED_SITES_KEY, PREFS_KEY]) {
            if (changes[key]) values[key] = changes[key].newValue;
        }
        applySettings(values);
    });

    // ── Which fields we proofread ───────────────────────────

    function proofreadableFrom(node) {
        if (!(node instanceof Element) || node === host || host?.contains(node)) return null;
        if (node.closest('.cm-editor, .CodeMirror, .monaco-editor, .ace_editor')) return null;

        let field = null;
        if (node instanceof HTMLTextAreaElement) field = node;
        else if (node instanceof HTMLInputElement) {
            if ((node.getAttribute('type') || 'text').toLowerCase() === 'text') field = node;
        } else if (node.isContentEditable) {
            field = node;
            while (field.parentElement?.isContentEditable) field = field.parentElement;
        }
        if (!field) return null;
        if (field.readOnly || field.disabled) return null;
        if (field.getAttribute('spellcheck') === 'false') return null;
        const role = (field.getAttribute('role') || '').toLowerCase();
        if (role === 'combobox' || role === 'searchbox') return null;
        return field;
    }

    const isPlain = field => field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement;

    // ── Text model ──────────────────────────────────────────
    //  Plain fields: the value. Rich fields: the text nodes concatenated, with
    //  a virtual "\n" between blocks so sentences don't run together, plus the
    //  segments needed to map an offset back to (text node, offset).

    const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
        'BLOCKQUOTE', 'PRE', 'TR', 'TABLE', 'SECTION', 'ARTICLE']);

    function readModel(field) {
        if (isPlain(field)) return { text: field.value, segments: null };
        let text = '';
        const segments = [];
        const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.nodeType === Node.TEXT_NODE) {
                segments.push({ node, start: text.length, end: text.length + node.data.length });
                text += node.data;
            } else if (node.tagName === 'BR' || (BLOCK_TAGS.has(node.tagName) && text && !text.endsWith('\n'))) {
                text += '\n';
            }
        }
        return { text, segments };
    }

    function pointAt(segments, offset, preferNext) {
        for (const seg of segments) {
            const inside = preferNext ? offset >= seg.start && offset < seg.end
                                      : offset > seg.start && offset <= seg.end;
            if (inside) return { node: seg.node, offset: offset - seg.start };
        }
        return null;
    }

    function rangeFor(model, start, end) {
        const a = pointAt(model.segments, start, true);
        const b = pointAt(model.segments, end, false);
        if (!a || !b) return null;
        const range = document.createRange();
        range.setStart(a.node, a.offset);
        range.setEnd(b.node, b.offset);
        return range;
    }

    // ── Locating issues ─────────────────────────────────────
    //  Issues carry no offsets: they are found again in the current text on
    //  every render, so underlines follow the text while the user keeps typing.

    const WORD_CHAR = /[\p{L}\p{N}]/u;
    const issueKey = issue => `${issue.error}\u0000${issue.fix}`;

    function locate(text, issues, ignored) {
        const taken = [];
        const found = [];
        for (const issue of issues) {
            if (ignored.has(issueKey(issue))) continue;
            const needle = issue.error;
            for (let from = 0; ;) {
                const start = text.indexOf(needle, from);
                if (start === -1) break;
                const end = start + needle.length;
                from = start + 1;
                const cutsWord = (WORD_CHAR.test(needle[0]) && WORD_CHAR.test(text[start - 1] || ''))
                    || (WORD_CHAR.test(needle[needle.length - 1]) && WORD_CHAR.test(text[end] || ''));
                if (cutsWord || taken.some(([s, e]) => start < e && end > s)) continue;
                taken.push([start, end]);
                found.push({ issue, start, end });
                break;
            }
        }
        return found.sort((a, b) => a.start - b.start);
    }

    // ── Shadow UI root ──────────────────────────────────────

    let host = null;
    let shadow = null;
    let mirror = null;
    let badge = null;
    let popover = null;

    const UI_CSS = `
        :host { all: initial; }
        .mirror { position: fixed; margin: 0; overflow: hidden; pointer-events: none;
                  color: transparent; background: transparent; border-color: transparent;
                  z-index: 1; box-sizing: border-box; }
        .mirror.single { display: flex; align-items: center; }
        .mirror .line { white-space: pre; }
        .mark { text-decoration: underline wavy var(--c); text-decoration-thickness: 1.5px;
                text-underline-offset: 3px; text-decoration-skip-ink: none;
                background: color-mix(in srgb, var(--c) 12%, transparent); border-radius: 2px; }
        .badge { position: fixed; z-index: 2; width: 22px; height: 22px; padding: 0; border: none;
                 border-radius: 11px; cursor: pointer; display: flex; align-items: center;
                 justify-content: center; color: #fff; background: #8e8e93;
                 font: 700 11px/1 -apple-system, system-ui, sans-serif;
                 box-shadow: 0 1px 6px rgba(0,0,0,.28); transition: transform .12s ease; }
        .badge:hover { transform: scale(1.12); }
        .badge.issues { background: #FF3B30; }
        .badge.clean { background: #34C759; }
        .badge.checking::after { content: ''; width: 10px; height: 10px; border-radius: 50%;
                 border: 2px solid rgba(255,255,255,.35); border-top-color: #fff;
                 animation: spin .8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .pop { position: fixed; z-index: 3; width: 290px; max-height: 320px; overflow: auto;
               padding: 10px; border-radius: 12px; box-sizing: border-box;
               background: rgba(20,20,22,.96); color: #fff;
               font: 400 13px/1.45 -apple-system, system-ui, sans-serif;
               box-shadow: 0 8px 30px rgba(0,0,0,.35); }
        .head { display: flex; align-items: center; gap: 6px; margin-bottom: 6px;
                font-size: 11.5px; font-weight: 600; color: rgba(255,255,255,.65); }
        .dot { width: 8px; height: 8px; border-radius: 4px; background: var(--c); flex: none; }
        .row { display: block; width: 100%; text-align: left; padding: 7px 8px; margin: 0 0 4px;
               border: none; border-radius: 8px; background: rgba(255,255,255,.06); color: #fff;
               font: inherit; cursor: pointer; }
        .row:hover { background: rgba(255,255,255,.13); }
        .from { color: #ff8a80; text-decoration: line-through; }
        .to { color: #7ee2a0; font-weight: 600; }
        .why { display: block; margin-top: 2px; font-size: 11.5px; color: rgba(255,255,255,.6); }
        .fix { display: block; width: 100%; padding: 8px 10px; border: none; border-radius: 8px;
               background: #0A84FF; color: #fff; font: 600 13px/1.2 -apple-system, system-ui, sans-serif;
               text-align: left; cursor: pointer; }
        .fix:hover { background: #2a95ff; }
        .actions { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
        .btn { padding: 5px 10px; border: none; border-radius: 7px; cursor: pointer;
               background: rgba(255,255,255,.12); color: #fff;
               font: 500 12px/1.2 -apple-system, system-ui, sans-serif; }
        .btn:hover { background: rgba(255,255,255,.2); }
        .btn.primary { background: #0A84FF; }
        .note { color: rgba(255,255,255,.75); }
    `;

    const PAGE_CSS = Object.entries(COLORS).map(([type, color]) =>
        `::highlight(holan-proof-${type}) { text-decoration: underline wavy ${color};`
        + ` text-decoration-thickness: 1.5px; text-underline-offset: 3px;`
        + ` background-color: color-mix(in srgb, ${color} 12%, transparent); }`).join('\n');

    function ensureUI() {
        if (host?.isConnected) return;
        host = document.createElement('holan-proofread');
        host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647';
        shadow = host.attachShadow({ mode: 'closed' });
        const style = document.createElement('style');
        style.textContent = UI_CSS;
        shadow.appendChild(style);
        // Keep the caret in the field while the user clicks our UI.
        shadow.addEventListener('mousedown', event => event.preventDefault());
        document.documentElement.appendChild(host);

        if (!document.getElementById('holan-proofread-style')) {
            const pageStyle = document.createElement('style');
            pageStyle.id = 'holan-proofread-style';
            pageStyle.textContent = PAGE_CSS;
            (document.head || document.documentElement).appendChild(pageStyle);
        }
    }

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    // ── Per-field state ─────────────────────────────────────

    const states = new WeakMap();
    let active = null; // state of the focused field

    function stateFor(field) {
        let state = states.get(field);
        if (!state) {
            state = {
                field, issues: [], ignored: new Set(), status: 'idle', error: '',
                lastChecked: null, seq: 0, timer: 0, located: [], renderKey: '',
            };
            states.set(field, state);
        }
        return state;
    }

    function activate(field) {
        if (active?.field === field) return;
        if (active) deactivate(false);
        ensureUI();
        active = stateFor(field);
        active.renderKey = '';
        render();
        schedule(active, 250);
        startTracking();
    }

    function deactivate(clearState) {
        if (!active) return;
        clearTimeout(active.timer);
        if (clearState) states.delete(active.field);
        active = null;
        closePopover();
        mirror?.remove(); mirror = null;
        badge?.remove(); badge = null;
        clearHighlights();
    }

    // ── Checking ────────────────────────────────────────────

    function schedule(state, delay = DEBOUNCE_MS) {
        clearTimeout(state.timer);
        state.timer = setTimeout(() => runCheck(state), delay);
    }

    function checkWindow(state, text) {
        if (text.length <= MAX_CHARS) return text;
        // Long text: check the stretch around the caret, starting on a line or
        // sentence boundary.
        const caret = isPlain(state.field) ? (state.field.selectionStart ?? 0) : text.length;
        let start = Math.max(0, Math.min(caret - MAX_CHARS / 2, text.length - MAX_CHARS));
        const boundary = text.slice(0, start).search(/[.!?\n][^.!?\n]*$/);
        if (boundary !== -1 && start - boundary < 300) start = boundary + 1;
        return text.slice(start, start + MAX_CHARS);
    }

    async function runCheck(state) {
        if (!enabled || siteDisabled() || !state.field.isConnected) return;
        const { text } = readModel(state.field);
        if (text === state.lastChecked && state.status !== 'error') return;

        const words = text.trim().split(/\s+/).filter(Boolean).length;
        if (text.trim().length < MIN_CHARS || words < 2) {
            Object.assign(state, { issues: [], status: 'idle', error: '', lastChecked: text });
            if (state === active) render();
            return;
        }

        const seq = ++state.seq;
        state.status = 'checking';
        if (state === active) renderBadge();

        const res = await sendToBackground({ type: 'proofreadText', text: checkWindow(state, text) });
        if (seq !== state.seq) return; // a newer check superseded this one

        state.lastChecked = text;
        if (res?.ok) {
            Object.assign(state, { issues: res.issues || [], status: 'done', error: '' });
        } else {
            Object.assign(state, { status: 'error', error: res?.error || '' });
        }
        if (state === active) {
            state.renderKey = '';
            render();
        }
    }

    // ── Rendering ───────────────────────────────────────────

    function render() {
        if (!active) return;
        const model = readModel(active.field);
        active.located = locate(model.text, active.issues, active.ignored);
        const key = model.text + '\u0001' + active.located.map(l => `${l.start}:${l.end}:${l.issue.type}`).join(',');
        if (key !== active.renderKey) {
            active.renderKey = key;
            if (isPlain(active.field)) renderMirror(model.text);
            else renderHighlights(model);
        }
        renderBadge();
        position();
    }

    const MIRRORED_STYLES = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant',
        'fontStretch', 'fontKerning', 'fontFeatureSettings', 'letterSpacing', 'wordSpacing',
        'lineHeight', 'textAlign', 'textIndent', 'textTransform', 'tabSize', 'direction',
        'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
        'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle',
        'overflowWrap', 'wordBreak', 'hyphens'];

    function renderMirror(text) {
        const field = active.field;
        if (!mirror) {
            mirror = el('div', 'mirror');
            shadow.appendChild(mirror);
        }
        const single = field instanceof HTMLInputElement;
        mirror.classList.toggle('single', single);

        const cs = getComputedStyle(field);
        for (const prop of MIRRORED_STYLES) mirror.style[prop] = cs[prop];
        mirror.style.whiteSpace = single ? 'pre' : 'pre-wrap';
        if (!single) mirror.style.overflowWrap = cs.overflowWrap === 'normal' ? 'break-word' : cs.overflowWrap;

        const content = single ? el('span', 'line') : document.createDocumentFragment();
        let cursor = 0;
        active.located.forEach((loc, index) => {
            content.append(text.slice(cursor, loc.start));
            const mark = el('span', 'mark', text.slice(loc.start, loc.end));
            mark.style.setProperty('--c', COLORS[loc.issue.type]);
            mark.dataset.index = String(index);
            content.append(mark);
            cursor = loc.end;
        });
        // A trailing newline only takes up a line when something follows it.
        content.append(text.slice(cursor) + (single ? '' : '\u200b'));
        mirror.replaceChildren(content);
        lastGeometry = ''; // the styles above reset padding and scroll; re-apply
    }

    function clearHighlights() {
        if (typeof CSS === 'undefined' || !CSS.highlights) return;
        for (const type of Object.keys(COLORS)) CSS.highlights.delete(`holan-proof-${type}`);
    }

    function renderHighlights(model) {
        for (const loc of active.located) loc.range = rangeFor(model, loc.start, loc.end);
        if (typeof CSS === 'undefined' || !CSS.highlights || typeof Highlight === 'undefined') return;
        for (const type of Object.keys(COLORS)) {
            const ranges = active.located.filter(l => l.issue.type === type && l.range).map(l => l.range);
            if (ranges.length) CSS.highlights.set(`holan-proof-${type}`, new Highlight(...ranges));
            else CSS.highlights.delete(`holan-proof-${type}`);
        }
    }

    function renderBadge() {
        if (!active) return;
        const { status, located } = active;
        const visible = status !== 'idle' || located.length > 0;
        if (!visible) { badge?.remove(); badge = null; return; }
        if (!badge) {
            badge = el('button', 'badge');
            badge.type = 'button';
            badge.addEventListener('click', () => (popover?.dataset.kind === 'panel' ? closePopover() : openPanel()));
            shadow.appendChild(badge);
        }
        badge.title = t('badgeTitle');
        badge.className = 'badge';
        badge.textContent = '';
        if (status === 'checking') badge.classList.add('checking');
        else if (located.length) { badge.classList.add('issues'); badge.textContent = String(Math.min(located.length, 99)); }
        else if (status === 'error') badge.textContent = '!';
        else { badge.classList.add('clean'); badge.textContent = '✓'; }
        position();
    }

    // ── Geometry ────────────────────────────────────────────

    let tracking = 0;
    let lastGeometry = '';

    function startTracking() {
        if (tracking) return;
        const tick = () => {
            if (!active) { tracking = 0; lastGeometry = ''; return; }
            position();
            tracking = requestAnimationFrame(tick);
        };
        tracking = requestAnimationFrame(tick);
    }

    function position() {
        if (!active) return;
        const field = active.field;
        const rect = field.getBoundingClientRect();
        const geometry = [rect.left, rect.top, rect.width, rect.height, field.scrollTop, field.scrollLeft].join(',');
        const changed = geometry !== lastGeometry;
        lastGeometry = geometry;
        const offscreen = rect.bottom < 0 || rect.top > innerHeight || rect.width === 0;

        if (mirror && changed) {
            Object.assign(mirror.style, {
                left: `${rect.left}px`, top: `${rect.top}px`,
                width: `${rect.width}px`, height: `${rect.height}px`,
                display: offscreen ? 'none' : '',
            });
            if (field instanceof HTMLTextAreaElement) {
                // Leave room for the field's own scrollbar so lines wrap alike.
                const cs = getComputedStyle(field);
                const scrollbar = field.offsetWidth - field.clientWidth
                    - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
                mirror.style.paddingRight = `${parseFloat(cs.paddingRight) + Math.max(0, scrollbar)}px`;
            }
            mirror.scrollTop = field.scrollTop;
            mirror.scrollLeft = field.scrollLeft;
        }

        if (badge) {
            const size = 22;
            const inset = 5;
            const left = Math.min(rect.right - size - inset, innerWidth - size - 4);
            const top = rect.height < 44
                ? rect.top + (rect.height - size) / 2
                : Math.min(rect.bottom - size - inset, innerHeight - size - 4);
            badge.style.left = `${Math.max(4, left)}px`;
            badge.style.top = `${Math.max(4, top)}px`;
            badge.style.display = offscreen ? 'none' : 'flex';
        }
    }

    function rectsOf(loc) {
        if (isPlain(active.field)) {
            const mark = mirror?.querySelector(`.mark[data-index="${active.located.indexOf(loc)}"]`);
            return mark ? Array.from(mark.getClientRects()) : [];
        }
        return loc.range ? Array.from(loc.range.getClientRects()) : [];
    }

    function locatedAt(x, y) {
        return active?.located.find(loc =>
            rectsOf(loc).some(r => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 2 && y <= r.bottom + 3));
    }

    // ── Popovers ────────────────────────────────────────────

    function closePopover() {
        popover?.remove();
        popover = null;
    }

    function placePopover(anchor) {
        const width = 290;
        const left = Math.min(Math.max(8, anchor.left), innerWidth - width - 8);
        popover.style.left = `${left}px`;
        const height = popover.offsetHeight;
        const below = anchor.bottom + 6;
        popover.style.top = `${below + height > innerHeight - 8 ? Math.max(8, anchor.top - height - 6) : below}px`;
    }

    function openBubble(loc) {
        closePopover();
        const { issue } = loc;
        popover = el('div', 'pop');
        popover.dataset.kind = 'bubble';

        const head = el('div', 'head');
        const dot = el('span', 'dot');
        dot.style.setProperty('--c', COLORS[issue.type]);
        head.append(dot, t(issue.type));
        popover.append(head);

        const fix = el('button', 'fix', issue.fix || '∅');
        fix.type = 'button';
        fix.addEventListener('click', () => { closePopover(); applyFix(loc.issue); });
        popover.append(fix);
        if (issue.why) popover.append(el('span', 'why', issue.why));

        const actions = el('div', 'actions');
        const ignore = el('button', 'btn', t('ignore'));
        ignore.type = 'button';
        ignore.addEventListener('click', () => {
            active.ignored.add(issueKey(issue));
            closePopover();
            render();
        });
        actions.append(ignore);
        popover.append(actions);

        shadow.append(popover);
        const rects = rectsOf(loc);
        placePopover(rects[rects.length - 1] || active.field.getBoundingClientRect());
    }

    function openPanel() {
        closePopover();
        if (!active) return;
        popover = el('div', 'pop');
        popover.dataset.kind = 'panel';
        const { located, status } = active;

        if (status === 'checking') {
            popover.append(el('div', 'note', t('checking')));
        } else if (status === 'error' && !located.length) {
            popover.append(el('div', 'note', t('failed')));
            if (active.error) popover.append(el('span', 'why', active.error));
        } else if (!located.length) {
            popover.append(el('div', 'note', `✓ ${t('noIssues')}`));
        } else {
            popover.append(el('div', 'head', t('count')(located.length)));
            for (const loc of located) {
                const row = el('button', 'row');
                row.type = 'button';
                row.append(el('span', 'from', loc.issue.error), ' → ', el('span', 'to', loc.issue.fix || '∅'));
                if (loc.issue.why) row.append(el('span', 'why', loc.issue.why));
                row.addEventListener('click', () => { applyFix(loc.issue); openPanel(); });
                popover.append(row);
            }
        }

        const actions = el('div', 'actions');
        if (located.length > 1) {
            const all = el('button', 'btn primary', `${t('fixAll')} (${located.length})`);
            all.type = 'button';
            all.addEventListener('click', () => { closePopover(); applyAll(); });
            actions.append(all);
        }
        if (status === 'error') {
            const retry = el('button', 'btn', t('retry'));
            retry.type = 'button';
            retry.addEventListener('click', () => { closePopover(); active.lastChecked = null; runCheck(active); });
            actions.append(retry);
        }
        const off = el('button', 'btn', t('disableSite'));
        off.type = 'button';
        off.addEventListener('click', async () => {
            const sites = Array.from(new Set([...disabledSites, location.hostname]));
            deactivate(true);
            await storageSet({ [DISABLED_SITES_KEY]: sites });
        });
        actions.append(off);
        popover.append(actions);

        shadow.append(popover);
        const anchor = badge?.getBoundingClientRect() || active.field.getBoundingClientRect();
        placePopover({ left: anchor.right - 290, right: anchor.right, top: anchor.top, bottom: anchor.bottom });
    }

    // ── Applying fixes ──────────────────────────────────────

    function replaceRange(field, start, end, replacement) {
        field.focus();
        if (isPlain(field)) {
            field.setSelectionRange(start, end);
            if (!document.execCommand('insertText', false, replacement)) {
                field.setRangeText(replacement, start, end, 'end');
                field.dispatchEvent(new Event('input', { bubbles: true }));
            }
            return true;
        }
        const range = rangeFor(readModel(field), start, end);
        if (!range) return false;
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        if (!document.execCommand('insertText', false, replacement)) {
            range.deleteContents();
            range.insertNode(document.createTextNode(replacement));
            field.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return true;
    }

    /** Re-locates the issue in the current text first: the DOM may have moved
     *  since the underline was drawn. */
    function applyFix(issue) {
        if (!active) return false;
        const field = active.field;
        const loc = locate(readModel(field).text, [issue], active.ignored)[0];
        if (!loc || !replaceRange(field, loc.start, loc.end, issue.fix)) return false;
        active.issues = active.issues.filter(i => i !== issue);
        active.renderKey = '';
        render();
        return true;
    }

    function applyAll() {
        if (!active) return;
        // Last first, so each fix leaves the earlier offsets untouched.
        const ordered = locate(readModel(active.field).text, active.issues, active.ignored)
            .sort((a, b) => b.start - a.start);
        for (const loc of ordered) applyFix(loc.issue);
    }

    // ── Events ──────────────────────────────────────────────

    const usable = () => enabled && !siteDisabled();

    document.addEventListener('focusin', event => {
        if (!usable()) return;
        const field = proofreadableFrom(event.composedPath?.()[0] || event.target);
        if (field) activate(field);
    }, true);

    document.addEventListener('focusout', () => {
        // Focus moving into our own UI never happens (mousedown is cancelled),
        // so anything else that takes focus away ends the session.
        setTimeout(() => {
            if (!active) return;
            const focused = document.activeElement;
            if (focused !== active.field && !active.field.contains(focused)) deactivate(false);
        }, 120);
    }, true);

    document.addEventListener('input', event => {
        if (!active) return;
        const target = event.composedPath?.()[0] || event.target;
        if (target !== active.field && !active.field.contains(target)) return;
        closePopover();
        render();
        schedule(active);
    }, true);

    document.addEventListener('click', event => {
        if (!active || popover?.contains?.(event.target)) return;
        const target = event.composedPath?.()[0] || event.target;
        if (target !== active.field && !active.field.contains(target)) return;
        const loc = locatedAt(event.clientX, event.clientY);
        if (loc) openBubble(loc);
        else closePopover();
    }, true);

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && popover) closePopover();
    }, true);

    window.addEventListener('scroll', event => {
        // The field's own scroll moves the underlines, not the popover anchor.
        if (popover && event.target !== active?.field && event.target !== host) closePopover();
    }, { capture: true, passive: true });

    window.addEventListener('resize', closePopover, { passive: true });
})();
