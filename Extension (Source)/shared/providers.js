// @no-prelude
// ══════════════════════════════════════════════════════════
//  Holan — model providers
//
//  The catalog the settings and the model picker show, the stored model
//  settings (provider, model per provider, API keys), and one streaming
//  client per cloud API. Loaded before popup.js (popup.html) and before
//  background.js (manifest `background.scripts`, or importScripts in the
//  Chrome service worker), so both share these globals.
//
//  Apple Intelligence stays the default: on-device, no key. Google, Mistral
//  and Anthropic need the user's own API key, which is kept in
//  storage.local and sent only to that provider's API.
// ══════════════════════════════════════════════════════════

const LOCAL_MODEL_SETTINGS_KEY = 'holan.modelSettings';

// Each provider offers its few newest models, not its whole catalog.
const MAX_MODELS_PER_PROVIDER = 3;

/** `models` is the fallback list; once a key is saved the provider's own
 *  model list (`fetchProviderModels`) replaces it. */
const PROVIDER_CATALOG = [
    {
        id: 'apple',
        label: 'Apple Intelligence',
        short: 'Apple',
        cloud: false,
        models: [{ id: 'apple-on-device', label: 'On-device model' }],
    },
    {
        id: 'google',
        label: 'Google Gemini',
        short: 'Gemini',
        cloud: true,
        keyUrl: 'https://aistudio.google.com/apikey',
        keyPlaceholder: 'AIza…',
        models: [
            { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
            { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (preview)' },
            { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
        ],
    },
    {
        id: 'mistral',
        label: 'Mistral AI',
        short: 'Mistral',
        cloud: true,
        keyUrl: 'https://console.mistral.ai/api-keys',
        keyPlaceholder: 'Mistral API key',
        models: [
            { id: 'mistral-medium-latest', label: 'Mistral Medium' },
            { id: 'mistral-large-latest', label: 'Mistral Large' },
            { id: 'mistral-small-latest', label: 'Mistral Small' },
        ],
    },
    {
        id: 'anthropic',
        label: 'Anthropic Claude',
        short: 'Claude',
        cloud: true,
        keyUrl: 'https://platform.claude.com/settings/keys',
        keyPlaceholder: 'sk-ant-…',
        models: [
            { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
            { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
            { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
        ],
    },
];

const DEFAULT_MODEL_SETTINGS = Object.freeze({
    provider: 'apple',
    // The model picked for each provider, so switching back keeps the choice.
    models: {},
    // provider id -> API key
    keys: {},
    // provider id -> [{ id, label }] from the provider's models endpoint
    fetched: {},
});

function providerById(id) {
    return PROVIDER_CATALOG.find(p => p.id === id) || PROVIDER_CATALOG[0];
}

function normalizeModelSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const obj = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
    return {
        provider: PROVIDER_CATALOG.some(p => p.id === src.provider) ? src.provider : DEFAULT_MODEL_SETTINGS.provider,
        models: { ...obj(src.models) },
        keys: { ...obj(src.keys) },
        // Lists saved before the cap held the whole catalog in no particular
        // order; drop them so they are fetched (and ranked) again.
        fetched: Object.fromEntries(Object.entries(obj(src.fetched))
            .filter(([, list]) => Array.isArray(list) && list.length <= MAX_MODELS_PER_PROVIDER)),
    };
}

/** The models to offer for a provider: the live list when we have one. */
function providerModels(settings, providerId) {
    const fetched = settings?.fetched?.[providerId];
    return Array.isArray(fetched) && fetched.length ? fetched : providerById(providerId).models;
}

/** The provider, model and key the next reply will use. */
function activeModel(settings) {
    const provider = providerById(settings?.provider);
    const models = providerModels(settings, provider.id);
    const chosen = settings?.models?.[provider.id];
    const model = models.find(m => m.id === chosen) || models[0];
    return {
        provider,
        model,
        key: provider.cloud ? String(settings?.keys?.[provider.id] || '').trim() : '',
    };
}

// ── Conversation shape shared by the clients ──────────────

/**
 * Every API wants turns that alternate and start with the user. The panel's
 * history can hold an error reply or two user turns in a row, so merge
 * same-role neighbours and drop a leading assistant turn.
 */
function alternatingTurns(history, prompt) {
    const turns = [];
    for (const item of [...(history || []), { role: 'user', text: prompt }]) {
        const text = String(item?.text || '').trim();
        if (!text) continue;
        const role = item.role === 'assistant' ? 'assistant' : 'user';
        if (!turns.length && role === 'assistant') continue;
        const last = turns[turns.length - 1];
        if (last && last.role === role) last.text += `\n\n${text}`;
        else turns.push({ role, text });
    }
    return turns;
}

// ── Streaming plumbing ────────────────────────────────────

/** Yields the JSON payload of every `data:` line of a server-sent event stream. */
async function* readServerSentEvents(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        let boundary;
        while ((boundary = buffer.search(/\r?\n\r?\n/)) !== -1) {
            const block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary).replace(/^\r?\n\r?\n/, '');
            const data = block
                .split(/\r?\n/)
                .filter(line => line.startsWith('data:'))
                .map(line => line.slice(5).trimStart())
                .join('\n');
            if (!data || data === '[DONE]') continue;
            try { yield JSON.parse(data); } catch (_) { /* keep-alive or partial noise */ }
        }
        if (done) return;
    }
}

class ProviderError extends Error {}

/** Turns a failed HTTP response into a message that names the fix. */
async function providerHttpError(provider, response) {
    let detail = '';
    try {
        const body = await response.json();
        detail = body?.error?.message || body?.message || body?.detail?.[0]?.msg || body?.detail || '';
    } catch (_) {}
    if (response.status === 401 || response.status === 403) {
        return new ProviderError(`${provider.label} rejected the API key. Check it in Holan's settings.`);
    }
    if (response.status === 404) {
        return new ProviderError(`${provider.label} doesn't offer this model to your key. Pick another model in the settings.`);
    }
    if (response.status === 429) {
        return new ProviderError(`${provider.label} rate limit or quota reached. Try again in a moment.`);
    }
    return new ProviderError(`${provider.label} error ${response.status}${detail ? `: ${detail}` : ''}`);
}

async function providerFetch(provider, url, init) {
    let response;
    try {
        response = await fetch(url, init);
    } catch (err) {
        if (err?.name === 'AbortError') throw err;
        throw new ProviderError(`Couldn't reach ${provider.label}. Check your connection.`);
    }
    if (!response.ok) throw await providerHttpError(provider, response);
    return response;
}

// ── Anthropic ─────────────────────────────────────────────

// Models that accept the server-side refusal fallback (`fallbacks: "default"`):
// when a safety classifier declines, the API reruns the request on a fallback
// model inside the same call instead of returning an empty refusal.
const ANTHROPIC_FALLBACK_MODELS = new Set(['claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);
// Models that take `output_config.effort`; short utility calls run at `low`.
const ANTHROPIC_EFFORT_MODELS = new Set([
    'claude-fable-5-1', 'claude-fable-5', 'claude-opus-5-5', 'claude-opus-5',
    'claude-opus-4-8', 'claude-opus-4-7', 'claude-sonnet-5-5', 'claude-sonnet-5', 'claude-haiku-5-5',
]);

function anthropicHeaders(key, beta) {
    return {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        // Required for calls from a browser context; the key is the user's own.
        'anthropic-dangerous-direct-browser-access': 'true',
        ...(beta ? { 'anthropic-beta': beta } : {}),
    };
}

async function streamAnthropic({ provider, model, key, system, turns, maxTokens, quick, signal, onText }) {
    const fallback = ANTHROPIC_FALLBACK_MODELS.has(model);
    const body = {
        model,
        // Thinking counts against max_tokens: leave room even for short replies.
        max_tokens: Math.max(maxTokens || 16000, 4096),
        system,
        messages: turns.map(t => ({ role: t.role, content: t.text })),
        stream: true,
        ...(fallback ? { fallbacks: 'default' } : {}),
        ...(quick && ANTHROPIC_EFFORT_MODELS.has(model) ? { output_config: { effort: 'low' } } : {}),
    };
    const response = await providerFetch(provider, 'https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: anthropicHeaders(key, fallback ? 'server-side-fallback-2026-07-01' : ''),
        body: JSON.stringify(body),
        signal,
    });

    let text = '';
    let stopReason = '';
    for await (const event of readServerSentEvents(response)) {
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
            text += event.delta.text || '';
            onText?.(text);
        } else if (event.type === 'message_delta' && event.delta?.stop_reason) {
            stopReason = event.delta.stop_reason;
        } else if (event.type === 'error') {
            throw new ProviderError(`${provider.label}: ${event.error?.message || 'stream error'}`);
        }
    }
    if (stopReason === 'refusal' && !text.trim()) {
        throw new ProviderError('Claude declined to answer this request.');
    }
    return text;
}

// ── Google Gemini ─────────────────────────────────────────

async function streamGoogle({ provider, model, key, system, turns, maxTokens, signal, onText }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const response = await providerFetch(provider, url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: turns.map(t => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.text }] })),
            // Gemini's thinking also spends output tokens.
            generationConfig: { maxOutputTokens: Math.max(maxTokens || 8192, 4096) },
        }),
        signal,
    });

    let text = '';
    let blocked = '';
    for await (const chunk of readServerSentEvents(response)) {
        if (chunk.error) throw new ProviderError(`${provider.label}: ${chunk.error.message || 'stream error'}`);
        const candidate = chunk.candidates?.[0];
        for (const part of candidate?.content?.parts || []) {
            if (part.text && !part.thought) text += part.text;
        }
        if (candidate?.content?.parts?.length) onText?.(text);
        if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
        if (candidate?.finishReason === 'SAFETY') blocked = 'SAFETY';
    }
    if (!text.trim() && blocked) throw new ProviderError(`Gemini blocked this request (${blocked}).`);
    return text;
}

