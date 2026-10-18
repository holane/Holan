// ── Platform: Safari ──────────────────────────────────────
//  Prepended by build_extensions.py to background.js, popup.js and content.js.
//  Everything browser-specific in the shared sources branches on these values.

const PLATFORM = Object.freeze({
    name: 'safari',
    label: 'Safari',
    // Safari's `browser` namespace is promise-based.
    usesPromises: true,
    // The in-bundle Swift handler (SafariWebExtensionHandler) answers
    // `browser.runtime.sendNativeMessage(message)` — no host id. It syncs
    // prefs/conversations with the host app through the App Group and runs
    // Foundation Models generation, which the popup calls directly.
    nativeBridge: 'safari',
    nativeHost: null,
    // Holan is the toolbar popup (manifest `action.default_popup`).
    panel: 'popup',
    extensionsPage: 'Safari Settings › Extensions',
    exposesOsVersion: false,
});

const USES_PROMISES = PLATFORM.usesPromises;
const HAS_SAFARI_BRIDGE = PLATFORM.nativeBridge === 'safari';
