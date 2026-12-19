import Foundation

/// Groupe d'apps partagé par l'app Holane, l'extension Safari et l'extension de widgets.
enum AppGroup {
    static let id = "group.com.davidamz.Holan"

    static var containerURL: URL {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id)
            ?? FileManager.default.temporaryDirectory
    }
}

/// Identifiants des widgets, utilisés pour les rafraîchir depuis l'app.
enum WidgetKind {
    static let nextEvent = "NextEventWidget"
    static let date = "DateWidget"
    static let battery = "BatteryWidget"
}

// MARK: - Modèles

struct CachedEvent: Codable, Hashable, Identifiable {
    var id: String
    var title: String
    var start: Date
    var end: Date
    var calendarName: String
    var colorHex: String
    var isAllDay: Bool
}

struct BatterySnapshot: Codable, Hashable {
    var hasBattery: Bool
    var level: Int
    var isCharging: Bool
    var isPluggedIn: Bool
    /// Minutes avant batterie vide (sur batterie) ou avant charge complète (en charge).
    var minutesRemaining: Int?

    static let none = BatterySnapshot(hasBattery: false, level: 100, isCharging: false, isPluggedIn: true, minutesRemaining: nil)

    /// Seuils où la pastille change de couleur (rouge, jaune, vert).
    private var colorBand: Int { level <= 10 ? 0 : (level <= 20 ? 1 : 2) }

    /// L'état attendu `minutes` après cette mesure, en prolongeant l'estimation de macOS
    /// au même rythme : le niveau file vers 0 % (ou 100 % en charge) et le temps restant
    /// diminue. Nil une fois l'estimation épuisée, ou sans estimation (sauf à 0 minute).
    func projected(after minutes: Int) -> BatterySnapshot? {
        guard minutes > 0 else { return self }
        guard hasBattery, let remaining = minutesRemaining, minutes < remaining else { return nil }
        var next = self
        next.minutesRemaining = remaining - minutes
        let progress = Double(minutes) / Double(remaining)
        let target = isCharging ? 100 : 0
        next.level = Int((Double(level) + Double(target - level) * progress).rounded())
        return next
    }

    /// Changement que le widget doit montrer tout de suite : branchement, charge,
    /// apparition ou disparition de l'estimation, changement de couleur.
    func changesState(from old: BatterySnapshot) -> Bool {
        hasBattery != old.hasBattery
            || isCharging != old.isCharging
            || isPluggedIn != old.isPluggedIn
            || (minutesRemaining == nil) != (old.minutesRemaining == nil)
            || colorBand != old.colorBand
    }

    /// Écart avec ce qu'affiche le widget : au moins 2 % ou un quart d'heure d'autonomie.
    func drifts(from old: BatterySnapshot) -> Bool {
        if abs(level - old.level) >= 2 { return true }
        if let m = minutesRemaining, let o = old.minutesRemaining, abs(m - o) >= 15 { return true }
        return false
    }
}

/// Tout ce que l'app et les widgets se partagent, stocké dans un fichier JSON du groupe d'apps.
struct SharedData: Codable {
    var cachedEvents: [CachedEvent] = []
    var calendarAuthorized = false
    var deviceName = ""

    init() {}

    // Décodage tolérant : une clé absente reprend sa valeur par défaut.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = SharedData()
        cachedEvents = try c.decodeIfPresent([CachedEvent].self, forKey: .cachedEvents) ?? d.cachedEvents
        calendarAuthorized = try c.decodeIfPresent(Bool.self, forKey: .calendarAuthorized) ?? d.calendarAuthorized
        deviceName = try c.decodeIfPresent(String.self, forKey: .deviceName) ?? d.deviceName
    }
}

enum SharedStore {
    static var fileURL: URL { AppGroup.containerURL.appendingPathComponent("data.json") }

    static func load() -> SharedData {
        guard let raw = try? Data(contentsOf: fileURL),
              let data = try? JSONDecoder().decode(SharedData.self, from: raw) else {
            return SharedData()
        }
        return data
    }

    static func save(_ data: SharedData) {
        guard let raw = try? JSONEncoder().encode(data) else { return }
        try? raw.write(to: fileURL, options: .atomic)
    }

    /// Relit le fichier, applique la modification et l'enregistre (évite d'écraser
    /// un changement fait entre-temps par un widget).
    @discardableResult
    static func update(_ change: (inout SharedData) -> Void) -> SharedData {
        var data = load()
        change(&data)
        save(data)
        return data
    }
}

// MARK: - Événements

struct EventsSummary {
    /// Événements avec horaire, triés (calculé une seule fois).
    let timed: [CachedEvent]
    /// Événement en cours ou prochain.
    let next: CachedEvent?
    let remainingToday: [CachedEvent]

    init(now: Date, events: [CachedEvent]) {
        let timed = events.filter { !$0.isAllDay }.sorted { $0.start < $1.start }
        let upcoming = timed.filter { $0.end > now }
        self.timed = timed
        next = upcoming.first
        remainingToday = upcoming.filter { Calendar.current.isDate($0.start, inSameDayAs: now) }
    }
}

enum Fmt {
    static func countdown(to date: Date, from now: Date) -> String {
        let minutes = Int((date.timeIntervalSince(now) / 60).rounded(.up))
        if minutes <= 0 { return String(localized: "Maintenant") }
        return duration(minutes: minutes)
    }

    static func time(_ date: Date) -> String {
        date.formatted(date: .omitted, time: .shortened)
    }

    static func range(_ e: CachedEvent) -> String {
        "\(time(e.start))–\(time(e.end))"
    }

    /// « 10:25 », « Demain 9:00 » ou « Jeu. 14:00 ».
    static func dayAndTime(_ date: Date, now: Date) -> String {
        let cal = Calendar.current
        if cal.isDate(date, inSameDayAs: now) { return time(date) }
        if let tomorrow = cal.date(byAdding: .day, value: 1, to: now), cal.isDate(date, inSameDayAs: tomorrow) {
            return String(localized: "Demain \(time(date))")
        }
        return "\(date.formatted(.dateTime.weekday(.abbreviated)).capitalized) \(time(date))"
    }

    /// « 45 min », « 1h 15min », « 1j 3h » selon la langue du système.
    static func duration(minutes: Int) -> String {
        let units: Set<Duration.UnitsFormatStyle.Unit> = minutes >= 24 * 60 ? [.days, .hours] : [.hours, .minutes]
        return Duration.seconds(minutes * 60).formatted(.units(allowed: units, width: .narrow))
    }
}
