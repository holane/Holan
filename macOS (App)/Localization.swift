//
//  Localization.swift
//  macOS (App)
//
//  i18n dictionary mirroring the Safari extension's popup.js.
//

import Foundation

enum L10nKey: String {
    case needOnDevice, summary, explain, analyze, language
    case languageHint, theme, themeHint, themeSystem, themeDark
    case themeLight, show, notConnected, connected, promptSummary
    case promptExplain, promptAnalyze, quickAsk, quickAskAskAnything, quickAskUseSelection
    case quickAskUseClipboard, copy, quickAskShortcut, quickAskShortcutHint, quickAskRecording
    case quickAskReset, quitHolan, tabSetup, tabShortcuts, safariExtension
    case extOn, extOff, extUnknown, extBody, openSafariSettings
    case aiReady, aiOff, aiBody, openAISettings, quickAskSub
    case quickAskBody, axGranted, axMissing, axAllow, appearance
    case appearanceBody, scOpen, scOpenSub, scOpenBody, scSummarize
    case scSummarizeSub, scSummarizeBody, scRightClick, scRightClickSub, scRightClickBody
    case scMention, scMentionSub, scMentionBody
    case tabWidgets, refreshWidgets, wNextEvent, wNextEventSub, wNextEventBody
    case wToday, wTodaySub, wTodayBody, wBattery, wBatterySub
    case wBatteryBody, wAddHint, wCalendar, wCalOn, wCalOff
    case wCalDenied, wCalBody, wCalAllow, wCalDeniedBody, openPrivacySettings
    case wLogin, wLoginOn, wLoginOff, wLoginBody, wLoginToggle
}

enum L10n {
    static func string(_ key: L10nKey, in lang: AppLanguage) -> String {
        table(for: lang)[key] ?? table(for: .en)[key] ?? key.rawValue
    }

    static func languageDisplayName(for lang: AppLanguage) -> String {
        switch lang {
        case .en: "English"
        case .fr: "Français"
        case .es: "Español"
        case .de: "Deutsch"
        case .it: "Italiano"
        case .pt: "Português"
        case .nl: "Nederlands"
        case .ja: "日本語"
        case .zh: "中文"
        case .ko: "한국어"
        case .ar: "العربية"
        case .ru: "Русский"
        }
    }

    private static func table(for lang: AppLanguage) -> [L10nKey: String] {
        switch lang {
        case .en: return en
        case .fr: return fr
        case .es: return es
        case .de: return de
        case .it: return it
        case .pt: return pt
        case .nl: return nl
        case .ja: return ja
        case .zh: return zh
        case .ko: return ko
        case .ar: return ar
        case .ru: return ru
        }
    }

