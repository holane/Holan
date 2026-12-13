import Foundation
import WidgetKit

struct EventsEntry: TimelineEntry {
    let date: Date
    let events: [CachedEvent]
    let authorized: Bool
}

struct BatteryEntry: TimelineEntry {
    let date: Date
    let battery: BatterySnapshot
    let deviceName: String
    /// Heure de la mesure. Les entrées suivantes de la timeline en sont des projections.
    let readAt: Date

    init(date: Date, battery: BatterySnapshot, deviceName: String, readAt: Date? = nil) {
        self.date = date
        self.battery = battery
        self.deviceName = deviceName
        self.readAt = readAt ?? date
    }
}

// MARK: - Données d'exemple (galerie de widgets, aperçus)

enum Sample {
    static func events(now: Date = .now) -> [CachedEvent] {
        func ev(_ title: String, _ cal: String, _ startMin: Double, _ len: Double, _ color: String) -> CachedEvent {
            let s = now.addingTimeInterval(startMin * 60)
            return CachedEvent(id: title, title: title, start: s, end: s.addingTimeInterval(len * 60),
                               calendarName: cal, colorHex: color, isAllDay: false)
        }
        return [
            ev("Réunion VILL.COM", "Réunion en ligne", 75, 15, "#1FDB61"),
            ev("Point design", "Travail", 120, 30, "#EE2A55"),
            ev("Appel client", "Travail", 160, 20, "#FACC29"),
            ev("Sport", "Perso", 240, 60, "#30D6D6"),
        ]
    }

    /// Calendrier autorisé mais rien de prévu cette semaine.
    static func emptyEventsEntry(now: Date = .now) -> EventsEntry {
        EventsEntry(date: now, events: [], authorized: true)
    }

    static func eventsEntry(now: Date = .now) -> EventsEntry {
        EventsEntry(date: now, events: events(now: now), authorized: true)
    }

    static let battery = BatteryEntry(
        date: .now,
        battery: BatterySnapshot(hasBattery: true, level: 80, isCharging: false, isPluggedIn: false, minutesRemaining: 285),
        deviceName: "MacBook Pro M3 Max"
    )
}
