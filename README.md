# Holane

Holane is a Safari Web Extension for macOS and iOS that answers questions about the page you're reading, with Apple Intelligence on-device by default. Each platform ships a small SwiftUI host app that gets the extension switched on and explains what it does. On macOS, the same app also ships three desktop widgets (next event, today, battery). The macOS app, the extension and the widgets share data through one App Group.

## Design

The macOS and iOS apps share one visual language: a charcoal panel, a pill tab bar, rows with a title and one quiet line (the selected row is raised and gains an arrow), and a large picture card with a `01 / 04` counter and a round ↗ button that runs the selected row's main action. The SwiftUI pieces live in `Shared (App)/HolanDesign.swift`. The Safari popup keeps its own minimal dark panel style.

## Project structure

The Xcode project (`Holan.xcodeproj`) follows Apple's cross-platform Safari extension template and uses synchronized folders.

- `macOS (App)` — the SwiftUI host app: the companion window (`ContentView.swift`), the menu-bar item, the Quick Ask floating panel and global shortcut (`QuickAsk.swift`), the on-device model client (`FoundationModelService.swift`), `Models.swift` (shared preferences) and `Localization.swift`.
- `iOS (App)` — the SwiftUI host app (`HolanApp.swift`): the steps to turn the extension on, and what it can do.
- `Shared (App)` — `HolanDesign.swift` and the asset catalog, used by both host apps.
- `Shared (Extension)` — the Safari Web Extension itself (`manifest.json`, `background.js`, `content.js`, `proofread.js`, `providers.js`, `popup.html`, `popup.js`, `popup.css`, localized strings, and the `SafariWebExtensionHandler.swift` bridge).
- `macOS (Extension)` / `iOS (Extension)` — thin platform-specific wrappers around the shared extension code (`Info.plist` only).
- `macOS (Widgets)` — the WidgetKit extension (`HolanWidgetsBundle.swift`: timeline providers and widget declarations), target `Holan Widgets (macOS)`, embedded in the macOS app.
- `Shared (Widgets)` — code built into both the macOS app and the widget extension: models and the App Group store (`WidgetModels.swift`), calendar and battery sources, the widget views, and their strings (`Localizable.xcstrings`, French source with English).
- In `macOS (App)`, `WidgetsModel.swift` keeps the widgets fed while Holane runs, `WidgetsTab.swift` is the window's Widgets tab, and `WidgetsSnapshot.swift` renders the widgets to a PNG.

## Features

The toolbar popup opens on a chat with the current page attached. Quick actions (Summarize, Explain, Analyze, Compare with the previous page, and your own) sit above the composer; the header opens History, Archives and Settings and archives the current page. Mention another tab with `@`, attach files or a screenshot, and follow up in the conversation. Right-click on a page explains or translates a selection, and improves or fixes text you're typing; spelling and grammar are underlined as you type.

The macOS app's window has three tabs. Setup lists what Holane needs, each with its status: the Safari extension (on or off, read from Safari), Apple Intelligence, the Quick Ask shortcut (with the Accessibility permission it needs to read your selection) and language and theme; the ↗ button opens the place that fixes each one. Shortcuts lists the features that are easy to miss. Widgets previews each desktop widget with live data, asks for calendar access, and turns on Open at login, which keeps the battery and calendar widgets current. The menu-bar item, the Quick Ask row's ↗ button and the global shortcut (⌥Space by default) open a floating box that answers about your selection or clipboard in any app.

The iOS app walks through turning the extension on (Settings › Apps › Safari › Extensions), opens a sample article to try it, and describes each feature, including whether Apple Intelligence is ready on the device. Its text is in English and French.

The Safari Web Extension is a Manifest V3 extension (`manifest_version: 3`) with a background module script, a content script for page context, and a toolbar popup. Localization is wired through `_locales/en/messages.json` and the display name is "Holane". The extension shares configuration with the host app via the `group.com.davidamz.Holan` App Group and falls back to local extension storage.

### Desktop widgets (macOS)

| Widget | Size | Source |
|---|---|---|
| Up next | small | Calendar (EventKit) |
| Today | small | Calendar |
| Battery | small | IOKit (level, time left) |