// ── Mistral ───────────────────────────────────────────────

async function streamMistral({ provider, model, key, system, turns, maxTokens, signal, onText }) {
    const response = await providerFetch(provider, 'https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
            model,
            stream: true,
            max_tokens: maxTokens || 8192,
            messages: [
                { role: 'system', content: system },
                ...turns.map(t => ({ role: t.role, content: t.text })),
            ],
        }),
        signal,
    });

    let text = '';
    for await (const chunk of readServerSentEvents(response)) {
        const delta = chunk.choices?.[0]?.delta?.content;
        // Reasoning models send content as typed chunks rather than a string.
        const piece = typeof delta === 'string'
            ? delta
            : Array.isArray(delta) ? delta.filter(c => c?.type === 'text').map(c => c.text || '').join('') : '';
        if (piece) {
            text += piece;
            onText?.(text);
        }
    }
    return text;
}

/**
 * Streams one reply from a cloud provider. `onText` gets the accumulated
 * text after every chunk; the promise resolves with the final text.
 * `quick` marks short utility calls (titles, rewrites, proofreading).
 */
async function streamCloudReply({ settings, system, prompt, history, maxTokens, quick, signal, onText }) {
    const { provider, model, key } = activeModel(settings);
    if (!provider.cloud) throw new ProviderError('Apple Intelligence runs on-device, not through a cloud API.');
    if (!key) throw new ProviderError(`Add your ${provider.label} API key in Holan's settings.`);
    const turns = alternatingTurns(history, prompt);
    const args = { provider, model: model.id, key, system, turns, maxTokens, quick, signal, onText };
    const stream = { google: streamGoogle, mistral: streamMistral, anthropic: streamAnthropic }[provider.id];
    const text = await stream(args);
    if (!text.trim()) throw new ProviderError(`${provider.label} returned an empty response.`);
    return text;
}

