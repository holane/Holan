//
//  ContentView.swift
//  macOS (App)
//
//  The companion window. Two tabs, each a list on the left and a picture
//  card on the right (HolanDesign.swift):
//   • Setup — the four things Holan needs: the Safari extension switched on,
//     Apple Intelligence, the Quick Ask shortcut, language and theme. Each
//     row says whether it's done; the card's ↗ button goes straight to the
//     place that fixes it.
//   • Shortcuts — the features people don't find on their own.
//   • Widgets — the desktop widgets, previewed live, and what they need
//     (WidgetsTab.swift).
//

import AppKit
import SafariServices
import SwiftUI

let extensionBundleIdentifier = "com.davidamz.Holan.Extension"

enum CompanionTab: Hashable { case setup, shortcuts, widgets }

enum SetupItem: Int, CaseIterable, Identifiable {
    case safari, ai, quickAsk, appearance
    var id: Int { rawValue }
}

enum ShortcutItem: Int, CaseIterable, Identifiable {
    case open, summarize, rightClick, mention
    var id: Int { rawValue }
}

struct CompanionView: View {
    @Environment(AppState.self) private var state
    @Environment(\.colorScheme) private var scheme
    let showQuickAsk: () -> Void

    @State private var tab: CompanionTab = .setup
    @State private var setupItem: SetupItem = .safari
    @State private var shortcutItem: ShortcutItem = .open
    @State private var widgetItem: WidgetItem = .nextEvent
    @State private var extensionEnabled: Bool?
    @State private var axTrusted = SelectionReader.isTrusted

