//
//  HolanApp.swift
//  macOS (App)
//
//  Minimal host app for the Holan Safari extension.
//  Opens a small companion/settings window and a menu-bar item.
//

import SwiftUI

@main
struct HolanApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var state = AppState()
    @State private var quickAsk = QuickAskController()

    var body: some Scene {
        WindowGroup("Holan") {
            CompanionView()
                .environment(state)
                .onAppear {
                    FontLoader.registerBundledFonts()
                    quickAsk.configure(state: state)
                }
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentSize)

        MenuBarExtra("Holan", systemImage: "sparkles") {
            Button("Open Holan") {
                if let w = NSApp.windows.first(where: { $0.title == "Holan" }) {
                    w.makeKeyAndOrderFront(nil)
                }
                NSApp.activate(ignoringOtherApps: true)
            }
            Button("\(state.l10n(.quickAsk))  \(state.quickAskHotKey.display)") {
                quickAsk.show()
            }
            Divider()
            Button(state.l10n(.quitHolan)) { NSApplication.shared.terminate(nil) }
        }
    }
}

extension AppState {
    var preferredColorScheme: ColorScheme? {
        switch theme {
        case .system: nil
        case .dark:   .dark
        case .light:  .light
        }
    }

    var providerStatusText: String {
        isOnDeviceModelAvailable
            ? "\(l10n(.connected)) · Apple Intelligence"
            : l10n(.notConnected)
    }
}