    private static let en: [L10nKey: String] = [
        .needOnDevice: "Holane needs Apple Intelligence to reply.",
        .summary: "Summarize",
        .explain: "Explain",
        .analyze: "Analyze",
        .language: "Language",
        .languageHint: "Used for both the interface and assistant replies.",
        .theme: "Theme",
        .themeHint: "Follow your device theme or choose one manually.",
        .themeSystem: "System",
        .themeDark: "Dark",
        .themeLight: "Light",
        .show: "Show",
        .notConnected: "Apple Intelligence unavailable — replies are simulated.",
        .connected: "Connected",
        .promptSummary: "Please summarize this conversation for me.",
        .promptExplain: "Explain this in plain language.",
        .promptAnalyze: "Analyze the key points, structure, arguments, and insights.",
        .quickAsk: "Quick Ask",
        .quickAskAskAnything: "Ask anything…",
        .quickAskUseSelection: "Use selection",
        .quickAskUseClipboard: "Use clipboard",
        .copy: "Copy",
        .quickAskShortcut: "Global shortcut",
        .quickAskShortcutHint: "Summon Quick Ask from any app with this shortcut.",
        .quickAskRecording: "Press shortcut…",
        .quickAskReset: "Reset to default",
        .quitHolan: "Quit Holane",
        .tabSetup: "Setup",
        .tabShortcuts: "Shortcuts",
        .safariExtension: "Safari extension",
        .extOn: "On in Safari",
        .extOff: "Off — turn it on",
        .extUnknown: "Checking…",
        .extBody: "Holane lives in Safari's toolbar. Turn it on, then allow it on every website so it can read the page you're on.",
        .openSafariSettings: "Open Safari settings",
        .aiReady: "Ready, on this Mac",
        .aiOff: "Unavailable",
        .aiBody: "Replies are written on this Mac: your pages and questions stay here. Cloud models (Gemini, Mistral, Claude) are optional, with your own key, in the extension's settings.",
        .openAISettings: "Open Apple Intelligence settings",
        .quickAskSub: "{key}, in any app",
        .quickAskBody: "A floating box above any app. It picks up your selection, or the clipboard, and answers on-device.",
        .axGranted: "Can read your selection",
        .axMissing: "Needs Accessibility access to read your selection",
        .axAllow: "Allow",
        .appearance: "Language & look",
        .appearanceBody: "Shared with the Safari extension.",
        .scOpen: "Open Holane",
        .scOpenSub: "⌃⇧H in Safari",
        .scOpenBody: "Opens the panel on the page you're reading. The page is attached to your question automatically.",
        .scSummarize: "Summarize the page",
        .scSummarizeSub: "⌃⇧S in Safari",
        .scSummarizeBody: "Starts a summary straight away; it keeps going even if you close the panel, and a notification tells you when it's ready.",
        .scRightClick: "Right-click",
        .scRightClickSub: "Explain, translate, rewrite",
        .scRightClickBody: "Select text on a page to explain or translate it, or right-click in a text field to improve or fix what you wrote. Your own quick actions show up here too.",
        .scMention: "Mention a tab",
        .scMentionSub: "Type @ in the message box",
        .scMentionBody: "Adds another open tab to the conversation, to compare two pages or ask about both at once.",
        .tabWidgets: "Widgets",
        .refreshWidgets: "Refresh widgets",
        .wNextEvent: "Up next",
        .wNextEventSub: "Countdown to your next event",
        .wNextEventBody: "A countdown, a timeline of the next few hours and the events left today.",
        .wToday: "Today",
        .wTodaySub: "Day, date and next meeting",
        .wTodayBody: "The day, the date and your next meeting, at a glance.",
        .wBattery: "Battery",
        .wBatterySub: "Charge and time left",
        .wBatteryBody: "Your Mac's charge level and how long it has left, or until it's full.",
        .wAddHint: "Right-click the desktop › Edit Widgets…, then look for Holane.",
        .wCalendar: "Calendar",
        .wCalOn: "Access granted",
        .wCalOff: "Not allowed yet",
        .wCalDenied: "Access denied",
        .wCalBody: "Up next and Today read your calendars on this Mac. Nothing leaves it.",
        .wCalAllow: "Allow calendar access",
        .wCalDeniedBody: "Turn on Holane in System Settings › Privacy & Security › Calendars.",
        .openPrivacySettings: "Open Privacy settings",
        .wLogin: "Open at login",
        .wLoginOn: "On",
        .wLoginOff: "Off",
        .wLoginBody: "Holane stays in the menu bar to keep the battery and calendar widgets current, with Quick Ask one shortcut away.",
        .wLoginToggle: "Open Holane when you log in",
    ]

