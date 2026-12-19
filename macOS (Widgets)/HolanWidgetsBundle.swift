import SwiftUI
import WidgetKit

@main
struct HolanWidgetsBundle: WidgetBundle {
    var body: some Widget {
        NextEventWidget()
        DateWidget()
        BatteryWidget()
    }
}

// MARK: - Fournisseurs de données

struct EventsProvider: TimelineProvider {
    func placeholder(in context: Context) -> EventsEntry { Sample.eventsEntry() }

    func getSnapshot(in context: Context, completion: @escaping (EventsEntry) -> Void) {
        let (events, authorized) = CalendarSource.events()
        // Dans la galerie, on montre l'exemple tant que le calendrier n'est pas branché.
        if context.isPreview && !authorized {
            completion(Sample.eventsEntry())
        } else {
            completion(EventsEntry(date: .now, events: events, authorized: authorized))
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<EventsEntry>) -> Void) {
        let now = Date()
        let (events, authorized) = CalendarSource.events(now: now)
        let start = Calendar.current.dateInterval(of: .minute, for: now)?.start ?? now
        // Une entrée par minute pendant 2 h : le compte à rebours reste juste sans
        // consommer le quota de rafraîchissements (une seule timeline).
        let entries = (0..<120).map { i in
            EventsEntry(date: start.addingTimeInterval(Double(i) * 60), events: events, authorized: authorized)
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct BatteryProvider: TimelineProvider {
    func placeholder(in context: Context) -> BatteryEntry { Sample.battery }

    func getSnapshot(in context: Context, completion: @escaping (BatteryEntry) -> Void) {
        completion(current())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BatteryEntry>) -> Void) {
        let now = Date()
        let reading = Battery.read()
        let name = deviceName()
        // Une entrée par minute pendant une heure prolonge l'estimation de macOS : le
        // temps restant et le niveau avancent sans consommer le quota de rafraîchissements.
        // La batterie est relue après 15 min, ou plus tôt si l'app Holane voit un écart.
        let entries = (0..<60).compactMap { minute in
            reading.projected(after: minute).map {
                BatteryEntry(date: now.addingTimeInterval(Double(minute) * 60), battery: $0,
                             deviceName: name, readAt: now)
            }
        }
        completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(15 * 60))))
    }

    private func current() -> BatteryEntry {
        BatteryEntry(date: .now, battery: Battery.read(), deviceName: deviceName())
    }

    private func deviceName() -> String {
        let name = SharedStore.load().deviceName
        return name.isEmpty ? "Mac" : name
    }
}

// MARK: - Widgets

enum WidgetLink {
    /// Un clic sur un widget ouvre Holane sur l'onglet Widgets.
    static let openApp = URL(string: "holan://widgets")!
}

struct NextEventWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetKind.nextEvent, provider: EventsProvider()) { entry in
            NextEventView(entry: entry)
                .containerBackground(Theme.card, for: .widget)
                .widgetURL(WidgetLink.openApp)
        }
        .configurationDisplayName("Prochain événement")
        .description("Compte à rebours, frise des prochaines heures et événements restants.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct DateWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetKind.date, provider: EventsProvider()) { entry in
            DateCardView(entry: entry)
                .containerBackground(Theme.card, for: .widget)
                .widgetURL(WidgetLink.openApp)
        }
        .configurationDisplayName("Aujourd'hui")
        .description("Le jour, la date et votre prochaine réunion.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct BatteryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetKind.battery, provider: BatteryProvider()) { entry in
            BatteryCardView(entry: entry)
                .containerBackground(Theme.card, for: .widget)
                .widgetURL(WidgetLink.openApp)
        }
        .configurationDisplayName("Batterie")
        .description("Niveau de charge et autonomie restante du Mac.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}
