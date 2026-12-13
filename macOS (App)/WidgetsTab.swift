//
//  WidgetsTab.swift
//  macOS (App)
//
//  The Widgets tab of the companion window: the three desktop widgets, each
//  previewed live on its card, then the calendar access they need and the
//  "open at login" switch that keeps them up to date.
//

import AppKit
import EventKit
import SwiftUI
import WidgetKit

enum WidgetItem: Int, CaseIterable, Identifiable {
    case nextEvent, today, battery, calendar, login
    var id: Int { rawValue }
}

struct WidgetsList: View {
    @Environment(AppState.self) private var state
    @Environment(WidgetsModel.self) private var model
    @Binding var selection: WidgetItem

    var body: some View {
        ForEach(WidgetItem.allCases) { item in
            HolanRow(title: title(item), subtitle: subtitle(item), status: status(item),
                     selected: selection == item) { selection = item }
        }
    }

    private func title(_ item: WidgetItem) -> String {
        switch item {
        case .nextEvent: state.l10n(.wNextEvent)
        case .today:     state.l10n(.wToday)
        case .battery:   state.l10n(.wBattery)
        case .calendar:  state.l10n(.wCalendar)
        case .login:     state.l10n(.wLogin)
        }
    }

    private func subtitle(_ item: WidgetItem) -> String {
        switch item {
        case .nextEvent: state.l10n(.wNextEventSub)
        case .today:     state.l10n(.wTodaySub)
        case .battery:   state.l10n(.wBatterySub)
        case .calendar:
            switch model.calendarStatus {
            case .fullAccess:    state.l10n(.wCalOn)
            case .notDetermined: state.l10n(.wCalOff)
            default:             state.l10n(.wCalDenied)
            }
        case .login: state.l10n(model.launchAtLogin ? .wLoginOn : .wLoginOff)
        }
    }

    private func status(_ item: WidgetItem) -> Color? {
        switch item {
        case .calendar: model.calendarStatus == .fullAccess ? .green : .orange
        default:        nil
        }
    }
}

struct WidgetsCard: View {
    @Environment(AppState.self) private var state
    @Environment(WidgetsModel.self) private var model
    let item: WidgetItem

    var body: some View {
        switch item {
        case .nextEvent, .today, .battery:
            WidgetPreviewCard(index: item.rawValue, total: WidgetItem.allCases.count,
                              corner: (state.l10n(.refreshWidgets), "arrow.clockwise", { model.reloadAllWidgets() })) {
                preview(item)
            } footer: {
                HolanGlassSheet {
                    Text(blurb(item)).widgetDetailText()
                    Label(state.l10n(.wAddHint), systemImage: "plus.rectangle.on.rectangle")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundStyle(.secondary)
                }
            }
        case .calendar:
            HolanPictureCard(
                art: HolanArt(symbol: "calendar", top: Color(red: 0.42, green: 0.2, blue: 0.24), bottom: Color(red: 0.88, green: 0.66, blue: 0.5)),
                index: item.rawValue,
                total: WidgetItem.allCases.count,
                corner: model.calendarStatus == .fullAccess || model.calendarStatus == .notDetermined
                    ? nil
                    : (state.l10n(.openPrivacySettings), "arrow.up.right", { model.openCalendarPrivacySettings() })
            ) {
                HolanGlassSheet { calendarDetail }
            }
        case .login:
            HolanPictureCard(
                art: HolanArt(symbol: "power", top: Color(red: 0.18, green: 0.3, blue: 0.24), bottom: Color(red: 0.7, green: 0.78, blue: 0.6)),
                index: item.rawValue,
                total: WidgetItem.allCases.count
            ) {
                HolanGlassSheet {
                    Text(state.l10n(.wLoginBody)).widgetDetailText()
                    Toggle(state.l10n(.wLoginToggle), isOn: Binding(
                        get: { model.launchAtLogin },
                        set: { model.setLaunchAtLogin($0) }
                    ))
                    .toggleStyle(.switch)
                    .font(.system(size: 13, weight: .medium))
                }
            }
        }
    }

    @ViewBuilder
    private var calendarDetail: some View {
        Text(state.l10n(.wCalBody)).widgetDetailText()
        switch model.calendarStatus {
        case .fullAccess:
            Label(state.l10n(.wCalOn), systemImage: "checkmark.circle.fill")
                .font(.system(size: 12.5, weight: .medium))
                .foregroundStyle(.green)
        case .notDetermined:
            Button(state.l10n(.wCalAllow)) {
                Task { await model.requestCalendarAccess() }
            }
            .controlSize(.regular)
        default:
            Label(state.l10n(.wCalDeniedBody), systemImage: "exclamationmark.triangle.fill")
                .font(.system(size: 12.5, weight: .medium))
                .foregroundStyle(.orange)
        }
    }

    @ViewBuilder
    private func preview(_ item: WidgetItem) -> some View {
        switch item {
        case .nextEvent: WidgetPreviewFrame(family: .systemSmall) { NextEventView(entry: model.eventsEntry) }
        case .today:     WidgetPreviewFrame(family: .systemSmall) { DateCardView(entry: model.eventsEntry) }
        default:         WidgetPreviewFrame(family: .systemSmall) { BatteryCardView(entry: model.batteryEntry) }
        }
    }

    private func blurb(_ item: WidgetItem) -> String {
        switch item {
        case .nextEvent: state.l10n(.wNextEventBody)
        case .today:     state.l10n(.wTodayBody)
        default:         state.l10n(.wBatteryBody)
        }
    }
}

/// A picture card whose art is the widget itself, shown at a larger scale
/// on a dark gradient, with the usual counter, ↗ button and glass sheet.
private struct WidgetPreviewCard<Preview: View, Footer: View>: View {
    let index: Int
    let total: Int
    var corner: (label: String, systemImage: String, action: () -> Void)?
    @ViewBuilder var preview: () -> Preview
    @ViewBuilder var footer: () -> Footer

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.16, green: 0.18, blue: 0.24), Color(red: 0.36, green: 0.34, blue: 0.42)],
                           startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [Color.white.opacity(0.18), .clear], center: .init(x: 0.75, y: 0.1),
                           startRadius: 0, endRadius: 320)
            VStack {
                preview()
                    .scaleEffect(1.25)
                    .shadow(color: .black.opacity(0.35), radius: 22, y: 12)
                    .padding(.top, 70)
                    .id(index)
                    .transition(.opacity.combined(with: .scale(scale: 0.94)))
                Spacer()
            }
            VStack(spacing: 0) {
                HStack {
                    Spacer()
                    if let corner {
                        HolanCornerButton(systemImage: corner.systemImage, label: corner.label, action: corner.action)
                    }
                }
                Spacer()
                VStack(alignment: .leading, spacing: 12) {
                    HolanCounterPill(index: index, total: total)
                    footer()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(18)
        }
        .clipShape(RoundedRectangle(cornerRadius: 30, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 30, style: .continuous).strokeBorder(Color.white.opacity(0.08)))
        .shadow(color: .black.opacity(0.25), radius: 24, y: 14)
        .animation(.spring(response: 0.45, dampingFraction: 0.86), value: index)
    }
}

private extension Text {
    func widgetDetailText() -> some View {
        self.font(.system(size: 13.5))
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