    private static let fr: [L10nKey: String] = [
        .needOnDevice: "Holane a besoin d'Apple Intelligence pour répondre.",
        .summary: "Résumer",
        .explain: "Expliquer",
        .analyze: "Analyser",
        .language: "Langue",
        .languageHint: "Utilisée pour l'interface et les réponses de l'assistant.",
        .theme: "Thème",
        .themeHint: "Suit le thème de l'appareil ou utilise votre choix.",
        .themeSystem: "Système",
        .themeDark: "Sombre",
        .themeLight: "Clair",
        .show: "Afficher",
        .notConnected: "Apple Intelligence indisponible — les réponses sont simulées.",
        .connected: "Connecté",
        .promptSummary: "Peux-tu résumer cette conversation pour moi ?",
        .promptExplain: "Explique cela en termes simples.",
        .promptAnalyze: "Analyse les points clés, la structure, les arguments et les enseignements.",
        .quickAsk: "Question rapide",
        .quickAskAskAnything: "Posez n'importe quelle question…",
        .quickAskUseSelection: "Utiliser la sélection",
        .quickAskUseClipboard: "Utiliser le presse-papiers",
        .copy: "Copier",
        .quickAskShortcut: "Raccourci global",
        .quickAskShortcutHint: "Ouvrez Question rapide depuis n'importe quelle app avec ce raccourci.",
        .quickAskRecording: "Appuyez sur le raccourci…",
        .quickAskReset: "Réinitialiser par défaut",
        .quitHolan: "Quitter Holane",
        .tabSetup: "Configuration",
        .tabShortcuts: "Raccourcis",
        .safariExtension: "Extension Safari",
        .extOn: "Activée dans Safari",
        .extOff: "Désactivée — à activer",
        .extUnknown: "Vérification…",
        .extBody: "Holane vit dans la barre d'outils de Safari. Active-le, puis autorise-le sur tous les sites pour qu'il puisse lire la page ouverte.",
        .openSafariSettings: "Ouvrir les réglages de Safari",
        .aiReady: "Prête, sur ce Mac",
        .aiOff: "Indisponible",
        .aiBody: "Les réponses sont rédigées sur ce Mac : tes pages et tes questions y restent. Les modèles cloud (Gemini, Mistral, Claude) sont optionnels, avec ta propre clé, dans les réglages de l'extension.",
        .openAISettings: "Ouvrir les réglages d'Apple Intelligence",
        .quickAskSub: "{key}, dans n'importe quelle app",
        .quickAskBody: "Une fenêtre flottante au-dessus de toutes les apps. Elle reprend ta sélection, ou le presse-papiers, et répond sur l'appareil.",
        .axGranted: "Peut lire ta sélection",
        .axMissing: "Doit avoir l'accès Accessibilité pour lire ta sélection",
        .axAllow: "Autoriser",
        .appearance: "Langue et apparence",
        .appearanceBody: "Partagés avec l'extension Safari.",
        .scOpen: "Ouvrir Holane",
        .scOpenSub: "⌃⇧H dans Safari",
        .scOpenBody: "Ouvre le panneau sur la page que tu lis. La page est jointe automatiquement à ta question.",
        .scSummarize: "Résumer la page",
        .scSummarizeSub: "⌃⇧S dans Safari",
        .scSummarizeBody: "Lance un résumé tout de suite ; il continue même si tu fermes le panneau, et une notification te prévient quand il est prêt.",
        .scRightClick: "Clic droit",
        .scRightClickSub: "Expliquer, traduire, reformuler",
        .scRightClickBody: "Sélectionne un texte pour l'expliquer ou le traduire, ou fais un clic droit dans un champ pour améliorer ou corriger ce que tu as écrit. Tes actions rapides y apparaissent aussi.",
        .scMention: "Mentionner un onglet",
        .scMentionSub: "Tape @ dans le champ",
        .scMentionBody: "Ajoute un autre onglet ouvert à la conversation, pour comparer deux pages ou poser une question sur les deux.",
        .tabWidgets: "Widgets",
        .refreshWidgets: "Rafraîchir les widgets",
        .wNextEvent: "Prochain événement",
        .wNextEventSub: "Compte à rebours jusqu'au suivant",
        .wNextEventBody: "Un compte à rebours, la frise des prochaines heures et les événements restants de la journée.",
        .wToday: "Aujourd'hui",
        .wTodaySub: "Jour, date et prochaine réunion",
        .wTodayBody: "Le jour, la date et votre prochaine réunion, d'un coup d'œil.",
        .wBattery: "Batterie",
        .wBatterySub: "Charge et autonomie",
        .wBatteryBody: "Le niveau de charge du Mac et le temps qu'il lui reste, ou avant la charge complète.",
        .wAddHint: "Clic droit sur le bureau › Modifier les widgets…, puis cherchez Holane.",
        .wCalendar: "Calendrier",
        .wCalOn: "Accès autorisé",
        .wCalOff: "Pas encore autorisé",
        .wCalDenied: "Accès refusé",
        .wCalBody: "Prochain événement et Aujourd'hui lisent vos calendriers sur ce Mac. Rien n'en sort.",
        .wCalAllow: "Autoriser l'accès au calendrier",
        .wCalDeniedBody: "Activez Holane dans Réglages Système › Confidentialité et sécurité › Calendriers.",
        .openPrivacySettings: "Ouvrir les réglages de confidentialité",
        .wLogin: "Ouvrir au démarrage",
        .wLoginOn: "Activé",
        .wLoginOff: "Désactivé",
        .wLoginBody: "Holane reste dans la barre des menus pour garder les widgets batterie et calendrier à jour, avec Quick Ask à portée de raccourci.",
        .wLoginToggle: "Ouvrir Holane à l'ouverture de session",
    ]

