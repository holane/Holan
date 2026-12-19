import SwiftUI
import WidgetKit

// MARK: - Prochain événement

struct NextEventView: View {
    let entry: EventsEntry
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let summary = EventsSummary(now: entry.date, events: entry.events)
        let tint = Palette(mode: mode)
        VStack(alignment: .leading, spacing: 0) {
            if !entry.authorized && entry.events.isEmpty {
                CalendarAccessNeeded(title: "Prochain événement")
            } else if let next = summary.next {
                let ongoing = next.start <= entry.date
                Caption(ongoing ? "En cours · fin dans" : "Prochain événement")
                Text(Fmt.countdown(to: ongoing ? next.end : next.start, from: entry.date))
                    .font(.system(size: 26, weight: .medium))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)

                MiniTimeline(now: entry.date, events: summary.timed)
                    .frame(height: 32)
                    .padding(.vertical, 4)

                HStack(alignment: .top, spacing: 6) {
                    Capsule().fill(tint(Color(hex: next.colorHex))).frame(width: 4)
                        .widgetAccentable()
                    VStack(alignment: .leading, spacing: 1) {
                        Text(next.title)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text(Fmt.range(next))
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(tint(Theme.brand))
                            .widgetAccentable()
                    }
                }
                .fixedSize(horizontal: false, vertical: true)

                Spacer(minLength: 4)

                let others = summary.remainingToday.filter { $0.id != next.id }
                HStack(spacing: 6) {
                    HStack(spacing: 2) {
                        ForEach(others.prefix(3)) { ev in
                            Capsule().fill(tint(Color(hex: ev.colorHex))).frame(width: 5, height: 14)
                        }
                    }
                    Text(othersLabel(others.count, next: next))
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }
            } else {
                Caption("Prochain événement")
                Spacer()
                Text("Rien de prévu")
                    .font(.system(size: 20, weight: .medium))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text("Cette semaine est libre")
                    .font(.system(size: 12))
                    .foregroundStyle(Theme.secondary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(14)
    }

    private func othersLabel(_ count: Int, next: CachedEvent) -> String {
        if count > 0 { return count == 1 ? String(localized: "1 autre aujourd'hui") : String(localized: "\(count) autres aujourd'hui") }
        return Calendar.current.isDate(next.start, inSameDayAs: entry.date)
            ? String(localized: "Dernier de la journée") : String(localized: "Rien d'autre aujourd'hui")
    }
}

/// Frise des 3 prochaines heures avec les événements et un point « maintenant ».
struct MiniTimeline: View {
    let now: Date
    let events: [CachedEvent]
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let tint = Palette(mode: mode)
        let start = Calendar.current.dateInterval(of: .hour, for: now)?.start ?? now
        let span: TimeInterval = 3 * 3600
        let end = start.addingTimeInterval(span)
        let visible = events.filter { $0.end > start && $0.start < end }

        GeometryReader { geo in
            let w = geo.size.width
            let lineH = geo.size.height - 11
            let x: (Date) -> CGFloat = { d in
                min(max(CGFloat(d.timeIntervalSince(start) / span) * w, 0), w)
            }

            ZStack(alignment: .topLeading) {
                ForEach(0..<4, id: \.self) { i in
                    let hour = start.addingTimeInterval(Double(i) * 3600)
                    let hx = min(max(x(hour), 1), w - 1)
                    Rectangle()
                        .fill(Theme.track)
                        .frame(width: 1, height: lineH)
                        .position(x: hx, y: lineH / 2)
                    Text(String(localized: "\(hour.formatted(.dateTime.hour(.defaultDigits(amPM: .omitted))))H"))
                        .font(.system(size: 8, weight: .medium))
                        .foregroundStyle(Theme.secondary)
                        .fixedSize()
                        .position(x: min(max(hx, 7), w - 7), y: geo.size.height - 4)
                }
                ForEach(Array(visible.enumerated()), id: \.offset) { index, ev in
                    let x0 = x(ev.start), x1 = x(ev.end)
                    let width = max(x1 - x0, 6)
                    Capsule()
                        .fill(tint(Color(hex: ev.colorHex)))
                        .frame(width: width, height: 3)
                        .position(x: x0 + width / 2, y: 3 + CGFloat(index % 3) * 7)
                }
                Circle()
                    .fill(tint(Theme.brand))
                    .frame(width: 6, height: 6)
                    .position(x: x(now), y: lineH / 2 + 4)
                    .widgetAccentable()
            }
        }
    }
}

