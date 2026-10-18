# Holan

Holan is a multi-platform Apple project that pairs a native SwiftUI chat app with a Safari Web Extension. The macOS app is a Gemini-powered chat client; the extension is a Safari companion that ships alongside it on macOS and iOS. The two targets share preferences (API key, model, language, theme) through an App Group so settings stay in sync.

## Project structure

The Xcode project (`Holan.xcodeproj`) is organised into four target groups, following Apple's standard cross-platform Safari extension template.

- `macOS (App)` — the SwiftUI host app. Includes `HolanApp`, `ContentView`, `SidebarView`, `ChatView`, `InlineSettingsView`, the `AppState` observable store, the `GeminiService` streaming client, the `Localization` dictionary, and the JSON-backed `ConversationStore`.
- `iOS (App)` — the UIKit host app that wraps the extension on iOS (`AppDelegate`, `SceneDelegate`, storyboards).
- `Shared (App)` — assets and resources shared between the macOS and iOS host apps (`Main.html`, `Script.js`, `Style.css`, app icons).
- `Shared (Extension)` — the Safari Web Extension itself (`manifest.json`, `background.js`, `content.js`, `popup.html`, `popup.js`, `popup.css`, localized strings, and the `SafariWebExtensionHandler.swift` bridge).
- `macOS (Extension)` / `iOS (Extension)` — thin platform-specific wrappers around the shared extension code (`Info.plist` only).
- `Chrome (Extension)` / `Firefox (Extension)` — the Chrome (side panel) and Firefox (sidebar) MV3 extensions. They keep data in extension storage and generate through the stdio native host in `macOS (Native Host)`.
- `Extension (Source)` — the single source for all three browser extensions. `Chrome (Extension)/`, `Firefox (Extension)/` and `Shared (Extension)/Resources/` are generated from it (see below); don't edit them by hand.

## Features

The macOS app provides a familiar chat experience: a workspace sidebar with Workspace, Recent and Archived folders, conversations with messages, tags and file attachments, quick-action chips (Summary, Explain, Analyze), Command-N for a new chat, and a Settings scene for language, theme, model and API key. Conversations persist as JSON in `~/Library/Application Support/Holan/conversations.json`.

The Gemini integration streams replies via Server-Sent Events against `generativelanguage.googleapis.com/v1beta`. Three models are exposed: Gemini 3.1 Pro Preview, Gemini 3 Flash Preview and Gemini 3.1 Flash Lite. When no API key is configured the app falls back to a mock reply so the UI remains usable. Errors surface inline in the assistant bubble with a localized prefix.

The Safari Web Extension is a Manifest V3 extension (`manifest_version: 3`) with a background module script, a content script for page context, and a toolbar popup. Localization is wired through `_locales/en/messages.json` and the display name is "Holan". The Safari build can share configuration with the host app via the `group.com.davidamz.Holan` App Group; the Chrome build uses local extension storage instead.

### Models and API keys

The extensions answer with Apple Intelligence by default (on-device, no key). The settings' Model section, and the model chip in the composer, also offer Google Gemini, Mistral AI and Anthropic Claude, grouped by provider: pick a provider, paste your own API key, and Holan loads that provider's model list (which also checks the key). Cloud replies stream from the background script on every browser, so they keep going when the panel or popup closes. The catalog and the three streaming clients live in `Extension (Source)/shared/providers.js`; Claude requests use the server-side refusal fallback (`fallbacks: "default"`) on the models that accept it.

## Localization

The app ships with twelve languages out of the box: English, French, Spanish, German, Italian, Portuguese, Dutch, Japanese, Chinese, Korean, Arabic and Russian. The active language is selected from the system locale on first launch and can be changed in Settings. All UI strings flow through the `L10n` table in `Localization.swift` and the matching `_locales` bundle in the extension.

## Requirements

A recent macOS with Xcode is required. The project uses SwiftUI's `@Observable` macro and `WindowGroup` command modifiers, which means Xcode 15 or later and macOS 14 / iOS 17 or later as deployment targets. To enable Gemini replies you need an API key from Google AI Studio (`https://aistudio.google.com/apikey`); paste it into Settings and the connection indicator turns green.

## Building and running

### Extension sources

The Chrome, Firefox and Safari extensions are built from one source tree:

- `Extension (Source)/shared/` — `background.js`, `popup.js`, `content.js`, `popup.html`, `popup.css` and `images/`, shared by every browser.
- `Extension (Source)/platforms/<chrome|firefox|safari>/` — what differs: `manifest.json`, `_locales/`, an optional `README.md`, and `platform.js`, the small module that defines `PLATFORM` (promise-based API or not, Safari bridge vs stdio native host, side panel / sidebar / popup).

`build_extensions.py` (python3, no dependencies) writes the three output folders: it prepends the browser's `platform.js` to each script, resolves the per-browser `<!-- @if safari -->` / `/* @if chrome,firefox */` blocks in the HTML and CSS, copies the browser's own files, and then runs the JavaScriptCore syntax check on every generated script. Run it after any change under `Extension (Source)/`:

```sh
python3 build_extensions.py           # all browsers
python3 build_extensions.py safari    # just one
python3 build_extensions.py --check   # exit 1 if a generated folder is out of date
```

The generated folders are committed, so Xcode (which references `Shared (Extension)/Resources`) and "Load unpacked" work straight from a checkout. Commit the sources and the regenerated output together.

### Apps and browsers

Open `Holan.xcodeproj` in Xcode, pick the `macOS (App)` scheme and run. For the Safari extension on macOS, run the host app once to register the extension, then enable it in Safari → Settings → Extensions. For iOS, run the `iOS (App)` scheme on a device or the simulator and enable the extension under Settings → Safari → Extensions. Both targets must have the App Groups capability enabled with the `group.com.davidamz.Holan` identifier so the shared `UserDefaults` works.

For Chrome, open `chrome://extensions`, enable Developer mode, choose `Load unpacked`, and select the `Chrome (Extension)` folder. The Chrome build keeps its preferences, archives and conversations in Chrome local extension storage.

## Logo

The brand mark lives in `images/logo/` as SVG sources: `holan-round.svg` and `holan-round-small.svg` (round browser-extension icon, the small one for 16 and 32 px), `holan-logo.svg` (rounded tile for the launch screen), `holan-small.svg` (simplified tile for the 16 and 32 px app icon), `holan-macos.svg` (macOS icon grid with margin), `holan-ios.svg` (opaque square, iOS applies its own mask) and `toolbar-icon.svg` (monochrome, `currentColor`). Every PNG in the extensions' `images/` folders and in `Shared (App)/Assets.xcassets` is rendered from these files, so edit the SVGs and re-export rather than touching the PNGs.

## Data and privacy

Conversations are stored locally on disk as JSON. The API key is stored in the App Group `UserDefaults` (not the keychain) and is sent only to Google's Gemini endpoint when streaming replies. Provider API keys entered in the extensions are kept in the browser's extension storage (`storage.local`, under `holan.modelSettings`) and sent only to that provider's API; usage is billed to the user's own provider account. No telemetry is collected by the app itself.

## Status

This is an early-stage project. The macOS app is functional end to end with streaming Gemini replies, persistent conversations and full localization. The Safari, Chrome and Firefox extensions are generated from one shared source, with browser-specific manifests, panel surfaces and native bridges.