// ── Model lists (doubles as the API key check) ────────────

const HIDDEN_MODEL = /embed|tts|audio|image|imagen|veo|live|transcri|ocr|moderation|aqa|robotics|computer-use/i;

/**
 * Gemini lists every release, preview and dated snapshot with no dates. Rank
 * by the version in the id (3.5 before 3.1), keep one entry per version and
 * tier (stable before preview, the plain id before a dated one).
 */
function newestGeminiModels(models) {
    const TIERS = ['pro', 'flash', 'flash-lite'];
    const byFamily = new Map();
    for (const model of models) {
        const m = /^gemini-(\d+(?:\.\d+)?)-(pro|flash-lite|flash)(?:-(preview|exp))?/.exec(model.id);
        if (!m) continue; // aliases such as gemini-flash-latest carry no version
        const family = `${m[1]}-${m[2]}`;
        const entry = { ...model, version: parseFloat(m[1]), tier: TIERS.indexOf(m[2]), preview: !!m[3] };
        const best = byFamily.get(family);
        if (!best || (best.preview && !entry.preview)
            || (best.preview === entry.preview && entry.id.length < best.id.length)) {
            byFamily.set(family, entry);
        }
    }
    return [...byFamily.values()]
        .sort((a, b) => b.version - a.version || a.tier - b.tier)
        .slice(0, MAX_MODELS_PER_PROVIDER)
        .map(({ id, label }) => ({ id, label }));
}

