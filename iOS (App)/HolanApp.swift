//
//  HolanApp.swift
//  iOS (App)
//
//  The iPhone and iPad host app. Its job is to get the Safari extension
//  switched on and to show what it can do; everything else happens in
//  Safari. Same visual language as the Mac app (Shared (App)/HolanDesign.swift).
//

import SwiftUI
import UIKit
import UserNotifications
#if canImport(FoundationModels)
import FoundationModels
#endif

@main
struct HolanApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            HomeView()
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // The Safari extension posts "response ready" when a reply finishes
        // after its panel was closed; ask here, where the prompt makes sense.
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
        return true
    }
}

// MARK: - Strings (English and French; other languages read English)

private let isFrench = (Locale.preferredLanguages.first ?? "en").hasPrefix("fr")
private func tr(_ en: String, _ fr: String) -> String { isFrench ? fr : en }

// MARK: - Content

enum HomeTab: Hashable { case setup, features }

private struct Item: Identifiable {
    let id: Int
    let title: String
    let subtitle: String
    let body: String
    let art: HolanArt
    var status: Color? = nil
    var corner: (label: String, action: () -> Void)? = nil
}

struct HomeView: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.openURL) private var openURL

    @State private var tab: HomeTab = .setup
    @State private var selected = [HomeTab.setup: 0, HomeTab.features: 0]

    private var items: [Item] { tab == .setup ? setupItems : featureItems }
    private var index: Int { min(selected[tab] ?? 0, items.count - 1) }

    var body: some View {
        Group {
            if sizeClass == .regular {
                VStack(spacing: 0) {
                    tabBar.padding(.top, 20)
                    HStack(alignment: .top, spacing: 28) {
                        ScrollView { rows }.frame(width: 380).scrollIndicators(.hidden)
                        card.frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                    .padding(28)
                }
            } else {
                ScrollView {
                    VStack(spacing: 18) {
                        tabBar.padding(.top, 8)
                        card.frame(height: 340)
                        rows
                    }
                    .padding(.horizontal, 16)
                    .padding(.bottom, 24)
                }
                .scrollIndicators(.hidden)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(HolanPalette.panel(scheme).ignoresSafeArea())
    }

    private var tabBar: some View {
        HolanTabBar(
            tabs: [(.setup, tr("Set up", "Activer")), (.features, tr("Discover", "Découvrir"))],
            selection: $tab,
            accent: (tr("Try it", "Essayer"), { openURL(sampleArticle) }),
            showsMark: sizeClass == .regular
        )
    }

    private var rows: some View {
        VStack(spacing: 4) {
            ForEach(items) { item in
                HolanRow(title: item.title, subtitle: item.subtitle, status: item.status,
                         selected: item.id == index) {
                    selected[tab] = item.id
                }
            }
        }
    }

    private var card: some View {
        let item = items[index]
        return HolanPictureCard(
            art: item.art,
            index: index,
            total: items.count,
            corner: item.corner.map { ($0.label, "arrow.up.right", $0.action) }
        ) {
            HolanGlassSheet {
                Text(item.body)
                    .font(.system(size: 14.5))
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    // MARK: Setup: the four steps to a working extension

    private var setupItems: [Item] {
        let openSettings: (String, () -> Void) = (tr("Open Settings", "Ouvrir Réglages"), {
            if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
        })
        return [
            Item(id: 0,
                 title: tr("Open Settings", "Ouvre Réglages"),
                 subtitle: tr("Apps › Safari › Extensions", "Apps › Safari › Extensions"),
                 body: tr("In the Settings app, scroll to Apps, then open Safari › Extensions.",
                          "Dans l'app Réglages, descends jusqu'à Apps, puis ouvre Safari › Extensions."),
                 art: HolanArt(symbol: "gearshape"),
                 corner: openSettings),
            Item(id: 1,
                 title: tr("Turn on Holane", "Active Holane"),
                 subtitle: tr("Then allow “All Websites”", "Puis autorise « Tous les sites web »"),
                 body: tr("Holane reads the page you're on to summarize, translate or archive it. With Apple Intelligence, nothing leaves your device.",
                          "Holane lit la page ouverte pour la résumer, la traduire ou l'archiver. Avec Apple Intelligence, rien ne quitte ton appareil."),
                 art: HolanArt(symbol: "switch.2", top: Color(red: 0.2, green: 0.36, blue: 0.33), bottom: Color(red: 0.8, green: 0.74, blue: 0.56)),
                 corner: openSettings),
            Item(id: 2,
                 title: tr("Open it in Safari", "Ouvre-le dans Safari"),
                 subtitle: tr("Page menu › Extensions › Holane", "Menu de la page › Extensions › Holane"),
                 body: tr("Holane opens as a panel over the page, with the page already attached to your question.",
                          "Holane s'ouvre en panneau par-dessus la page, avec la page déjà jointe à ta question."),
                 art: HolanArt(symbol: "safari")),
            Item(id: 3,
                 title: tr("Try it", "Essaie"),
                 subtitle: tr("Open an article, tap Summarize", "Ouvre un article, touche Résumer"),
                 body: tr("The ↗ button opens a sample article in Safari. Open Holane there and pick an action.",
                          "Le bouton ↗ ouvre un article d'exemple dans Safari. Ouvre Holane dessus et choisis une action."),
                 art: HolanArt(symbol: "doc.text", top: Color(red: 0.36, green: 0.3, blue: 0.55), bottom: Color(red: 0.86, green: 0.62, blue: 0.55)),
                 corner: (tr("Open a sample article", "Ouvrir un article d'exemple"), { openURL(sampleArticle) })),
        ]
    }

    // MARK: Features: what the extension does once it's on

    private var featureItems: [Item] {
        [
            Item(id: 0,
                 title: tr("Summarize & explain", "Résumer et expliquer"),
                 subtitle: tr("One tap, on any page", "Une touche, sur n'importe quelle page"),
                 body: tr("Summarize, explain or analyze the page. Replies keep going if you close the panel, and a notification tells you when they're ready.",
                          "Résume, explique ou analyse la page. La réponse continue si tu fermes le panneau, et une notification te prévient quand elle est prête."),
                 art: HolanArt(symbol: "list.bullet.rectangle")),
            Item(id: 1,
                 title: tr("Translate", "Traduire"),
                 subtitle: tr("The page or just the selection", "La page entière ou la sélection"),
                 body: tr("Translate a whole article into your language, or select a passage to translate it in place.",
                          "Traduis tout un article dans ta langue, ou sélectionne un passage pour le traduire sur place."),
                 art: HolanArt(symbol: "character.bubble", top: Color(red: 0.2, green: 0.36, blue: 0.33), bottom: Color(red: 0.8, green: 0.74, blue: 0.56))),
            Item(id: 2,
                 title: tr("Archive pages", "Archiver des pages"),
                 subtitle: tr("A readable copy with a summary", "Une copie lisible, avec résumé"),
                 body: tr("Save the page you're reading with a short summary and tags, then search your archives later.",
                          "Garde la page que tu lis avec un court résumé et des étiquettes, puis retrouve-la dans tes archives."),
                 art: HolanArt(symbol: "bookmark", top: Color(red: 0.3, green: 0.32, blue: 0.4), bottom: Color(red: 0.78, green: 0.7, blue: 0.62))),
            Item(id: 3,
                 title: tr("Proofreading", "Correcteur"),
                 subtitle: tr("Spelling and grammar as you type", "Orthographe et grammaire pendant la saisie"),
                 body: tr("Mistakes are underlined in the text fields of any site; tap one to fix it. You can turn it off per site.",
                          "Les fautes sont soulignées dans les champs de n'importe quel site ; touche-les pour corriger. Désactivable site par site."),
                 art: HolanArt(symbol: "textformat.abc.dottedunderline", top: Color(white: 0.3), bottom: Color(white: 0.72))),
            Item(id: 4,
                 title: tr("Your model", "Ton modèle"),
                 subtitle: onDeviceReady
                    ? tr("Apple Intelligence is ready", "Apple Intelligence est prête")
                    : tr("Apple Intelligence is off · use your own key", "Apple Intelligence est coupée · utilise ta clé"),
                 body: tr("Apple Intelligence answers on your device. You can also pick Gemini, Mistral or Claude with your own API key in the extension's settings.",
                          "Apple Intelligence répond sur ton appareil. Tu peux aussi choisir Gemini, Mistral ou Claude avec ta propre clé API dans les réglages de l'extension."),
                 art: HolanArt(symbol: "sparkles", top: Color(red: 0.36, green: 0.3, blue: 0.55), bottom: Color(red: 0.86, green: 0.62, blue: 0.55)),
                 status: onDeviceReady ? .green : .orange),
        ]
    }

    private var sampleArticle: URL {
        URL(string: tr("https://en.wikipedia.org/wiki/Mudbrick", "https://fr.wikipedia.org/wiki/Adobe_(brique)"))!
    }

    private var onDeviceReady: Bool {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) { return SystemLanguageModel.default.isAvailable }
        #endif
        return false
    }
}

#Preview {
    HomeView()
}
