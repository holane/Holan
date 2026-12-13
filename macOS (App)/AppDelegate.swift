//
//  AppDelegate.swift
//  macOS (App)
//

import Cocoa
import UserNotifications

class AppDelegate: NSObject, NSApplicationDelegate {

    func applicationDidFinishLaunching(_ notification: Notification) {
        // The Safari extension posts "response ready" when a reply finishes
        // after its popup was closed; ask here, where the prompt makes sense.
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    // holan://widgets, sent by a click on a desktop widget.
    func application(_ application: NSApplication, open urls: [URL]) {
        guard urls.contains(where: { $0.scheme == "holan" }) else { return }
        MainActor.assumeIsolated { MainWindow.show(tab: .widgets) }
    }

    // Keep the app alive (Quick Ask hotkey, widget clicks) after the companion window is closed.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }
}