    private static let es: [L10nKey: String] = [
        .summary: "Resumir",
        .explain: "Explicar",
        .analyze: "Analizar",
        .language: "Idioma",
        .languageHint: "Usado para la interfaz y las respuestas del asistente.",
        .theme: "Tema",
        .themeHint: "Sigue el tema del dispositivo o elige uno manualmente.",
        .themeSystem: "Sistema",
        .themeDark: "Oscuro",
        .themeLight: "Claro",
        .notConnected: "Apple Intelligence no disponible — las respuestas son simuladas.",
        .connected: "Conectado",
        .promptSummary: "Resume esta conversación, por favor.",
        .promptExplain: "Explica esto en términos sencillos.",
        .promptAnalyze: "Analiza los puntos clave, la estructura, los argumentos y las ideas.",
        .quickAsk: "Pregunta rápida",
        .quickAskAskAnything: "Pregunta lo que sea…",
        .quickAskUseSelection: "Usar selección",
        .quickAskUseClipboard: "Usar portapapeles",
        .copy: "Copiar",
        .quickAskShortcut: "Atajo global",
        .quickAskShortcutHint: "Abre Pregunta rápida desde cualquier app con este atajo.",
        .quickAskRecording: "Pulsa el atajo…",
        .quickAskReset: "Restablecer",
        .quitHolan: "Salir de Holane",
    ]

    private static let de: [L10nKey: String] = [
        .summary: "Zusammenfassen",
        .explain: "Erklären",
        .analyze: "Analysieren",
        .language: "Sprache",
        .languageHint: "Wird für Oberfläche und Antworten verwendet.",
        .theme: "Erscheinungsbild",
        .themeHint: "Folgt dem Gerätethema oder wähle manuell.",
        .themeSystem: "System",
        .themeDark: "Dunkel",
        .themeLight: "Hell",
        .notConnected: "Apple Intelligence nicht verfügbar — Antworten werden simuliert.",
        .connected: "Verbunden",
        .promptSummary: "Bitte fasse dieses Gespräch zusammen.",
        .promptExplain: "Erkläre das in einfacher Sprache.",
        .promptAnalyze: "Analysiere die Hauptpunkte, Struktur, Argumente und Erkenntnisse.",
        .quickAsk: "Schnellfrage",
        .quickAskAskAnything: "Frag irgendetwas…",
        .quickAskUseSelection: "Auswahl verwenden",
        .quickAskUseClipboard: "Zwischenablage verwenden",
        .copy: "Kopieren",
        .quickAskShortcut: "Globaler Kurzbefehl",
        .quickAskShortcutHint: "Rufe Schnellfrage aus jeder App mit diesem Kurzbefehl auf.",
        .quickAskRecording: "Kurzbefehl drücken…",
        .quickAskReset: "Zurücksetzen",
        .quitHolan: "Holane beenden",
    ]

    private static let it: [L10nKey: String] = [
        .summary: "Riassumere",
        .explain: "Spiegare",
        .analyze: "Analizzare",
        .language: "Lingua",
        .languageHint: "Usata per l'interfaccia e le risposte dell'assistente.",
        .theme: "Tema",
        .themeHint: "Segue il tema del dispositivo o scegli manualmente.",
        .themeSystem: "Sistema",
        .themeDark: "Scuro",
        .themeLight: "Chiaro",
        .notConnected: "Apple Intelligence non disponibile — le risposte sono simulate.",
        .connected: "Connesso",
        .promptSummary: "Per favore, riassumi questa conversazione.",
        .promptExplain: "Spiega in termini semplici.",
        .promptAnalyze: "Analizza i punti chiave, la struttura, gli argomenti e le intuizioni.",
        .quickAsk: "Domanda rapida",
        .quickAskAskAnything: "Chiedi qualsiasi cosa…",
        .quickAskUseSelection: "Usa selezione",
        .quickAskUseClipboard: "Usa appunti",
        .copy: "Copia",
        .quickAskShortcut: "Scorciatoia globale",
        .quickAskShortcutHint: "Apri Domanda rapida da qualsiasi app con questa scorciatoia.",
        .quickAskRecording: "Premi la scorciatoia…",
        .quickAskReset: "Ripristina predefinito",
        .quitHolan: "Esci da Holane",
    ]

