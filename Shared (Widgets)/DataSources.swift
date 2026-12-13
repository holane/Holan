import AppKit
import EventKit
import IOKit
import IOKit.ps

// MARK: - Batterie

enum Battery {
    static func read() -> BatterySnapshot {
        guard let info = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(),
              let list = IOPSCopyPowerSourcesList(info)?.takeRetainedValue() as? [CFTypeRef] else {
            return .none
        }
        for source in list {
            guard let desc = IOPSGetPowerSourceDescription(info, source)?.takeUnretainedValue() as? [String: Any],
                  (desc[kIOPSTypeKey] as? String) == kIOPSInternalBatteryType else { continue }

            let current = desc[kIOPSCurrentCapacityKey] as? Int ?? 0
            let max = desc[kIOPSMaxCapacityKey] as? Int ?? 100
            let charging = desc[kIOPSIsChargingKey] as? Bool ?? false
            let plugged = (desc[kIOPSPowerSourceStateKey] as? String) == kIOPSACPowerValue
            let minutes: Int? = {
                let raw = charging ? desc[kIOPSTimeToFullChargeKey] as? Int
                                   : (plugged ? nil : desc[kIOPSTimeToEmptyKey] as? Int)
                guard let raw, raw > 0 else { return nil }
                return raw
            }()
            let level = max > 0 ? Int((Double(current) / Double(max) * 100).rounded()) : current
            return BatterySnapshot(hasBattery: true, level: level, isCharging: charging,
                                   isPluggedIn: plugged, minutesRemaining: minutes)
        }
        return .none
    }
}

// MARK: - Nom de l'appareil

enum DeviceInfo {
    /// « MacBook Pro (14-inch, M3 Max, 2023) » sur Apple Silicon, sinon le nom de l'ordinateur.
    static func name() -> String {
        let entry = IORegistryEntryFromPath(kIOMainPortDefault, "IODeviceTree:/product")
        if entry != 0 {
            defer { IOObjectRelease(entry) }
            if let data = IORegistryEntryCreateCFProperty(entry, "product-name" as CFString, kCFAllocatorDefault, 0)?
                .takeRetainedValue() as? Data {
                let name = String(decoding: data, as: UTF8.self)
                    .trimmingCharacters(in: CharacterSet(charactersIn: "\0").union(.whitespacesAndNewlines))
                if !name.isEmpty { return name }
            }
        }
        return Host.current().localizedName ?? "Mac"
    }
}

// MARK: - Calendrier

enum CalendarSource {
    /// Un EKEventStore coûte cher à créer : on en garde un seul pour tout le processus.
    static let sharedStore = EKEventStore()

    static var hasAccess: Bool {
        EKEventStore.authorizationStatus(for: .event) == .fullAccess
    }

    /// Événements d'aujourd'hui et des 6 jours suivants.
    static func fetch(store: EKEventStore = sharedStore, now: Date = .now) -> [CachedEvent] {
        let cal = Calendar.current
        let start = cal.startOfDay(for: now)
        guard let end = cal.date(byAdding: .day, value: 7, to: start) else { return [] }
        let predicate = store.predicateForEvents(withStart: start, end: end, calendars: nil)
        return store.events(matching: predicate)
            .filter(isRelevant)
            .sorted { $0.startDate < $1.startDate }
            .map { event in
                CachedEvent(
                    id: "\(event.eventIdentifier ?? UUID().uuidString)-\(event.startDate.timeIntervalSince1970)",
                    title: event.title ?? String(localized: "Sans titre"),
                    start: event.startDate,
                    end: event.endDate,
                    calendarName: event.calendar?.title ?? "",
                    colorHex: hex(event.calendar?.cgColor),
                    isAllDay: event.isAllDay
                )
            }
    }

    /// Lecture directe si l'extension a l'accès, sinon le cache écrit par l'app.
    static func events(now: Date = .now) -> (events: [CachedEvent], authorized: Bool) {
        if hasAccess { return (fetch(now: now), true) }
        let data = SharedStore.load()
        return (data.cachedEvents, data.calendarAuthorized)
    }

    /// Écarte les événements annulés et ceux que l'utilisateur a refusés.
    nonisolated private static func isRelevant(_ event: EKEvent) -> Bool {
        if event.status == .canceled { return false }
        let declined = event.attendees?.contains { $0.isCurrentUser && $0.participantStatus == .declined } ?? false
        return !declined
    }

    private static func hex(_ color: CGColor?) -> String {
        guard let color, let c = NSColor(cgColor: color)?.usingColorSpace(.sRGB) else { return "#1FDB61" }
        return String(format: "#%02X%02X%02X",
                      Int(c.redComponent * 255), Int(c.greenComponent * 255), Int(c.blueComponent * 255))
    }
}
