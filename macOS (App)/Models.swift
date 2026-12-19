//
//  Models.swift
//  macOS (App)
//
//  Preferences and shared state for the Holane companion app.
//

import Foundation
import Observation

// MARK: - Quick action chips (used by QuickAsk panel)

struct QuickAction: Identifiable, Hashable {
    let id: UUID
    var key: L10nKey
    var symbol: String
    var promptKey: L10nKey

    init(id: UUID = UUID(), key: L10nKey, symbol: String, promptKey: L10nKey) {
        self.id = id
        self.key = key
        self.symbol = symbol
        self.promptKey = promptKey
    }

    func label(in lang: AppLanguage) -> String { L10n.string(key, in: lang) }
    func prompt(in lang: AppLanguage) -> String { L10n.string(promptKey, in: lang) }
}

// MARK: - Preferences

enum AppLanguage: String, CaseIterable, Identifiable, Hashable {
    case en, fr, es, de, it, pt, nl, ja, zh, ko, ar, ru
    var id: String { rawValue }
    var label: String { L10n.languageDisplayName(for: self) }
}

enum AppTheme: String, CaseIterable, Identifiable, Hashable {
    case system, dark, light
    var id: String { rawValue }
    func label(in lang: AppLanguage) -> String {
        switch self {
        case .system: L10n.string(.themeSystem, in: lang)
        case .dark:   L10n.string(.themeDark, in: lang)
        case .light:  L10n.string(.themeLight, in: lang)
        }
    }
}

enum PrefsKey {
    static let language        = "holan.language"
    static let theme           = "holan.theme"
    static let hotKeyCode      = "holan.quickAsk.hotKeyCode"
    static let hotKeyModifiers = "holan.quickAsk.hotKeyModifiers"
    static let hotKeyDisplay   = "holan.quickAsk.hotKeyDisplay"
}

// Shared between the macOS app and the Safari extension via an App Group.
enum SharedPreferences {
    static let appGroupID = "group.com.davidamz.Holan"

    static let defaults: UserDefaults = {
        UserDefaults(suiteName: appGroupID) ?? .standard
    }()
}

// MARK: - App state

@Observable
@MainActor
final class AppState {
    /// Quick actions shown in the QuickAsk floating panel.
    var quickActions: [QuickAction]

    /// Set by Quick Ask when the on-device model can't answer, so the next
    /// time the window opens it lands on the Apple Intelligence row.
    var revealAppleIntelligence: Bool = false

    /// Tab the companion window should switch to next time it shows, set
    /// when a desktop widget opens Holane.
    var requestedTab: CompanionTab?

    var language: AppLanguage {
        didSet { SharedPreferences.defaults.set(language.rawValue, forKey: PrefsKey.language) }
    }
    var theme: AppTheme {
        didSet { SharedPreferences.defaults.set(theme.rawValue, forKey: PrefsKey.theme) }
    }
    var quickAskHotKey: HotKeyCombo {
        didSet {
            quickAskHotKey.save(to: SharedPreferences.defaults)
            NotificationCenter.default.post(name: .holanQuickAskHotKeyChanged, object: nil)
        }
    }

    /// Last known Apple Intelligence state, kept as stored state so the views
    /// showing it redraw when `refreshOnDeviceAvailability()` sees it change.
    private(set) var isOnDeviceModelAvailable: Bool

    /// Read live: the model comes and goes (switched on, downloaded, unloaded).
    var canGenerate: Bool {
        refreshOnDeviceAvailability()
        return isOnDeviceModelAvailable
    }

    func refreshOnDeviceAvailability() {
        let now = Self.readOnDeviceAvailability()
        if now != isOnDeviceModelAvailable { isOnDeviceModelAvailable = now }
    }

    private static func readOnDeviceAvailability() -> Bool {
        if #available(macOS 26.0, *) {
            return FoundationModelService.isAvailable
        }
        return false
    }

    init() {
        self.quickActions = [
            .init(key: .summary, symbol: "list.bullet.rectangle",        promptKey: .promptSummary),
            .init(key: .explain, symbol: "questionmark.circle",           promptKey: .promptExplain),
            .init(key: .analyze, symbol: "chart.line.uptrend.xyaxis",     promptKey: .promptAnalyze),
        ]
        let defaults = SharedPreferences.defaults
        self.language = AppLanguage(rawValue: defaults.string(forKey: PrefsKey.language) ?? "")
            ?? AppState.detectSystemLanguage()
        self.theme = AppTheme(rawValue: defaults.string(forKey: PrefsKey.theme) ?? "") ?? .system
        self.quickAskHotKey = HotKeyCombo.load(from: defaults)
        self.isOnDeviceModelAvailable = AppState.readOnDeviceAvailability()
    }

    func l10n(_ key: L10nKey) -> String { L10n.string(key, in: language) }

    private static func detectSystemLanguage() -> AppLanguage {
        let raw = (Locale.preferredLanguages.first ?? "en").lowercased()
        let code = String(raw.prefix(while: { $0 != "-" && $0 != "_" }))
        return AppLanguage(rawValue: code) ?? .en
    }
}
