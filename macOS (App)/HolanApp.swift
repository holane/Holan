//
//  HolanApp.swift
//  macOS (App)
//
//  Host app for the Holane Safari extension and the desktop widgets: the
//  companion window (ContentView.swift), the Quick Ask panel, and the model that keeps the widgets fed (WidgetsModel.swift).
//
//  `Holane --snapshot [file.png]` renders the widgets to a PNG and quits
//  (WidgetsSnapshot.swift).
//

import SwiftUI

@main
struct HolanApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var state = AppState()
    @State private var quickAsk = QuickAskController()
    @State private var widgets = WidgetsModel()

    init() {
        if CommandLine.arguments.contains("--snapshot") {
            WidgetsSnapshot.run()
            exit(0)
        }
    }

    var body: some Scene {
        Window("Holane", id: "main") {
            CompanionView(showQuickAsk: { quickAsk.show() })
                .environment(state)
                .environment(widgets)
                .onAppear { quickAsk.configure(state: state) }
                .modifier(MainWindowRelay(state: state))
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentSize)
    }
}

/// Relays widget clicks (holan://widgets) to the companion window.
private struct MainWindowRelay: ViewModifier {
    let state: AppState
    @Environment(\.openWindow) private var openWindow

    func body(content: Content) -> some View {
        content.onAppear {
            MainWindow.attach { tab in
                if let tab { state.requestedTab = tab }
                openWindow(id: "main")
                NSApp.activate(ignoringOtherApps: true)
            }
        }
    }
}

/// Opens the companion window from outside SwiftUI (a click on a widget).
enum MainWindow {
    private static var open: ((CompanionTab?) -> Void)?
    private static var pending: CompanionTab??

    static func attach(_ action: @escaping (CompanionTab?) -> Void) {
        open = action
        if let tab = pending {
            pending = nil
            action(tab)
        }
    }

    static func show(tab: CompanionTab? = nil) {
        guard let open else {
            // Launched by the click: open once the interface is up.
            pending = .some(tab)
            return
        }
        open(tab)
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
}
