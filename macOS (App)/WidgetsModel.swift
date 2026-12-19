//
//  WidgetsModel.swift
//  macOS (App)
//
//  Keeps the desktop widgets (macOS (Widgets)) fed while Holane runs: caches
//  calendar events in the App Group for the widget extension, watches the
//  battery, and reloads only the widgets whose content changed.
//

import AppKit
import EventKit
import IOKit.ps
import Observation
import ServiceManagement
import WidgetKit

@Observable
@MainActor
final class WidgetsModel {
    private(set) var data: SharedData
    private(set) var calendarStatus: EKAuthorizationStatus
    private(set) var battery: BatterySnapshot
    private(set) var launchAtLogin: Bool
    private(set) var now = Date()

    @ObservationIgnored private let store = EKEventStore()
    @ObservationIgnored private var timer: Timer?
    @ObservationIgnored private var powerSource: CFRunLoopSource?
    @ObservationIgnored private var lastCalendarRefresh = Date.distantPast
    /// Battery state the widget was last reloaded with, and when.
    @ObservationIgnored private var batteryShownInWidget: BatterySnapshot
    @ObservationIgnored private var batteryReloadedAt = Date()

    init() {
        data = SharedStore.load()
        calendarStatus = EKEventStore.authorizationStatus(for: .event)
        let initialBattery = Battery.read()
        battery = initialBattery
        batteryShownInWidget = initialBattery
        launchAtLogin = SMAppService.mainApp.status == .enabled

        if data.deviceName.isEmpty {
            let name = DeviceInfo.name()
            data = SharedStore.update { $0.deviceName = name }
        } else if !FileManager.default.fileExists(atPath: SharedStore.fileURL.path) {
            SharedStore.save(data)
        }

        // Both callbacks arrive on the main thread (main queue, main run loop).
        NotificationCenter.default.addObserver(forName: .EKEventStoreChanged, object: store, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.refreshCalendar() }
        }
        timer = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick() }
        }
        // Lets macOS batch this wake-up with others.
        timer?.tolerance = 10
        observePowerSources()
        // After an update the desktop keeps the old rendering until the next
        // refresh: reload everything once at launch.
        reloadAllWidgets()
    }

    // MARK: Background loop

    private func tick() {
        now = .now
        if now.timeIntervalSince(lastCalendarRefresh) > 15 * 60 { refreshCalendar() }
    }

    // MARK: Battery

    /// macOS calls back on every power change, so the battery is never polled.
    private func observePowerSources() {
        let context = Unmanaged.passUnretained(self).toOpaque()
        guard let source = IOPSNotificationCreateRunLoopSource({ context in
            guard let context else { return }
            let model = Unmanaged<WidgetsModel>.fromOpaque(context).takeUnretainedValue()
            // Runs on the main run loop, where the source is installed.
            MainActor.assumeIsolated { model.refreshBattery() }
        }, context)?.takeRetainedValue() else { return }
        CFRunLoopAddSource(CFRunLoopGetMain(), source, .defaultMode)
        powerSource = source
    }

    private func refreshBattery() {
        let b = Battery.read()
        guard b != battery else { return }
        battery = b
        // The widget extends its last reading minute by minute: compare with
        // what it shows now, not with that reading.
        let elapsed = Int(Date.now.timeIntervalSince(batteryReloadedAt) / 60)
        let shown = batteryShownInWidget.projected(after: elapsed) ?? batteryShownInWidget
        // WidgetKit's reload budget is limited: a change of state reloads at
        // once, a drift from the estimate at most every 5 minutes.
        guard b.changesState(from: shown) || (elapsed >= 5 && b.drifts(from: shown)) else { return }
        batteryShownInWidget = b
        batteryReloadedAt = .now
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetKind.battery)
    }

    // MARK: Calendar

    func requestCalendarAccess() async {
        _ = try? await store.requestFullAccessToEvents()
        calendarStatus = EKEventStore.authorizationStatus(for: .event)
        refreshCalendar()
    }

    func refreshCalendar() {
        lastCalendarRefresh = .now
        calendarStatus = EKEventStore.authorizationStatus(for: .event)
        guard calendarStatus == .fullAccess else { return }
        let events = CalendarSource.fetch(store: store)
        data = SharedStore.update {
            $0.cachedEvents = events
            $0.calendarAuthorized = true
        }
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetKind.nextEvent)
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetKind.date)
    }

    func openCalendarPrivacySettings() {
        if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Calendars") {
            NSWorkspace.shared.open(url)
        }
    }

    // MARK: Settings

    func setLaunchAtLogin(_ enabled: Bool) {
        do {
            if enabled { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
        } catch {
            NSLog("Open at login: \(error.localizedDescription)")
        }
        launchAtLogin = SMAppService.mainApp.status == .enabled
    }

    func reloadAllWidgets() {
        refreshCalendar()
        WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: Previews

    /// What the calendar widgets show right now, or sample events until the
    /// calendar is allowed, so the previews are never empty.
    var eventsEntry: EventsEntry {
        data.calendarAuthorized
            ? EventsEntry(date: now, events: data.cachedEvents, authorized: true)
            : Sample.eventsEntry(now: now)
    }

    var batteryEntry: BatteryEntry {
        BatteryEntry(date: now, battery: battery, deviceName: data.deviceName)
    }
}