struct CalendarAccessNeeded: View {
    let title: LocalizedStringResource
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Caption(title)
            Spacer()
            Image(systemName: "calendar.badge.exclamationmark")
                .font(.system(size: 22))
                .foregroundStyle(Palette(mode: mode)(Theme.yellow))
            Text("Ouvrez Holane pour autoriser le calendrier")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

// MARK: - Date du jour

struct DateCardView: View {
    let entry: EventsEntry
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let next = EventsSummary(now: entry.date, events: entry.events).next
        let accent = Palette(mode: mode)(Theme.brand)
        VStack(alignment: .leading, spacing: 0) {
            Text(entry.date.formatted(.dateTime.weekday(.wide)).capitalized)
                .font(.system(size: 22, weight: .medium))
                .foregroundStyle(accent)
                .widgetAccentable()
            Text(entry.date.formatted(.dateTime.day()))
                .font(.system(size: 40, weight: .medium))
                .foregroundStyle(.white)
                .padding(.top, -6)

            Spacer(minLength: 2)

            if let next {
                HStack(alignment: .top, spacing: 7) {
                    Capsule().fill(accent).frame(width: 4)
                        .widgetAccentable()
                    VStack(alignment: .leading, spacing: 0) {
                        Text(next.title.uppercased())
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(accent)
                            .widgetAccentable()
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                        Text(next.calendarName)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                Text(Fmt.dayAndTime(next.start, now: entry.date))
                    .font(.system(size: 22, weight: .medium))
                    .foregroundStyle(accent)
                    .widgetAccentable()
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.top, 2)
            } else {
                Text(entry.authorized ? String(localized: "Journée libre") : String(localized: "Calendrier non autorisé"))
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(.white)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(14)
    }
}

// MARK: - Batterie

struct BatteryCardView: View {
    let entry: BatteryEntry

    var body: some View {
        let b = entry.battery
        HStack(spacing: 12) {
            BatteryPill(level: b.level, charging: b.isCharging || (b.isPluggedIn && b.hasBattery))
                .frame(width: 48)

            VStack(alignment: .leading, spacing: 1) {
                Caption("Mis à jour")
                Text(Fmt.time(entry.readAt))
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Theme.secondary)
                Text(entry.deviceName)
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(.white)
                    .lineLimit(2)
                    .padding(.top, 4)
                Spacer(minLength: 2)
                Text(headline(b))
                    .font(.system(size: 22, weight: .medium))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                Text(subline(b))
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Theme.secondary)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(12)
    }

    private func headline(_ b: BatterySnapshot) -> String {
        if !b.hasBattery { return String(localized: "Secteur") }
        if let m = b.minutesRemaining { return Fmt.duration(minutes: m) }
        if b.isPluggedIn { return b.level >= 99 ? String(localized: "Chargée") : String(localized: "Branché") }
        return "\(b.level) %"
    }

    private func subline(_ b: BatterySnapshot) -> String {
        if !b.hasBattery { return String(localized: "Pas de batterie") }
        if b.isCharging { return b.minutesRemaining != nil ? String(localized: "avant 100 %") : String(localized: "En charge") }
        if b.isPluggedIn { return String(localized: "Sur secteur") }
        return b.minutesRemaining != nil ? String(localized: "restantes") : String(localized: "Calcul en cours")
    }
}

struct BatteryPill: View {
    let level: Int
    let charging: Bool
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 14, style: .continuous)
        let palette = Palette(mode: mode)
        let color = palette(level <= 10 ? Theme.red : (level <= 20 ? Theme.yellow : Theme.green))
        // En mode estompé, macOS ne garde que la luminosité : un remplissage blanc plein
        // et un texte noir se confondent. On adoucit le remplissage et on écrit en blanc.
        let fill = palette.isFullColor ? color : Color.white.opacity(0.5)
        let labelColor = palette.isFullColor && level > 12 ? Color.black.opacity(0.75) : .white
        GeometryReader { geo in
            ZStack(alignment: .bottom) {
                shape.fill(palette.inner)
                Rectangle()
                    .fill(fill)
                    .frame(height: geo.size.height * CGFloat(min(max(level, 0), 100)) / 100)
                    .widgetAccentable()
                VStack {
                    Spacer()
                    if charging {
                        Image(systemName: "bolt.fill")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(color)
                            .frame(width: 34, height: 34)
                            .background(Circle().fill(Theme.card))
                            // Anneau de la couleur de charge autour du cercle de l'éclair.
                            .padding(3)
                            .background(Circle().fill(fill).widgetAccentable())
                    }
                    Spacer()
                    Text("\(level)%")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(labelColor)
                }
                .padding(.vertical, 8)
            }
            .clipShape(shape)
        }
    }
}
