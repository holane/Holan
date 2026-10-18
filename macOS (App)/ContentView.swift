//
//  ContentView.swift
//  macOS (App)
//
//  Small companion window for the Holan Safari extension.
//  Replaces the full dashboard app with a settings panel.
//

import AppKit
import SwiftUI

struct CompanionView: View {
    @Environment(AppState.self) private var state

    var body: some View {
        @Bindable var state = state

        VStack(spacing: 0) {
            // MARK: Header
            HStack(spacing: 10) {
                Image(systemName: "sparkles")
                    .font(.system(size: 20, weight: .bold))
                    .foregroundStyle(Color(red: 0.97, green: 0.85, blue: 0.23))
                VStack(alignment: .leading, spacing: 2) {
                    Text("Holan")
                        .font(.system(size: 15, weight: .bold, design: .rounded))
                    Text("Safari Extension")
                        .font(.system(size: 11))
                        .foregroundStyle(.secondary)
                }
                Spacer()
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 14)

            Divider()

            // MARK: Settings
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {

                    // Status card
                    HStack(spacing: 10) {
                        Circle()
                            .fill(state.canGenerate ? Color.green : Color.orange)
                            .frame(width: 8, height: 8)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(state.providerStatusText)
                                .font(.system(size: 12, weight: .medium))
                            if !state.canGenerate {
                                Text("Apple Intelligence required (macOS 26+)")
                                    .font(.system(size: 10.5))
                                    .foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                    }
                    .padding(12)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(.secondary.opacity(0.08))
                    )

                    // Language
                    VStack(alignment: .leading, spacing: 6) {
                        Text(state.l10n(.language))
                            .font(.system(size: 11.5, weight: .semibold))
                        Picker("", selection: $state.language) {
                            ForEach(AppLanguage.allCases) { lang in
                                Text(lang.label).tag(lang)
                            }
                        }
                        .labelsHidden()
                        .pickerStyle(.menu)
                        Text(state.l10n(.languageHint))
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    }

                    // Theme
                    VStack(alignment: .leading, spacing: 6) {
                        Text(state.l10n(.theme))
                            .font(.system(size: 11.5, weight: .semibold))
                        Picker("", selection: $state.theme) {
                            ForEach(AppTheme.allCases) { t in
                                Text(t.label(in: state.language)).tag(t)
                            }
                        }
                        .labelsHidden()
                        .pickerStyle(.segmented)
                        Text(state.l10n(.themeHint))
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    }

                    // Quick Ask shortcut
                    VStack(alignment: .leading, spacing: 6) {
                        Text(state.l10n(.quickAskShortcut))
                            .font(.system(size: 11.5, weight: .semibold))
                        HStack {
                            ShortcutRecorder(combo: $state.quickAskHotKey, lang: state.language)
                            Button(state.l10n(.quickAskReset)) {
                                state.quickAskHotKey = .default
                            }
                            .controlSize(.small)
                            .disabled(state.quickAskHotKey == .default)
                        }
                        Text(state.l10n(.quickAskShortcutHint))
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(18)
            }
            .scrollIndicators(.hidden)

            Divider()

            // MARK: Footer
            HStack {
                Button {
                    if let url = URL(string: "x-apple.systempreferences:com.apple.Extensions-Settings-Extension") {
                        NSWorkspace.shared.open(url)
                    }
                } label: {
                    Label("Safari Extensions", systemImage: "safari")
                        .font(.system(size: 11))
                }
                .buttonStyle(.plain)
                .foregroundStyle(.secondary)
                Spacer()
                Button(state.l10n(.quitHolan)) {
                    NSApplication.shared.terminate(nil)
                }
                .controlSize(.small)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 10)
        }
        .frame(width: 380)
        .preferredColorScheme(state.preferredColorScheme)
    }
}

#Preview {
    CompanionView()
        .environment(AppState())
}
