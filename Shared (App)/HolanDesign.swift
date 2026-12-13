//
//  HolanDesign.swift
//  Shared (App)
//
//  The visual language shared by the macOS and iOS host apps: a charcoal
//  panel, a pill tab bar, rows with a title and one quiet line where the
//  selected row is raised and gains an arrow, and a large picture card with
//  a "01 / 04" counter and a round ↗ button in its corner.
//

import SwiftUI

// MARK: - Palette

enum HolanPalette {
    static func panel(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(white: 0.122) : Color(red: 0.965, green: 0.961, blue: 0.949)
    }

    static func raised(_ scheme: ColorScheme) -> LinearGradient {
        scheme == .dark
            ? LinearGradient(colors: [Color.white.opacity(0.085), Color.white.opacity(0.045)], startPoint: .top, endPoint: .bottom)
            : LinearGradient(colors: [.white, Color(white: 0.985)], startPoint: .top, endPoint: .bottom)
    }

    static func edge(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color.white.opacity(0.07) : Color.black.opacity(0.06)
    }

    static func primary(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color.white.opacity(0.94) : Color.black.opacity(0.9)
    }

    static func dim(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color.white.opacity(0.58) : Color.black.opacity(0.55)
    }

    static func faint(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color.white.opacity(0.3) : Color.black.opacity(0.32)
    }

    static let glass = Color(white: 0.1).opacity(0.58)
}

// MARK: - Tab bar

/// Text tabs; the active one sits on a soft pill that slides between them.
/// An optional `accent` tab on the right is drawn as a filled pill (the
/// "Contact" slot of the reference) and runs an action instead of navigating.
struct HolanTabBar<Tab: Hashable>: View {
    let tabs: [(id: Tab, title: String)]
    @Binding var selection: Tab
    var accent: (title: String, action: () -> Void)? = nil

    @Environment(\.colorScheme) private var scheme
    @Namespace private var pill

    var body: some View {
        HStack(spacing: 4) {
            ForEach(tabs, id: \.id) { tab in
                let active = tab.id == selection
                Button {
                    withAnimation(.spring(response: 0.38, dampingFraction: 0.86)) { selection = tab.id }
                } label: {
                    Text(tab.title)
                        .font(.system(size: 15, weight: .medium))
                        .foregroundStyle(active ? HolanPalette.primary(scheme) : HolanPalette.dim(scheme))
                        .padding(.horizontal, 18)
                        .frame(height: 38)
                        .background {
                            if active {
                                Capsule()
                                    .fill(scheme == .dark ? Color.white.opacity(0.06) : .white)
                                    .overlay(Capsule().strokeBorder(HolanPalette.edge(scheme)))
                                    .shadow(color: .black.opacity(scheme == .dark ? 0.25 : 0.06), radius: 10, y: 4)
                                    .matchedGeometryEffect(id: "pill", in: pill)
                            }
                        }
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(active ? .isSelected : [])
            }
            if let accent {
                Button(action: accent.action) {
                    Text(accent.title)
                        .font(.system(size: 15, weight: .medium))
                        .foregroundStyle(HolanPalette.primary(scheme))
                        .padding(.horizontal, 18)
                        .frame(height: 38)
                        .background(Capsule().fill(scheme == .dark ? Color.black.opacity(0.28) : Color.black.opacity(0.06)))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

// MARK: - Rows

/// A list entry: a title, one muted line, and — when selected — a raised
/// card behind it with an arrow on the right.
struct HolanRow: View {
    let title: String
    let subtitle: String
    var status: Color? = nil
    let selected: Bool
    let action: () -> Void

    @Environment(\.colorScheme) private var scheme

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 8) {
                        Text(title)
                            .font(.system(size: 19, weight: .medium))
                            .foregroundStyle(selected ? HolanPalette.primary(scheme) : HolanPalette.dim(scheme))
                        if let status {
                            Circle().fill(status).frame(width: 7, height: 7)
                        }
                    }
                    Text(subtitle)
                        .font(.system(size: 14.5))
                        .foregroundStyle(selected ? HolanPalette.dim(scheme) : HolanPalette.faint(scheme))
                        .lineLimit(1)
                }
                Spacer(minLength: 8)
                Image(systemName: "arrow.right")
                    .font(.system(size: 16, weight: .medium))
                    .foregroundStyle(HolanPalette.primary(scheme))
                    .opacity(selected ? 1 : 0)
                    .offset(x: selected ? 0 : -6)
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                if selected {
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .fill(HolanPalette.raised(scheme))
                        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(HolanPalette.edge(scheme)))
                        .shadow(color: .black.opacity(scheme == .dark ? 0.22 : 0.07), radius: 14, y: 8)
                }
            }
            .contentShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        }
        .buttonStyle(.plain)
        .animation(.spring(response: 0.34, dampingFraction: 0.85), value: selected)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

// MARK: - Picture card

/// The illustration standing in for the reference's photograph: a two-tone
/// sky/sand gradient with a large symbol, tinted per item.
struct HolanArt: View {
    let symbol: String
    var top: Color = Color(red: 0.24, green: 0.49, blue: 0.55)
    var bottom: Color = Color(red: 0.84, green: 0.73, blue: 0.6)

    var body: some View {
        ZStack {
            LinearGradient(colors: [top, top.opacity(0.75), bottom.opacity(0.9), bottom],
                           startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [Color.white.opacity(0.22), .clear], center: .init(x: 0.75, y: 0.1),
                           startRadius: 0, endRadius: 320)
            Image(systemName: symbol)
                .font(.system(size: 92, weight: .light))
                .symbolRenderingMode(.hierarchical)
                .foregroundStyle(.white.opacity(0.92))
                .shadow(color: .black.opacity(0.18), radius: 18, y: 10)
                .offset(y: -18)
                .id(symbol)
                .transition(.opacity.combined(with: .scale(scale: 0.92)))
        }
    }
}

struct HolanCounterPill: View {
    let index: Int
    let total: Int

    var body: some View {
        Text(String(format: "%02d / %02d", index + 1, total))
            .font(.system(size: 15, weight: .semibold).monospacedDigit())
            .tracking(1)
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .frame(height: 40)
            .background(Capsule().fill(HolanPalette.glass))
            .background(Capsule().fill(.ultraThinMaterial))
            .overlay(Capsule().strokeBorder(Color.white.opacity(0.1)))
            .contentTransition(.numericText())
    }
}

struct HolanCornerButton: View {
    var systemImage = "arrow.up.right"
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemImage)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 52, height: 52)
                .background(Circle().fill(HolanPalette.glass))
                .background(Circle().fill(.ultraThinMaterial))
                .overlay(Circle().strokeBorder(Color.white.opacity(0.1)))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(label)
        .accessibilityLabel(label)
    }
}

/// Picture card: art fills it, ↗ sits top-right, the counter bottom-left,
/// and optional `footer` content rides on a glass sheet along the bottom.
struct HolanPictureCard<Footer: View>: View {
    let art: HolanArt
    let index: Int
    let total: Int
    var corner: (label: String, systemImage: String, action: () -> Void)? = nil
    @ViewBuilder var footer: () -> Footer

    var body: some View {
        ZStack {
            art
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

/// Frosted panel used on picture cards for text and controls.
struct HolanGlassSheet<Content: View>: View {
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 10, content: content)
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(.regularMaterial))
            .environment(\.colorScheme, .dark)
    }
}