    private static let pt: [L10nKey: String] = [
        .summary: "Resumir",
        .explain: "Explicar",
        .analyze: "Analisar",
        .language: "Idioma",
        .languageHint: "Usado para a interface e respostas do assistente.",
        .theme: "Tema",
        .themeHint: "Segue o tema do dispositivo ou escolha manualmente.",
        .themeSystem: "Sistema",
        .themeDark: "Escuro",
        .themeLight: "Claro",
        .notConnected: "Apple Intelligence indisponível — as respostas são simuladas.",
        .connected: "Conectado",
        .promptSummary: "Por favor, resuma esta conversa.",
        .promptExplain: "Explique em termos simples.",
        .promptAnalyze: "Analise os pontos principais, estrutura, argumentos e insights.",
        .quickAsk: "Pergunta rápida",
        .quickAskAskAnything: "Pergunte qualquer coisa…",
        .quickAskUseSelection: "Usar seleção",
        .quickAskUseClipboard: "Usar área de transferência",
        .copy: "Copiar",
        .quickAskShortcut: "Atalho global",
        .quickAskShortcutHint: "Abra Pergunta rápida de qualquer app com este atalho.",
        .quickAskRecording: "Pressione o atalho…",
        .quickAskReset: "Restaurar padrão",
        .quitHolan: "Sair do Holane",
    ]

    private static let nl: [L10nKey: String] = [
        .summary: "Samenvatten",
        .explain: "Uitleggen",
        .analyze: "Analyseren",
        .language: "Taal",
        .languageHint: "Gebruikt voor de interface en antwoorden.",
        .theme: "Thema",
        .themeHint: "Volgt apparaatthema of kies handmatig.",
        .themeSystem: "Systeem",
        .themeDark: "Donker",
        .themeLight: "Licht",
        .notConnected: "Apple Intelligence niet beschikbaar — antwoorden worden gesimuleerd.",
        .connected: "Verbonden",
        .promptSummary: "Vat dit gesprek alsjeblieft samen.",
        .promptExplain: "Leg dit uit in eenvoudige taal.",
        .promptAnalyze: "Analyseer de kernpunten, structuur, argumenten en inzichten.",
        .quickAsk: "Snelle vraag",
        .quickAskAskAnything: "Vraag wat je wilt…",
        .quickAskUseSelection: "Selectie gebruiken",
        .quickAskUseClipboard: "Klembord gebruiken",
        .copy: "Kopiëren",
        .quickAskShortcut: "Globale sneltoets",
        .quickAskShortcutHint: "Open Snelle vraag vanuit elke app met deze sneltoets.",
        .quickAskRecording: "Druk op de sneltoets…",
        .quickAskReset: "Standaard herstellen",
        .quitHolan: "Holane afsluiten",
    ]

    private static let ja: [L10nKey: String] = [
        .summary: "要約",
        .explain: "説明",
        .analyze: "分析",
        .language: "言語",
        .languageHint: "インターフェースとアシスタントの応答に使用。",
        .theme: "テーマ",
        .themeHint: "デバイスのテーマに従うか手動で選択。",
        .themeSystem: "システム",
        .themeDark: "ダーク",
        .themeLight: "ライト",
        .notConnected: "Apple Intelligence は利用できません — 応答は模擬です。",
        .connected: "接続済み",
        .promptSummary: "この会話を要約してください。",
        .promptExplain: "わかりやすい言葉で説明してください。",
        .promptAnalyze: "重要なポイント、構造、論点、洞察を分析してください。",
        .quickAsk: "クイック質問",
        .quickAskAskAnything: "何でも質問してください…",
        .quickAskUseSelection: "選択範囲を使用",
        .quickAskUseClipboard: "クリップボードを使用",
        .copy: "コピー",
        .quickAskShortcut: "グローバルショートカット",
        .quickAskShortcutHint: "このショートカットでどのアプリからでもクイック質問を呼び出せます。",
        .quickAskRecording: "ショートカットを押してください…",
        .quickAskReset: "デフォルトに戻す",
        .quitHolan: "Holane を終了",
    ]

    private static let zh: [L10nKey: String] = [
        .summary: "摘要",
        .explain: "解释",
        .analyze: "分析",
        .language: "语言",
        .languageHint: "用于界面和助手的回复。",
        .theme: "主题",
        .themeHint: "跟随设备主题或手动选择。",
        .themeSystem: "系统",
        .themeDark: "深色",
        .themeLight: "浅色",
        .notConnected: "Apple Intelligence 不可用 — 回复为模拟。",
        .connected: "已连接",
        .promptSummary: "请总结这段对话。",
        .promptExplain: "用简单的话解释一下。",
        .promptAnalyze: "分析关键要点、结构、论点和见解。",
        .quickAsk: "快速提问",
        .quickAskAskAnything: "随便问点什么…",
        .quickAskUseSelection: "使用所选内容",
        .quickAskUseClipboard: "使用剪贴板",
        .copy: "复制",
        .quickAskShortcut: "全局快捷键",
        .quickAskShortcutHint: "使用此快捷键可在任何应用中唤出快速提问。",
        .quickAskRecording: "请按快捷键…",
        .quickAskReset: "恢复默认",
        .quitHolan: "退出 Holane",
    ]