    var body: some View {
        VStack(spacing: 0) {
            HolanTabBar(
                tabs: [(.setup, state.l10n(.tabSetup)), (.shortcuts, state.l10n(.tabShortcuts)), (.widgets, state.l10n(.tabWidgets))],
                selection: $tab,
                accent: (state.l10n(.quickAsk), showQuickAsk)
            )
            .padding(.top, 16)

            HStack(alignment: .top, spacing: 28) {
                VStack(spacing: 6) {
                    switch tab {
                    case .setup:
                        ForEach(SetupItem.allCases) { item in
                            HolanRow(title: title(item), subtitle: subtitle(item), status: status(item),
                                     selected: setupItem == item) { setupItem = item }
                        }
                    case .shortcuts:
                        ForEach(ShortcutItem.allCases) { item in
                            HolanRow(title: shortcut(item).title, subtitle: shortcut(item).sub,
                                     selected: shortcutItem == item) { shortcutItem = item }
                        }
                    case .widgets:
                        WidgetsList(selection: $widgetItem)
                    }
                    Spacer(minLength: 0)
                }
                .frame(width: 360)

                card
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .padding(.horizontal, 28)
            .padding(.top, 26)
            .padding(.bottom, 28)
        }
        .frame(width: 920, height: 580)
        .background(HolanPalette.panel(scheme))
        .preferredColorScheme(state.preferredColorScheme)
        .onAppear {
            refreshStatus()
            openRequestedTab()
            if state.revealAppleIntelligence {
                tab = .setup
                setupItem = .ai
                state.revealAppleIntelligence = false
            }
        }
        .onChange(of: state.requestedTab) { openRequestedTab() }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in
            refreshStatus()
        }
        .task {
            // Apple Intelligence comes and goes without the app being told
            // (switched on, model downloaded on a new Mac, unloaded when idle):
            // keep its row current while the window is open.
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                state.refreshOnDeviceAvailability()
            }
        }
        .focusable()
        .focusEffectDisabled()
        .onKeyPress(.upArrow) { move(-1); return .handled }
        .onKeyPress(.downArrow) { move(1); return .handled }
    }

    // MARK: Card

    @ViewBuilder
    private var card: some View {
        switch tab {
        case .setup:
            HolanPictureCard(
                art: art(setupItem),
                index: setupItem.rawValue,
                total: SetupItem.allCases.count,
                corner: corner(setupItem)
            ) {
                HolanGlassSheet { setupDetail(setupItem) }
            }
        case .shortcuts:
            let s = shortcut(shortcutItem)
            HolanPictureCard(
                art: HolanArt(symbol: s.symbol, top: Color(red: 0.2, green: 0.27, blue: 0.36), bottom: Color(red: 0.55, green: 0.5, blue: 0.62)),
                index: shortcutItem.rawValue,
                total: ShortcutItem.allCases.count
            ) {
                HolanGlassSheet {
                    Text(s.sub)
                        .font(.system(size: 22, weight: .semibold, design: .rounded))
                    Text(s.body)
                        .font(.system(size: 13.5))
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        case .widgets:
            WidgetsCard(item: widgetItem)
        }
    }

    @ViewBuilder
    private func setupDetail(_ item: SetupItem) -> some View {
        @Bindable var state = state
        switch item {
        case .safari:
            Text(state.l10n(.extBody)).detailText()
        case .ai:
            Text(state.l10n(.aiBody)).detailText()
            if let reason = aiUnavailableReason {
                Label(reason, systemImage: "exclamationmark.triangle.fill")
                    .font(.system(size: 12.5, weight: .medium))
                    .foregroundStyle(.orange)
            }
        case .quickAsk:
            Text(state.l10n(.quickAskBody)).detailText()
            HStack(spacing: 8) {
                ShortcutRecorder(combo: $state.quickAskHotKey, lang: state.language)
                Button(state.l10n(.quickAskReset)) { state.quickAskHotKey = .default }
                    .disabled(state.quickAskHotKey == .default)
            }
            .controlSize(.regular)
            HStack(spacing: 8) {
                Circle().fill(axTrusted ? Color.green : Color.orange).frame(width: 7, height: 7)
                Text(state.l10n(axTrusted ? .axGranted : .axMissing))
                    .font(.system(size: 12.5))
                    .foregroundStyle(.secondary)
                if !axTrusted {
                    Button(state.l10n(.axAllow)) { SelectionReader.requestPermission() }
                        .controlSize(.small)
                }
            }
        case .appearance:
            Text(state.l10n(.appearanceBody)).detailText()
            HStack(spacing: 12) {
                Picker(state.l10n(.language), selection: $state.language) {
                    ForEach(AppLanguage.allCases) { Text($0.label).tag($0) }
                }
                .labelsHidden()
                .frame(width: 160)
                Picker(state.l10n(.theme), selection: $state.theme) {
                    ForEach(AppTheme.allCases) { Text($0.label(in: state.language)).tag($0) }
                }
                .labelsHidden()
                .pickerStyle(.segmented)
            }
        }
    }

    // MARK: Content per item

    private func title(_ item: SetupItem) -> String {
        switch item {
        case .safari:     state.l10n(.safariExtension)
        case .ai:         "Apple Intelligence"
        case .quickAsk:   state.l10n(.quickAsk)
        case .appearance: state.l10n(.appearance)
        }
    }

    private func subtitle(_ item: SetupItem) -> String {
        switch item {
        case .safari:
            switch extensionEnabled {
            case .some(true):  state.l10n(.extOn)
            case .some(false): state.l10n(.extOff)
            case .none:        state.l10n(.extUnknown)
            }
        case .ai:
            state.l10n(state.isOnDeviceModelAvailable ? .aiReady : .aiOff)
        case .quickAsk:
            state.l10n(.quickAskSub).replacingOccurrences(of: "{key}", with: state.quickAskHotKey.display)
        case .appearance:
            "\(state.language.label) · \(state.theme.label(in: state.language))"
        }
    }

    /// Green when done, orange when it needs the user; nothing when there's
    /// nothing to fix.
    private func status(_ item: SetupItem) -> Color? {
        switch item {
        case .safari:     extensionEnabled.map { $0 ? .green : .orange }
        case .ai:         state.isOnDeviceModelAvailable ? .green : .orange
        case .quickAsk:   axTrusted ? nil : .orange
        case .appearance: nil
        }
    }

    private func art(_ item: SetupItem) -> HolanArt {
        switch item {
        case .safari:     HolanArt(symbol: "safari")
        case .ai:         HolanArt(symbol: "sparkles", top: Color(red: 0.36, green: 0.3, blue: 0.55), bottom: Color(red: 0.86, green: 0.62, blue: 0.55))
        case .quickAsk:   HolanArt(symbol: "command", top: Color(red: 0.2, green: 0.36, blue: 0.33), bottom: Color(red: 0.8, green: 0.74, blue: 0.56))
        case .appearance: HolanArt(symbol: "circle.lefthalf.filled", top: Color(white: 0.3), bottom: Color(white: 0.72))
        }
    }

    private func corner(_ item: SetupItem) -> (label: String, systemImage: String, action: () -> Void)? {
        switch item {
        case .safari:
            (state.l10n(.openSafariSettings), "arrow.up.right", openSafariSettings)
        case .ai:
            (state.l10n(.openAISettings), "arrow.up.right", {
                if let url = URL(string: "x-apple.systempreferences:com.apple.Siri-Settings.extension") {
                    NSWorkspace.shared.open(url)
                }
            })
        case .quickAsk:
            (state.l10n(.quickAsk), "arrow.up.right", showQuickAsk)
        case .appearance:
            nil
        }
    }

    private func shortcut(_ item: ShortcutItem) -> (title: String, sub: String, body: String, symbol: String) {
        switch item {
        case .open:       (state.l10n(.scOpen), state.l10n(.scOpenSub), state.l10n(.scOpenBody), "macwindow")
        case .summarize:  (state.l10n(.scSummarize), state.l10n(.scSummarizeSub), state.l10n(.scSummarizeBody), "text.line.first.and.arrowtriangle.forward")
        case .rightClick: (state.l10n(.scRightClick), state.l10n(.scRightClickSub), state.l10n(.scRightClickBody), "cursorarrow.click.2")
        case .mention:    (state.l10n(.scMention), state.l10n(.scMentionSub), state.l10n(.scMentionBody), "at")
        }
    }

    private var aiUnavailableReason: String? {
        guard !state.isOnDeviceModelAvailable else { return nil }
        if #available(macOS 26.0, *) { return FoundationModelService.unavailableReason() }
        return state.l10n(.needOnDevice)
    }

    // MARK: Actions

    private func move(_ delta: Int) {
        switch tab {
        case .setup:
            let all = SetupItem.allCases
            setupItem = all[(setupItem.rawValue + delta + all.count) % all.count]
        case .shortcuts:
            let all = ShortcutItem.allCases
            shortcutItem = all[(shortcutItem.rawValue + delta + all.count) % all.count]
        case .widgets:
            let all = WidgetItem.allCases
            widgetItem = all[(widgetItem.rawValue + delta + all.count) % all.count]
        }
    }

    /// A click on a desktop widget asks for the Widgets tab (holan://widgets).
    private func openRequestedTab() {
        guard let requested = state.requestedTab else { return }
        tab = requested
        state.requestedTab = nil
    }

    private func refreshStatus() {
        axTrusted = SelectionReader.isTrusted
        state.refreshOnDeviceAvailability()
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { state, error in
            let enabled = error == nil ? state?.isEnabled : nil
            Task { @MainActor in extensionEnabled = enabled }
        }
    }

    private func openSafariSettings() {
        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { _ in }
    }
}

private extension Text {
    func detailText() -> some View {
        self.font(.system(size: 13.5))
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

#Preview {
    CompanionView(showQuickAsk: {})
        .environment(AppState())
        .environment(WidgetsModel())
}
