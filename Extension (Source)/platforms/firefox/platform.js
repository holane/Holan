// ── Platform: Firefox ─────────────────────────────────────
//  Prepended by build_extensions.py to background.js, popup.js and content.js.
//  Everything browser-specific in the shared sources branches on these values.

const PLATFORM = Object.freeze({
    name: 'firefox',
    label: 'Firefox',
    // Firefox's `browser` namespace is promise-based throughout.
    usesPromises: true,
    // Generation goes through the stdio native-messaging host
    // (`macOS (Native Host)/`), reached with connectNative / sendNativeMessage.
    nativeBridge: 'stdioHost',
    nativeHost: 'com.davidamz.holan',
    // Holan is the toolbar popup (manifest `action.default_popup`), like Safari.
    panel: 'popup',
    // Where to reload the extension so the browser re-reads the manifest.
    extensionsPage: 'about:debugging',
    // Firefox ships no User-Agent Client Hints and freezes the macOS version in
    // the user-agent string, so the OS version is unreadable.
    exposesOsVersion: false,
});

const USES_PROMISES = PLATFORM.usesPromises;
// Firefox exposes the promise-based `browser` namespace, but only the Safari
// build has the in-bundle Swift bridge — so keep the two apart explicitly
// instead of sniffing the namespace. (The stdio native host used for
// generation is a separate thing entirely.)
const HAS_SAFARI_BRIDGE = PLATFORM.nativeBridge === 'safari';
