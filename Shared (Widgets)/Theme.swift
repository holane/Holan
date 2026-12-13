import SwiftUI
import WidgetKit

enum Theme {
    // Gris uni : macOS ajoute lui-même le dégradé et le liseré du bureau.
    // Gris très sombre, choisi pour un rendu bien noir sur le bureau.
    static let card = Color(red: 0.045, green: 0.045, blue: 0.05)
    static let inner = Color(red: 0.21, green: 0.21, blue: 0.22)
    static let green = Color(red: 0.12, green: 0.86, blue: 0.38)
    static let cyan = Color(red: 0.19, green: 0.84, blue: 0.84)
    static let red = Color(red: 0.93, green: 0.16, blue: 0.33)
    static let yellow = Color(red: 0.98, green: 0.80, blue: 0.16)
    static let purple = Color(red: 0.62, green: 0.25, blue: 0.95)
    /// Terre cuite de la marque (#E3876B, la teinte du mode sombre de l'app).
    static let brand = Color(red: 0.89, green: 0.53, blue: 0.42)
    static let secondary = Color.white.opacity(0.55)
    static let track = Color.white.opacity(0.18)
}

/// Couleurs adaptées au mode de rendu du widget. Quand macOS désature les widgets
/// (style monochrome, ou fenêtre au premier plan), les teintes deviennent des gris
/// proches les uns des autres : on passe alors les accents en blanc pour rester lisible.
struct Palette {
    let mode: WidgetRenderingMode
    var isFullColor: Bool { mode == .fullColor }

    func callAsFunction(_ color: Color) -> Color { isFullColor ? color : .white }
    var inner: Color { isFullColor ? Theme.inner : Color.white.opacity(0.15) }
}

extension Color {
    init(hex: String) {
        var value: UInt64 = 0
        Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&value)
        self.init(red: Double((value >> 16) & 0xFF) / 255,
                  green: Double((value >> 8) & 0xFF) / 255,
                  blue: Double(value & 0xFF) / 255)
    }
}

/// Petit titre en capitales (« UP NEXT », « UPDATED »).
struct Caption: View {
    let text: LocalizedStringResource
    init(_ text: LocalizedStringResource) { self.text = text }

    var body: some View {
        Text(String(localized: text).uppercased())
            .font(.system(size: 11, weight: .medium))
            .tracking(0.6)
            .foregroundStyle(Theme.secondary)
            .lineLimit(1)
    }
}

/// Taille réelle des widgets macOS, pour les aperçus dans l'app.
extension WidgetFamily {
    var previewSize: CGSize {
        switch self {
        case .systemSmall: CGSize(width: 170, height: 170)
        case .systemMedium: CGSize(width: 364, height: 170)
        default: CGSize(width: 364, height: 382)
        }
    }
}

/// Encadre une vue de widget comme sur le bureau (utilisé par l'app).
struct WidgetPreviewFrame<Content: View>: View {
    let family: WidgetFamily
    @ViewBuilder let content: Content

    var body: some View {
        content
            .frame(width: family.previewSize.width, height: family.previewSize.height)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            .environment(\.colorScheme, .dark)
    }
}