/**
 * Mistral's dated ids end in YYMM (mistral-medium-2508). The families with the
 * newest snapshot win, offered through their `-latest` alias when it exists.
 */
function newestMistralModels(models) {
    const ids = new Set(models.map(m => m.id));
    const newest = new Map(); // family -> YYMM
    for (const model of models) {
        const m = /^(.+)-(\d{4})$/.exec(model.id);
        if (!m) continue;
        const date = Number(m[2]);
        if (date > (newest.get(m[1]) || 0)) newest.set(m[1], date);
    }
    const title = family => family.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const ranked = [...newest.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, MAX_MODELS_PER_PROVIDER)
        .map(([family, date]) => ({
            id: ids.has(`${family}-latest`) ? `${family}-latest` : `${family}-${date}`,
            label: title(family),
        }));
    if (ranked.length) return ranked;
    return models.filter(m => m.id.endsWith('-latest')).slice(0, MAX_MODELS_PER_PROVIDER);
}

async function fetchProviderModels(providerId, rawKey) {
    const provider = providerById(providerId);
    const key = String(rawKey || '').trim();
    if (!provider.cloud || !key) return provider.models;

    if (provider.id === 'google') {
        const response = await providerFetch(provider,
            'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
            { headers: { 'x-goog-api-key': key } });
        const body = await response.json();
        return newestGeminiModels((body.models || [])
            .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
            .map(m => ({ id: String(m.name || '').replace(/^models\//, ''), label: m.displayName || m.name }))
            .filter(m => m.id.startsWith('gemini') && !HIDDEN_MODEL.test(m.id)));
    }

    if (provider.id === 'mistral') {
        const response = await providerFetch(provider, 'https://api.mistral.ai/v1/models',
            { headers: { authorization: `Bearer ${key}` } });
        const body = await response.json();
        return newestMistralModels((body.data || [])
            .filter(m => m?.capabilities?.completion_chat !== false && !HIDDEN_MODEL.test(m.id || ''))
            .map(m => ({ id: m.id, label: m.name && m.name !== m.id ? m.name : m.id })));
    }

    const response = await providerFetch(provider, 'https://api.anthropic.com/v1/models?limit=100',
        { headers: anthropicHeaders(key) });
    const body = await response.json();
    // Newest first by release date.
    return (body.data || [])
        .slice()
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        .slice(0, MAX_MODELS_PER_PROVIDER)
        .map(m => ({ id: m.id, label: m.display_name || m.id }));
}
