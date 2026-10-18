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

    // Keep the app alive in the menu bar after the companion window is closed.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false
    }
}