Add them with a right-click on the desktop › Edit Widgets… › Holane. Clicking a widget opens Holane on its Widgets tab (`holan://widgets`). While Holane runs it caches the week's events in `data.json` in the App Group container, reloads the calendar widgets when the calendar changes, and reloads the battery widget when the reading drifts from the minute-by-minute estimate the widget shows (WidgetKit's reload budget is limited). The menu-bar item has Refresh widgets.

To check the rendering without the desktop:

```bash
Holane.app/Contents/MacOS/Holane --snapshot ~/Desktop/widgets.png
```

(In the sandboxed build the PNG can only be written inside the app's container.)

### Models and API keys

The extension answers with Apple Intelligence by default (on-device, no key). The settings' Model section, and the model chip in the composer, also offer Google Gemini, Mistral AI and Anthropic Claude, grouped by provider: pick a provider, paste your own API key, and Holane loads that provider's model list (which also checks the key). Cloud replies stream from the background script, so they keep going when the popup closes. The catalog and the three streaming clients live in `Shared (Extension)/Resources/providers.js`; Claude requests use the server-side refusal fallback (`fallbacks: "default"`) on the models that accept it.

## Localization

The extension and the macOS app offer twelve languages: English, French, Spanish, German, Italian, Portuguese, Dutch, Japanese, Chinese, Korean, Arabic and Russian. The active language comes from the system locale on first launch and can be changed in Settings. Strings added with the current macOS design (the Setup and Shortcuts text) are written in English and French; the other languages show English for those until they're translated. macOS strings live in the `L10n` table in `Localization.swift`, the popup's in `I18N` in `popup.js`.

## Requirements

A recent macOS with Xcode is required. The apps use SwiftUI's `@Observable` macro (macOS 14 deployment target). Apple Intelligence replies need macOS 26 or iOS 26 on a supported device; without it, pick a cloud model and paste your own key in the extension's settings.

## Building and running

### Apps and Safari

Open `Holan.xcodeproj` in Xcode, pick the `Holan (macOS)` scheme and run. For the Safari extension on macOS, run the host app once to register the extension, then enable it in Safari → Settings → Extensions. For iOS, run the `Holan (iOS)` scheme on a device or the simulator and enable the extension under Settings → Safari → Extensions. The macOS app, the Safari extension and the widget extension (`com.davidamz.Holan.Widgets`) must have the App Groups capability enabled with the `group.com.davidamz.Holan` identifier so the shared `UserDefaults` and `data.json` work; the app and the widget extension also need the Calendars entitlement.

## Logo

The mark is a hand-drawn cursive "h", written in one pen stroke across a terracotta (`#D9775A`) disc on a white tile. The extension's round icon is the disc alone with the stroke, and the monochrome toolbar icon keeps only the stroke.

Terracotta is also the accent everywhere: `AccentColor` in the asset catalog (`#E3876B` in dark mode), `HolanPalette.brand` in `HolanDesign.swift`, `--accent` in `popup.css`, the proofreader's Fix button and `Theme.brand` in the widgets. Inside the apps the logo is drawn by `HolanMark` (`HolanDesign.swift`), next to the tabs and in the Quick Ask header, and the extension's welcome screen inlines the same paths as SVG.

The brand mark lives in `images/logo/` as SVG sources: `holan-round.svg` and `holan-round-small.svg` (round browser-extension icon, the small one for 16 and 32 px), `holan-logo.svg` (rounded tile for the launch screen), `holan-small.svg` (simplified tile for the 16 and 32 px app icon), `holan-macos.svg` (macOS icon grid with margin), `holan-ios.svg` (opaque square, iOS applies its own mask) and `toolbar-icon.svg` (monochrome, `currentColor`). Every PNG in the extension's `images/` folder and in `Shared (App)/Assets.xcassets` is rendered from these files, so edit the SVGs and re-export rather than touching the PNGs.

## Data and privacy

Conversations and archives stay in Safari's extension storage on the device. With Apple Intelligence, pages and questions never leave it. Provider API keys entered in the extension are kept in Safari's extension storage (`storage.local`, under `holan.modelSettings`) and sent only to that provider's API; usage is billed to the user's own provider account. Calendar events read for the widgets stay in the App Group container on the Mac. No telemetry is collected by the app itself.

## Status

This is an early-stage project. The Safari extension (macOS and iOS) is edited directly in `Shared (Extension)/Resources`.
