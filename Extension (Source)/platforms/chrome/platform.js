// ── Platform: Chrome ──────────────────────────────────────
//  Prepended by build_extensions.py to background.js, popup.js and content.js.
//  Everything browser-specific in the shared sources branches on these values.

const PLATFORM = Object.freeze({
    name: 'chrome',
    label: 'Chrome',
    // `chrome.*` is callback-based; there is no promise-returning `browser`.
    usesPromises: false,
    // Generation goes through the stdio native-messaging host
    // (`macOS (Native Host)/`), reached with connectNative / sendNativeMessage.
    nativeBridge: 'stdioHost',
    nativeHost: 'com.davidamz.holan',
    // Holan lives in the side panel (manifest `side_panel`).
    panel: 'sidePanel',
    // Where to reload the extension so the browser re-reads the manifest.
    extensionsPage: 'chrome://extensions',
    // User-Agent Client Hints expose the real macOS version.
    exposesOsVersion: true,
});

const USES_PROMISES = PLATFORM.usesPromises;
// Only Safari has the in-bundle Swift bridge (`browser.runtime.sendNativeMessage`
// with no host id). It syncs prefs/conversations with the host app and runs
// generation straight from the popup.
const HAS_SAFARI_BRIDGE = PLATFORM.nativeBridge === 'safari';
