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

    /// The brand terracotta of the logo's disc (`AccentColor` in the asset
    /// catalog: #D9775A, #E3876B in dark mode).
    static let brand = Color.accentColor
}

// MARK: - Logo

/// The Holane mark drawn natively: a cursive "h" written in one pen stroke
/// across a terracotta disc. Same paths as `images/logo/holan-logo.svg`
/// (1024 × 1024 artboard); the stroke is near-black, or near-white in dark
/// mode so the parts outside the disc stay visible. It is opaque: a
/// translucent pen would show where the line crosses itself.
struct HolanMark: View {
    var showsDisc = true

    @Environment(\.colorScheme) private var scheme

    private static let frame = CGRect(x: 130, y: 180, width: 770, height: 630)
    private static let disc = svgPath("M 806.6 512.0 C 808.0 558.3 782.5 613.0 756.6 653.2 C 730.8 693.5 692.4 731.8 651.6 753.8 C 610.8 775.7 559.4 783.5 512.0 785.0 C 464.6 786.5 409.1 784.2 367.1 762.9 C 325.1 741.7 280.8 699.3 260.0 657.5 C 239.3 615.6 241.2 559.7 242.6 512.0 C 244.0 464.3 247.0 412.4 268.2 371.2 C 289.4 330.1 329.0 290.4 369.6 265.3 C 410.2 240.3 465.4 219.5 512.0 221.0 C 558.6 222.5 609.7 248.8 649.1 274.5 C 688.5 300.2 722.2 335.9 748.5 375.5 C 774.7 415.0 805.2 465.7 806.6 512.0 Z")
    private static let letter = svgPath("M 160 620 C 270 640 390 590 456 480 C 514 384 524 286 482 244 C 446 208 388 236 390 330 C 392 430 390 530 386 640 C 400 560 450 470 530 470 C 600 470 620 540 615 600 C 612 650 640 670 690 650 C 760 620 820 580 870 560")

    var body: some View {
        Canvas { context, size in
            let box = Self.frame
            let scale = min(size.width / box.width, size.height / box.height)
            let dx = (size.width - box.width * scale) / 2 - box.minX * scale
            let dy = (size.height - box.height * scale) / 2 - box.minY * scale
            let transform = CGAffineTransform(a: scale, b: 0, c: 0, d: scale, tx: dx, ty: dy)
            if showsDisc {
                context.fill(Self.disc.applying(transform), with: .color(HolanPalette.brand))
            }
            // Thicker than the 1024 px icon so it stays a pen line at 20–40 pt.
            let width = max(46 * scale, 1.6)
            context.stroke(Self.letter.applying(transform), with: .color(scheme == .dark ? Color(white: 0.96) : Color(white: 0.09)),
                           style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
        }
        .aspectRatio(Self.frame.width / Self.frame.height, contentMode: .fit)
        .accessibilityLabel("Holane")
    }

    /// Reads the "M x y C x y x y x y … Z" subset the logo paths use.
    private static func svgPath(_ d: String) -> Path {
        let tokens = d.split(separator: " ")
        var path = Path()
        var i = 0
        func number() -> CGFloat {
            defer { i += 1 }
            return CGFloat(Double(tokens[i]) ?? 0)
        }
        func point() -> CGPoint { CGPoint(x: number(), y: number()) }
        while i < tokens.count {
            switch tokens[i] {
            case "M": i += 1; path.move(to: point())
            case "C": i += 1; let c1 = point(), c2 = point(), end = point(); path.addCurve(to: end, control1: c1, control2: c2)
            case "Z": i += 1; path.closeSubpath()
            default: i += 1
            }
        }
        return path
    }
}

// MARK: - Tab bar

/// Text tabs; the active one sits on a soft pill that slides between them.
/// An optional `accent` tab on the right is drawn as a filled pill (the
/// "Contact" slot of the reference) and runs an action instead of navigating.
struct HolanTabBar<Tab: Hashable>: View {
    let tabs: [(id: Tab, title: String)]
    @Binding var selection: Tab
    var accent: (title: String, action: () -> Void)? = nil
    /// The logo on the left of the tabs; off where the bar is short of room.
    var showsMark = true

    @Environment(\.colorScheme) private var scheme
    @Namespace private var pill

    var body: some View {
        HStack(spacing: 4) {
            if showsMark {
                HolanMark()
                    .frame(width: 44, height: 36)
                    .padding(.trailing, 10)
            }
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
                        .foregroundStyle(.white)
                        .padding(.horizontal, 18)
                        .frame(height: 38)
                        .background(Capsule().fill(HolanPalette.brand))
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
                .background(Circle().fill(HolanPalette.brand))
                .overlay(Circle().strokeBorder(Color.white.opacity(0.18)))
                .shadow(color: .black.opacity(0.2), radius: 8, y: 4)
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
