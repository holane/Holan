//
//  Localization.swift
//  macOS (App)
//
//  i18n dictionary mirroring the Safari extension's popup.js.
//

import Foundation

enum L10nKey: String {
    case settings, back, newChat, history
    case welcomeTitle, welcomeSub
    case onboardingTitle, onboardingSub, getStarted, needOnDevice
    case summary, explain, analyze, browseSkills, browseSkillsHint
    case noConversations
    case askPlaceholder
    case language, languageHint
    case theme, themeHint, themeSystem, themeDark, themeLight
    case model, modelHint
    case providerOnDevice
    case show, hide
    case notConnected, connected, errorPrefix
    case attachFile, addTag, sendMessage
    case workspace, recentNotes, archived
    case search
    case localWorkspace
    case promptSummary, promptExplain, promptAnalyze
    case mockReply, mockNote
    case quickAsk, quickAskAskAnything, quickAskUseSelection, quickAskUseClipboard, copy
    case quickAskShortcut, quickAskShortcutHint, quickAskRecording, quickAskReset, quitHolan
    case greeting, aiChat, newChat2, examplesCard, capabilitiesCard, limitationsCard
    case dashTipsTitle, dashTipsBody
    case capabilitiesBody, limitationsBody
    case example1, example2, example3, example4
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
        .settings: "Settings", .back: "Back", .newChat: "New conversation", .history: "History",
        .welcomeTitle: "Hi, I'm Holan",
        .welcomeSub: "Tag conversations to organize · Attach files for context",
        .onboardingTitle: "Welcome to Holan",
        .onboardingSub: "Pick your language and model to get started.",
        .getStarted: "Get started",
        .needOnDevice: "Holan needs Apple Intelligence to reply.",
        .summary: "Summarize", .explain: "Explain", .analyze: "Analyze",
        .browseSkills: "Browse Skills",
        .browseSkillsHint: "Make complex tasks simple and repeatable.",
        .noConversations: "No conversations yet.",
        .askPlaceholder: "Ask another question…",
        .language: "Language", .languageHint: "Used for both the interface and assistant replies.",
        .theme: "Theme", .themeHint: "Follow your device theme or choose one manually.",
        .themeSystem: "System", .themeDark: "Dark", .themeLight: "Light",
        .model: "Model", .modelHint: "Responses run on-device with Apple Intelligence — no API key, nothing leaves your Mac.",
        .providerOnDevice: "On-device · Apple Intelligence",
        .show: "Show", .hide: "Hide",
        .notConnected: "Apple Intelligence unavailable — replies are simulated.",
        .connected: "Connected", .errorPrefix: "Error",
        .attachFile: "Attach file", .addTag: "Add tag", .sendMessage: "Send",
        .workspace: "Workspace", .recentNotes: "Recent notes", .archived: "Archived",
        .search: "Search",
        .localWorkspace: "Local workspace",
        .promptSummary: "Please summarize this conversation for me.",
        .promptExplain: "Explain this in plain language.",
        .promptAnalyze: "Analyze the key points, structure, arguments, and insights.",
        .mockReply: "Got it — I've read your message.",
        .mockNote: "\n\n(Simulated — Apple Intelligence isn't available on this Mac.)",
        .quickAsk: "Quick Ask", .quickAskAskAnything: "Ask anything…",
        .quickAskUseSelection: "Use selection", .quickAskUseClipboard: "Use clipboard", .copy: "Copy",
        .quickAskShortcut: "Global shortcut",
        .quickAskShortcutHint: "Summon Quick Ask from any app with this shortcut.",
        .quickAskRecording: "Press shortcut…", .quickAskReset: "Reset to default", .quitHolan: "Quit Holan",
        .greeting: "Hello", .aiChat: "AI Chat", .newChat2: "New chat",
        .examplesCard: "Examples", .capabilitiesCard: "Capabilities", .limitationsCard: "Limitations",
        .dashTipsTitle: "Want to get the most out of your assistant?",
        .dashTipsBody: "Start with a clear, specific prompt. Describe your desired outcome in detail and use keywords to guide the assistant.",
        .capabilitiesBody: "Remembers what you said earlier · Answers on-device · Lets you follow up to refine replies.",
        .limitationsBody: "May occasionally be inaccurate · Limited knowledge of recent events · Keep prompts focused.",
        .example1: "What would happen if all the world's clocks suddenly stopped?",
        .example2: "Create a plot twist for a classic fairy tale that will surprise readers.",
        .example3: "Explain how async/await works in Swift with a simple example.",
        .example4: "Draft a friendly follow-up email after a job interview.",
    ]

    private static let fr: [L10nKey: String] = [
        .settings: "Paramètres", .back: "Retour", .newChat: "Nouvelle conversation", .history: "Historique",
        .welcomeTitle: "Bonjour, je suis Holan",
        .welcomeSub: "Étiquetez vos conversations · Joignez des fichiers pour ajouter du contexte",
        .onboardingTitle: "Bienvenue dans Holan",
        .onboardingSub: "Choisissez votre langue et votre modèle pour commencer.",
        .getStarted: "Commencer",
        .needOnDevice: "Holan a besoin d'Apple Intelligence pour répondre.",
        .summary: "Résumer", .explain: "Expliquer", .analyze: "Analyser",
        .browseSkills: "Parcourir les compétences",
        .browseSkillsHint: "Rendez les tâches complexes simples et répétables.",
        .noConversations: "Aucune conversation pour le moment.",
        .askPlaceholder: "Posez une autre question…",
        .language: "Langue", .languageHint: "Utilisée pour l'interface et les réponses de l'assistant.",
        .theme: "Thème", .themeHint: "Suit le thème de l'appareil ou utilise votre choix.",
        .themeSystem: "Système", .themeDark: "Sombre", .themeLight: "Clair",
        .model: "Modèle", .modelHint: "Les réponses sont générées sur l'appareil avec Apple Intelligence — aucune clé API, rien ne quitte votre Mac.",
        .providerOnDevice: "Sur l'appareil · Apple Intelligence",
        .show: "Afficher", .hide: "Masquer",
        .notConnected: "Apple Intelligence indisponible — les réponses sont simulées.",
        .connected: "Connecté", .errorPrefix: "Erreur",
        .attachFile: "Joindre un fichier", .addTag: "Ajouter une étiquette", .sendMessage: "Envoyer",
        .workspace: "Espace de travail", .recentNotes: "Notes récentes", .archived: "Archivées",
        .search: "Rechercher",
        .localWorkspace: "Espace local",
        .promptSummary: "Peux-tu résumer cette conversation pour moi ?",
        .promptExplain: "Explique cela en termes simples.",
        .promptAnalyze: "Analyse les points clés, la structure, les arguments et les enseignements.",
        .mockReply: "C'est noté — j'ai lu ton message.",
        .mockNote: "\n\n(Simulé — Apple Intelligence n'est pas disponible sur ce Mac.)",
        .quickAsk: "Question rapide", .quickAskAskAnything: "Posez n'importe quelle question…",
        .quickAskUseSelection: "Utiliser la sélection", .quickAskUseClipboard: "Utiliser le presse-papiers", .copy: "Copier",
        .quickAskShortcut: "Raccourci global",
        .quickAskShortcutHint: "Ouvrez Question rapide depuis n'importe quelle app avec ce raccourci.",
        .quickAskRecording: "Appuyez sur le raccourci…", .quickAskReset: "Réinitialiser par défaut", .quitHolan: "Quitter Holan",
        .greeting: "Bonjour", .aiChat: "Discussion IA", .newChat2: "Nouveau chat",
        .examplesCard: "Exemples", .capabilitiesCard: "Capacités", .limitationsCard: "Limites",
        .dashTipsTitle: "Envie de tirer le meilleur de votre assistant ?",
        .dashTipsBody: "Commencez par une demande claire et précise. Décrivez le résultat souhaité en détail et utilisez des mots-clés pour guider l'assistant.",
        .capabilitiesBody: "Se souvient de vos échanges · Répond sur l'appareil · Permet d'affiner les réponses par questions de suivi.",
        .limitationsBody: "Peut parfois se tromper · Connaissance limitée des événements récents · Gardez des demandes ciblées.",
        .example1: "Que se passerait-il si toutes les horloges du monde s'arrêtaient soudain ?",
        .example2: "Invente un rebondissement surprenant pour un conte de fées classique.",
        .example3: "Explique le fonctionnement d'async/await en Swift avec un exemple simple.",
        .example4: "Rédige un e-mail de relance amical après un entretien d'embauche.",
    ]

    private static let es: [L10nKey: String] = [
        .settings: "Ajustes", .back: "Atrás", .newChat: "Nueva conversación", .history: "Historial",
        .welcomeTitle: "Hola, soy Holan",
        .welcomeSub: "Etiqueta tus conversaciones · Adjunta archivos para añadir contexto",
        .summary: "Resumir", .explain: "Explicar", .analyze: "Analizar",
        .browseSkills: "Explorar habilidades",
        .browseSkillsHint: "Haz que las tareas complejas sean simples y repetibles.",
        .noConversations: "Sin conversaciones todavía.",
        .askPlaceholder: "Haz otra pregunta…",
        .language: "Idioma", .languageHint: "Usado para la interfaz y las respuestas del asistente.",
        .theme: "Tema", .themeHint: "Sigue el tema del dispositivo o elige uno manualmente.",
        .themeSystem: "Sistema", .themeDark: "Oscuro", .themeLight: "Claro",
        .model: "Modelo", .modelHint: "Las respuestas se generan en el dispositivo con Apple Intelligence — sin clave API, nada sale de tu Mac.",
        .notConnected: "Apple Intelligence no disponible — las respuestas son simuladas.",
        .connected: "Conectado", .errorPrefix: "Error",
        .attachFile: "Adjuntar archivo", .addTag: "Añadir etiqueta", .sendMessage: "Enviar",
        .workspace: "Espacio de trabajo", .recentNotes: "Notas recientes", .archived: "Archivadas",
        .search: "Buscar",
        .localWorkspace: "Espacio local",
        .promptSummary: "Resume esta conversación, por favor.",
        .promptExplain: "Explica esto en términos sencillos.",
        .promptAnalyze: "Analiza los puntos clave, la estructura, los argumentos y las ideas.",
        .mockReply: "Entendido — he leído tu mensaje.",
        .mockNote: "\n\n(Simulado — Apple Intelligence no está disponible en este Mac.)",
        .quickAsk: "Pregunta rápida", .quickAskAskAnything: "Pregunta lo que sea…",
        .quickAskUseSelection: "Usar selección", .quickAskUseClipboard: "Usar portapapeles", .copy: "Copiar",
        .quickAskShortcut: "Atajo global",
        .quickAskShortcutHint: "Abre Pregunta rápida desde cualquier app con este atajo.",
        .quickAskRecording: "Pulsa el atajo…", .quickAskReset: "Restablecer", .quitHolan: "Salir de Holan",
    ]

    private static let de: [L10nKey: String] = [
        .settings: "Einstellungen", .back: "Zurück", .newChat: "Neues Gespräch", .history: "Verlauf",
        .welcomeTitle: "Hallo, ich bin Holan",
        .welcomeSub: "Markiere Gespräche zum Organisieren · Hänge Dateien für Kontext an",
        .summary: "Zusammenfassen", .explain: "Erklären", .analyze: "Analysieren",
        .browseSkills: "Fähigkeiten durchsuchen",
        .browseSkillsHint: "Komplexe Aufgaben einfach und wiederholbar machen.",
        .noConversations: "Noch keine Gespräche.",
        .askPlaceholder: "Stell eine weitere Frage…",
        .language: "Sprache", .languageHint: "Wird für Oberfläche und Antworten verwendet.",
        .theme: "Erscheinungsbild", .themeHint: "Folgt dem Gerätethema oder wähle manuell.",
        .themeSystem: "System", .themeDark: "Dunkel", .themeLight: "Hell",
        .model: "Modell", .modelHint: "Antworten werden auf dem Gerät mit Apple Intelligence erzeugt — kein API-Schlüssel, nichts verlässt deinen Mac.",
        .notConnected: "Apple Intelligence nicht verfügbar — Antworten werden simuliert.",
        .connected: "Verbunden", .errorPrefix: "Fehler",
        .attachFile: "Datei anhängen", .addTag: "Tag hinzufügen", .sendMessage: "Senden",
        .workspace: "Arbeitsbereich", .recentNotes: "Aktuelle Notizen", .archived: "Archiviert",
        .search: "Suchen",
        .localWorkspace: "Lokaler Arbeitsbereich",
        .promptSummary: "Bitte fasse dieses Gespräch zusammen.",
        .promptExplain: "Erkläre das in einfacher Sprache.",
        .promptAnalyze: "Analysiere die Hauptpunkte, Struktur, Argumente und Erkenntnisse.",
        .mockReply: "Verstanden — ich habe deine Nachricht gelesen.",
        .mockNote: "\n\n(Simuliert — Apple Intelligence ist auf diesem Mac nicht verfügbar.)",
        .quickAsk: "Schnellfrage", .quickAskAskAnything: "Frag irgendetwas…",
        .quickAskUseSelection: "Auswahl verwenden", .quickAskUseClipboard: "Zwischenablage verwenden", .copy: "Kopieren",
        .quickAskShortcut: "Globaler Kurzbefehl",
        .quickAskShortcutHint: "Rufe Schnellfrage aus jeder App mit diesem Kurzbefehl auf.",
        .quickAskRecording: "Kurzbefehl drücken…", .quickAskReset: "Zurücksetzen", .quitHolan: "Holan beenden",
    ]

    private static let it: [L10nKey: String] = [
        .settings: "Impostazioni", .back: "Indietro", .newChat: "Nuova conversazione", .history: "Cronologia",
        .welcomeTitle: "Ciao, sono Holan",
        .welcomeSub: "Etichetta le conversazioni · Allega file per aggiungere contesto",
        .summary: "Riassumere", .explain: "Spiegare", .analyze: "Analizzare",
        .browseSkills: "Sfoglia competenze",
        .browseSkillsHint: "Rendi semplici e ripetibili compiti complessi.",
        .noConversations: "Nessuna conversazione.",
        .askPlaceholder: "Fai un'altra domanda…",
        .language: "Lingua", .languageHint: "Usata per l'interfaccia e le risposte dell'assistente.",
        .theme: "Tema", .themeHint: "Segue il tema del dispositivo o scegli manualmente.",
        .themeSystem: "Sistema", .themeDark: "Scuro", .themeLight: "Chiaro",
        .model: "Modello", .modelHint: "Le risposte vengono generate sul dispositivo con Apple Intelligence — nessuna chiave API, nulla lascia il tuo Mac.",
        .notConnected: "Apple Intelligence non disponibile — le risposte sono simulate.",
        .connected: "Connesso", .errorPrefix: "Errore",
        .attachFile: "Allega file", .addTag: "Aggiungi tag", .sendMessage: "Invia",
        .workspace: "Area di lavoro", .recentNotes: "Note recenti", .archived: "Archiviate",
        .search: "Cerca",
        .localWorkspace: "Area locale",
        .promptSummary: "Per favore, riassumi questa conversazione.",
        .promptExplain: "Spiega in termini semplici.",
        .promptAnalyze: "Analizza i punti chiave, la struttura, gli argomenti e le intuizioni.",
        .mockReply: "Capito — ho letto il tuo messaggio.",
        .mockNote: "\n\n(Simulato — Apple Intelligence non è disponibile su questo Mac.)",
        .quickAsk: "Domanda rapida", .quickAskAskAnything: "Chiedi qualsiasi cosa…",
        .quickAskUseSelection: "Usa selezione", .quickAskUseClipboard: "Usa appunti", .copy: "Copia",
        .quickAskShortcut: "Scorciatoia globale",
        .quickAskShortcutHint: "Apri Domanda rapida da qualsiasi app con questa scorciatoia.",
        .quickAskRecording: "Premi la scorciatoia…", .quickAskReset: "Ripristina predefinito", .quitHolan: "Esci da Holan",
    ]

    private static let pt: [L10nKey: String] = [
        .settings: "Configurações", .back: "Voltar", .newChat: "Nova conversa", .history: "Histórico",
        .welcomeTitle: "Olá, sou Holan",
        .welcomeSub: "Marque conversas para organizar · Anexe arquivos para contexto",
        .summary: "Resumir", .explain: "Explicar", .analyze: "Analisar",
        .browseSkills: "Explorar habilidades",
        .browseSkillsHint: "Torne tarefas complexas simples e repetíveis.",
        .noConversations: "Nenhuma conversa ainda.",
        .askPlaceholder: "Faça outra pergunta…",
        .language: "Idioma", .languageHint: "Usado para a interface e respostas do assistente.",
        .theme: "Tema", .themeHint: "Segue o tema do dispositivo ou escolha manualmente.",
        .themeSystem: "Sistema", .themeDark: "Escuro", .themeLight: "Claro",
        .model: "Modelo", .modelHint: "As respostas são geradas no dispositivo com Apple Intelligence — sem chave API, nada sai do seu Mac.",
        .notConnected: "Apple Intelligence indisponível — as respostas são simuladas.",
        .connected: "Conectado", .errorPrefix: "Erro",
        .attachFile: "Anexar arquivo", .addTag: "Adicionar tag", .sendMessage: "Enviar",
        .workspace: "Espaço de trabalho", .recentNotes: "Notas recentes", .archived: "Arquivadas",
        .search: "Pesquisar",
        .localWorkspace: "Espaço local",
        .promptSummary: "Por favor, resuma esta conversa.",
        .promptExplain: "Explique em termos simples.",
        .promptAnalyze: "Analise os pontos principais, estrutura, argumentos e insights.",
        .mockReply: "Entendi — li sua mensagem.",
        .mockNote: "\n\n(Simulado — Apple Intelligence não está disponível neste Mac.)",
        .quickAsk: "Pergunta rápida", .quickAskAskAnything: "Pergunte qualquer coisa…",
        .quickAskUseSelection: "Usar seleção", .quickAskUseClipboard: "Usar área de transferência", .copy: "Copiar",
        .quickAskShortcut: "Atalho global",
        .quickAskShortcutHint: "Abra Pergunta rápida de qualquer app com este atalho.",
        .quickAskRecording: "Pressione o atalho…", .quickAskReset: "Restaurar padrão", .quitHolan: "Sair do Holan",
    ]

    private static let nl: [L10nKey: String] = [
        .settings: "Instellingen", .back: "Terug", .newChat: "Nieuw gesprek", .history: "Geschiedenis",
        .welcomeTitle: "Hallo, ik ben Holan",
        .welcomeSub: "Tag gesprekken om te organiseren · Voeg bestanden toe voor context",
        .summary: "Samenvatten", .explain: "Uitleggen", .analyze: "Analyseren",
        .browseSkills: "Vaardigheden verkennen",
        .browseSkillsHint: "Maak complexe taken eenvoudig en herhaalbaar.",
        .noConversations: "Nog geen gesprekken.",
        .askPlaceholder: "Stel een andere vraag…",
        .language: "Taal", .languageHint: "Gebruikt voor de interface en antwoorden.",
        .theme: "Thema", .themeHint: "Volgt apparaatthema of kies handmatig.",
        .themeSystem: "Systeem", .themeDark: "Donker", .themeLight: "Licht",
        .model: "Model", .modelHint: "Antwoorden worden op het apparaat gegenereerd met Apple Intelligence — geen API-sleutel, niets verlaat je Mac.",
        .notConnected: "Apple Intelligence niet beschikbaar — antwoorden worden gesimuleerd.",
        .connected: "Verbonden", .errorPrefix: "Fout",
        .attachFile: "Bestand bijvoegen", .addTag: "Tag toevoegen", .sendMessage: "Versturen",
        .workspace: "Werkruimte", .recentNotes: "Recente notities", .archived: "Gearchiveerd",
        .search: "Zoeken",
        .localWorkspace: "Lokale werkruimte",
        .promptSummary: "Vat dit gesprek alsjeblieft samen.",
        .promptExplain: "Leg dit uit in eenvoudige taal.",
        .promptAnalyze: "Analyseer de kernpunten, structuur, argumenten en inzichten.",
        .mockReply: "Begrepen — ik heb je bericht gelezen.",
        .mockNote: "\n\n(Gesimuleerd — Apple Intelligence is niet beschikbaar op deze Mac.)",
        .quickAsk: "Snelle vraag", .quickAskAskAnything: "Vraag wat je wilt…",
        .quickAskUseSelection: "Selectie gebruiken", .quickAskUseClipboard: "Klembord gebruiken", .copy: "Kopiëren",
        .quickAskShortcut: "Globale sneltoets",
        .quickAskShortcutHint: "Open Snelle vraag vanuit elke app met deze sneltoets.",
        .quickAskRecording: "Druk op de sneltoets…", .quickAskReset: "Standaard herstellen", .quitHolan: "Holan afsluiten",
    ]

    private static let ja: [L10nKey: String] = [
        .settings: "設定", .back: "戻る", .newChat: "新しい会話", .history: "履歴",
        .welcomeTitle: "こんにちは、Holanです",
        .welcomeSub: "会話にタグを付けて整理 · ファイルを添付してコンテキストを追加",
        .summary: "要約", .explain: "説明", .analyze: "分析",
        .browseSkills: "スキルを探す",
        .browseSkillsHint: "複雑なタスクをシンプルに繰り返せるように。",
        .noConversations: "会話はまだありません。",
        .askPlaceholder: "別の質問をしてください…",
        .language: "言語", .languageHint: "インターフェースとアシスタントの応答に使用。",
        .theme: "テーマ", .themeHint: "デバイスのテーマに従うか手動で選択。",
        .themeSystem: "システム", .themeDark: "ダーク", .themeLight: "ライト",
        .model: "モデル", .modelHint: "応答は Apple Intelligence でデバイス上で生成されます — APIキー不要、データは Mac から出ません。",
        .notConnected: "Apple Intelligence は利用できません — 応答は模擬です。",
        .connected: "接続済み", .errorPrefix: "エラー",
        .attachFile: "ファイル添付", .addTag: "タグ追加", .sendMessage: "送信",
        .workspace: "ワークスペース", .recentNotes: "最近のノート", .archived: "アーカイブ済み",
        .search: "検索",
        .localWorkspace: "ローカルワークスペース",
        .promptSummary: "この会話を要約してください。",
        .promptExplain: "わかりやすい言葉で説明してください。",
        .promptAnalyze: "重要なポイント、構造、論点、洞察を分析してください。",
        .mockReply: "承知しました — メッセージを読みました。",
        .mockNote: "\n\n（模擬 — この Mac では Apple Intelligence を利用できません。）",
        .quickAsk: "クイック質問", .quickAskAskAnything: "何でも質問してください…",
        .quickAskUseSelection: "選択範囲を使用", .quickAskUseClipboard: "クリップボードを使用", .copy: "コピー",
        .quickAskShortcut: "グローバルショートカット",
        .quickAskShortcutHint: "このショートカットでどのアプリからでもクイック質問を呼び出せます。",
        .quickAskRecording: "ショートカットを押してください…", .quickAskReset: "デフォルトに戻す", .quitHolan: "Holan を終了",
    ]

    private static let zh: [L10nKey: String] = [
        .settings: "设置", .back: "返回", .newChat: "新对话", .history: "历史",
        .welcomeTitle: "你好，我是 Holan",
        .welcomeSub: "为对话添加标签整理 · 附加文件以提供上下文",
        .summary: "摘要", .explain: "解释", .analyze: "分析",
        .browseSkills: "浏览技能",
        .browseSkillsHint: "让复杂任务变得简单可重复。",
        .noConversations: "暂无对话。",
        .askPlaceholder: "再问一个问题…",
        .language: "语言", .languageHint: "用于界面和助手的回复。",
        .theme: "主题", .themeHint: "跟随设备主题或手动选择。",
        .themeSystem: "系统", .themeDark: "深色", .themeLight: "浅色",
        .model: "模型", .modelHint: "回复由 Apple Intelligence 在设备上生成 — 无需 API 密钥，数据不会离开你的 Mac。",
        .notConnected: "Apple Intelligence 不可用 — 回复为模拟。",
        .connected: "已连接", .errorPrefix: "错误",
        .attachFile: "附加文件", .addTag: "添加标签", .sendMessage: "发送",
        .workspace: "工作区", .recentNotes: "最近笔记", .archived: "已归档",
        .search: "搜索",
        .localWorkspace: "本地工作区",
        .promptSummary: "请总结这段对话。",
        .promptExplain: "用简单的话解释一下。",
        .promptAnalyze: "分析关键要点、结构、论点和见解。",
        .mockReply: "明白了 — 我已阅读你的消息。",
        .mockNote: "\n\n（模拟 — 此 Mac 不支持 Apple Intelligence。）",
        .quickAsk: "快速提问", .quickAskAskAnything: "随便问点什么…",
        .quickAskUseSelection: "使用所选内容", .quickAskUseClipboard: "使用剪贴板", .copy: "复制",
        .quickAskShortcut: "全局快捷键",
        .quickAskShortcutHint: "使用此快捷键可在任何应用中唤出快速提问。",
        .quickAskRecording: "请按快捷键…", .quickAskReset: "恢复默认", .quitHolan: "退出 Holan",
    ]

    private static let ko: [L10nKey: String] = [
        .settings: "설정", .back: "뒤로", .newChat: "새 대화", .history: "기록",
        .welcomeTitle: "안녕하세요, Holan입니다",
        .welcomeSub: "대화에 태그를 달아 정리 · 파일을 첨부해 컨텍스트 추가",
        .summary: "요약", .explain: "설명", .analyze: "분석",
        .browseSkills: "스킬 탐색",
        .browseSkillsHint: "복잡한 작업을 간단하고 반복 가능하게.",
        .noConversations: "아직 대화가 없습니다.",
        .askPlaceholder: "다른 질문을 해보세요…",
        .language: "언어", .languageHint: "인터페이스와 어시스턴트 응답에 사용.",
        .theme: "테마", .themeHint: "기기 테마를 따르거나 수동 선택.",
        .themeSystem: "시스템", .themeDark: "다크", .themeLight: "라이트",
        .model: "모델", .modelHint: "응답은 Apple Intelligence로 기기에서 생성됩니다 — API 키 불필요, 데이터가 Mac을 벗어나지 않습니다.",
        .notConnected: "Apple Intelligence를 사용할 수 없음 — 응답은 시뮬레이션됩니다.",
        .connected: "연결됨", .errorPrefix: "오류",
        .attachFile: "파일 첨부", .addTag: "태그 추가", .sendMessage: "보내기",
        .workspace: "워크스페이스", .recentNotes: "최근 노트", .archived: "보관됨",
        .search: "검색",
        .localWorkspace: "로컬 워크스페이스",
        .promptSummary: "이 대화를 요약해 주세요.",
        .promptExplain: "쉬운 말로 설명해 주세요.",
        .promptAnalyze: "핵심 요점, 구조, 논거, 통찰을 분석해 주세요.",
        .mockReply: "알겠습니다 — 메시지를 읽었습니다.",
        .mockNote: "\n\n(시뮬레이션 — 이 Mac에서 Apple Intelligence를 사용할 수 없습니다.)",
        .quickAsk: "빠른 질문", .quickAskAskAnything: "무엇이든 물어보세요…",
        .quickAskUseSelection: "선택 항목 사용", .quickAskUseClipboard: "클립보드 사용", .copy: "복사",
        .quickAskShortcut: "전역 단축키",
        .quickAskShortcutHint: "이 단축키로 어떤 앱에서든 빠른 질문을 불러옵니다.",
        .quickAskRecording: "단축키를 누르세요…", .quickAskReset: "기본값으로 재설정", .quitHolan: "Holan 종료",
    ]

    private static let ar: [L10nKey: String] = [
        .settings: "الإعدادات", .back: "رجوع", .newChat: "محادثة جديدة", .history: "السجل",
        .welcomeTitle: "مرحبا، أنا Holan",
        .welcomeSub: "أضف وسوما لتنظيم المحادثات · أرفق ملفات لإضافة السياق",
        .summary: "تلخيص", .explain: "شرح", .analyze: "تحليل",
        .browseSkills: "تصفح المهارات",
        .browseSkillsHint: "اجعل المهام المعقدة بسيطة وقابلة للتكرار.",
        .noConversations: "لا توجد محادثات بعد.",
        .askPlaceholder: "اسأل سؤالا آخر…",
        .language: "اللغة", .languageHint: "تستخدم للواجهة وردود المساعد.",
        .theme: "السمة", .themeHint: "اتبع سمة الجهاز أو اختر يدويا.",
        .themeSystem: "النظام", .themeDark: "داكن", .themeLight: "فاتح",
        .model: "النموذج", .modelHint: "تُولَّد الردود على الجهاز باستخدام Apple Intelligence — بدون مفتاح API، ولا شيء يغادر جهاز Mac.",
        .notConnected: "Apple Intelligence غير متاح — الردود محاكاة.",
        .connected: "متصل", .errorPrefix: "خطأ",
        .attachFile: "إرفاق ملف", .addTag: "إضافة وسم", .sendMessage: "إرسال",
        .workspace: "مساحة العمل", .recentNotes: "ملاحظات حديثة", .archived: "مؤرشف",
        .search: "بحث",
        .localWorkspace: "مساحة محلية",
        .promptSummary: "من فضلك لخص هذه المحادثة.",
        .promptExplain: "اشرح ذلك بكلمات بسيطة.",
        .promptAnalyze: "حلل النقاط الرئيسية والهيكل والحجج والرؤى.",
        .mockReply: "حسنا — قرأت رسالتك.",
        .mockNote: "\n\n(محاكاة — Apple Intelligence غير متاح على هذا الـ Mac.)",
        .quickAsk: "سؤال سريع", .quickAskAskAnything: "اسأل أي شيء…",
        .quickAskUseSelection: "استخدام التحديد", .quickAskUseClipboard: "استخدام الحافظة", .copy: "نسخ",
        .quickAskShortcut: "اختصار عام",
        .quickAskShortcutHint: "استدعِ سؤالا سريعا من أي تطبيق بهذا الاختصار.",
        .quickAskRecording: "اضغط على الاختصار…", .quickAskReset: "إعادة التعيين الافتراضي", .quitHolan: "إنهاء Holan",
    ]

    private static let ru: [L10nKey: String] = [
        .settings: "Настройки", .back: "Назад", .newChat: "Новый разговор", .history: "История",
        .welcomeTitle: "Привет, я Holan",
        .welcomeSub: "Помечайте разговоры тегами · Прикрепляйте файлы для контекста",
        .summary: "Сводка", .explain: "Объяснить", .analyze: "Анализ",
        .browseSkills: "Просмотр навыков",
        .browseSkillsHint: "Сделайте сложные задачи простыми и повторяемыми.",
        .noConversations: "Пока нет разговоров.",
        .askPlaceholder: "Задайте ещё вопрос…",
        .language: "Язык", .languageHint: "Используется для интерфейса и ответов ассистента.",
        .theme: "Тема", .themeHint: "Следовать теме устройства или выбрать вручную.",
        .themeSystem: "Система", .themeDark: "Тёмная", .themeLight: "Светлая",
        .model: "Модель", .modelHint: "Ответы генерируются на устройстве с помощью Apple Intelligence — без API-ключа, ничего не покидает ваш Mac.",
        .notConnected: "Apple Intelligence недоступен — ответы симулируются.",
        .connected: "Подключено", .errorPrefix: "Ошибка",
        .attachFile: "Прикрепить файл", .addTag: "Добавить тег", .sendMessage: "Отправить",
        .workspace: "Рабочая область", .recentNotes: "Недавние заметки", .archived: "Архив",
        .search: "Поиск",
        .localWorkspace: "Локальная область",
        .promptSummary: "Пожалуйста, кратко изложи этот разговор.",
        .promptExplain: "Объясни это простыми словами.",
        .promptAnalyze: "Проанализируй ключевые моменты, структуру, аргументы и выводы.",
        .mockReply: "Понял — я прочитал твоё сообщение.",
        .mockNote: "\n\n(Симуляция — Apple Intelligence недоступен на этом Mac.)",
        .quickAsk: "Быстрый вопрос", .quickAskAskAnything: "Спросите что угодно…",
        .quickAskUseSelection: "Использовать выделение", .quickAskUseClipboard: "Использовать буфер обмена", .copy: "Копировать",
        .quickAskShortcut: "Глобальное сочетание",
        .quickAskShortcutHint: "Вызывайте Быстрый вопрос из любого приложения этим сочетанием.",
        .quickAskRecording: "Нажмите сочетание…", .quickAskReset: "Сбросить по умолчанию", .quitHolan: "Выйти из Holan",
    ]
}