    private static let ko: [L10nKey: String] = [
        .summary: "요약",
        .explain: "설명",
        .analyze: "분석",
        .language: "언어",
        .languageHint: "인터페이스와 어시스턴트 응답에 사용.",
        .theme: "테마",
        .themeHint: "기기 테마를 따르거나 수동 선택.",
        .themeSystem: "시스템",
        .themeDark: "다크",
        .themeLight: "라이트",
        .notConnected: "Apple Intelligence를 사용할 수 없음 — 응답은 시뮬레이션됩니다.",
        .connected: "연결됨",
        .promptSummary: "이 대화를 요약해 주세요.",
        .promptExplain: "쉬운 말로 설명해 주세요.",
        .promptAnalyze: "핵심 요점, 구조, 논거, 통찰을 분석해 주세요.",
        .quickAsk: "빠른 질문",
        .quickAskAskAnything: "무엇이든 물어보세요…",
        .quickAskUseSelection: "선택 항목 사용",
        .quickAskUseClipboard: "클립보드 사용",
        .copy: "복사",
        .quickAskShortcut: "전역 단축키",
        .quickAskShortcutHint: "이 단축키로 어떤 앱에서든 빠른 질문을 불러옵니다.",
        .quickAskRecording: "단축키를 누르세요…",
        .quickAskReset: "기본값으로 재설정",
        .quitHolan: "Holane 종료",
    ]

    private static let ar: [L10nKey: String] = [
        .summary: "تلخيص",
        .explain: "شرح",
        .analyze: "تحليل",
        .language: "اللغة",
        .languageHint: "تستخدم للواجهة وردود المساعد.",
        .theme: "السمة",
        .themeHint: "اتبع سمة الجهاز أو اختر يدويا.",
        .themeSystem: "النظام",
        .themeDark: "داكن",
        .themeLight: "فاتح",
        .notConnected: "Apple Intelligence غير متاح — الردود محاكاة.",
        .connected: "متصل",
        .promptSummary: "من فضلك لخص هذه المحادثة.",
        .promptExplain: "اشرح ذلك بكلمات بسيطة.",
        .promptAnalyze: "حلل النقاط الرئيسية والهيكل والحجج والرؤى.",
        .quickAsk: "سؤال سريع",
        .quickAskAskAnything: "اسأل أي شيء…",
        .quickAskUseSelection: "استخدام التحديد",
        .quickAskUseClipboard: "استخدام الحافظة",
        .copy: "نسخ",
        .quickAskShortcut: "اختصار عام",
        .quickAskShortcutHint: "استدعِ سؤالا سريعا من أي تطبيق بهذا الاختصار.",
        .quickAskRecording: "اضغط على الاختصار…",
        .quickAskReset: "إعادة التعيين الافتراضي",
        .quitHolan: "إنهاء Holane",
    ]

    private static let ru: [L10nKey: String] = [
        .summary: "Сводка",
        .explain: "Объяснить",
        .analyze: "Анализ",
        .language: "Язык",
        .languageHint: "Используется для интерфейса и ответов ассистента.",
        .theme: "Тема",
        .themeHint: "Следовать теме устройства или выбрать вручную.",
        .themeSystem: "Система",
        .themeDark: "Тёмная",
        .themeLight: "Светлая",
        .notConnected: "Apple Intelligence недоступен — ответы симулируются.",
        .connected: "Подключено",
        .promptSummary: "Пожалуйста, кратко изложи этот разговор.",
        .promptExplain: "Объясни это простыми словами.",
        .promptAnalyze: "Проанализируй ключевые моменты, структуру, аргументы и выводы.",
        .quickAsk: "Быстрый вопрос",
        .quickAskAskAnything: "Спросите что угодно…",
        .quickAskUseSelection: "Использовать выделение",
        .quickAskUseClipboard: "Использовать буфер обмена",
        .copy: "Копировать",
        .quickAskShortcut: "Глобальное сочетание",
        .quickAskShortcutHint: "Вызывайте Быстрый вопрос из любого приложения этим сочетанием.",
        .quickAskRecording: "Нажмите сочетание…",
        .quickAskReset: "Сбросить по умолчанию",
        .quitHolan: "Выйти из Holane",
    ]
}
