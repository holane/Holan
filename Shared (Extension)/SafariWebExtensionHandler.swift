//
//  SafariWebExtensionHandler.swift
//  Shared (Extension)
//
//  Bridges the Safari web extension popup with the host app's shared
//  preferences (App Group UserDefaults) and the shared conversation store
//  (JSON file in the App Group container).
//
//  Also runs on-device text generation via the Foundation Models framework
//  (Apple Intelligence), which is the only generation path Holane has.
//  Safari's native messaging is request/response, so generation returns the
//  full reply at once rather than streaming token-by-token.
//

import SafariServices
import FoundationModels
import UserNotifications
import os.log

// Mirror of the macOS app's PrefsKey + SharedPreferences. Kept in sync manually.
private enum PrefsKey {
    static let language = "holan.language"
    static let theme    = "holan.theme"
    static let floatingButtonEnabled = "holan.floatingButtonEnabled"
    static let floatingButtonPosition = "holan.floatingButtonPosition"
    static let floatingButtonSize = "holan.floatingButtonSize"
    static let hiddenFloatingButtonHosts = "holan.hiddenFloatingButtonHosts"
    static let deletedConversations = "holan.deletedConversations"
}

private enum SharedDefaults {
    static let appGroupID = "group.com.davidamz.Holan"
    static let store: UserDefaults = {
        UserDefaults(suiteName: appGroupID) ?? .standard
    }()
}

/// Per-record merge for the shared conversation store, mirroring the macOS app's
/// `ConversationStore.merge`. Conversations are raw JSON dictionaries here.
private enum ConvMerge {
    static let isoFractional: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    static let isoPlain: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    static func date(_ any: Any?) -> Date {
        if let s = any as? String {
            return isoFractional.date(from: s) ?? isoPlain.date(from: s) ?? .distantPast
        }
        if let n = any as? Double {
            return Date(timeIntervalSince1970: n > 1_000_000_000_000 ? n / 1000 : n)
        }
        return .distantPast
    }

    static func id(_ convo: [String: Any]) -> String? {
        (convo["id"] as? String)?.uppercased()
    }

    /// Union by id (newer `updatedAt` wins), then drop tombstoned conversations
    /// unless they were updated after deletion.
    static func merge(
        local: [[String: Any]],
        remote: [[String: Any]],
        tombstones: [String: Date]
    ) -> [[String: Any]] {
        var byID: [String: [String: Any]] = [:]
        for convo in remote + local {
            guard let cid = id(convo) else { continue }
            if let existing = byID[cid] {
                if date(convo["updatedAt"]) >= date(existing["updatedAt"]) { byID[cid] = convo }
            } else {
                byID[cid] = convo
            }
        }
        return byID.values.filter { convo in
            guard let cid = id(convo) else { return true }
            if let deletedAt = tombstones[cid] { return date(convo["updatedAt"]) > deletedAt }
            return true
        }
    }

    static func readTombstones() -> [String: Date] {
        let raw = SharedDefaults.store.dictionary(forKey: PrefsKey.deletedConversations) as? [String: String] ?? [:]
        return raw.compactMapValues { isoPlain.date(from: $0) ?? isoFractional.date(from: $0) }
    }

    static func mergeTombstones(_ incoming: [String: String]) {
        var raw = SharedDefaults.store.dictionary(forKey: PrefsKey.deletedConversations) as? [String: String] ?? [:]
        for (key, value) in incoming { raw[key.uppercased()] = value }
        SharedDefaults.store.set(raw, forKey: PrefsKey.deletedConversations)
    }
}

/// Shared on-disk files (App Group container) where the extension persists
/// conversations and page archives separately.
private enum SharedJSONStore {
    static func fileURL(named filename: String) -> URL? {
        let fm = FileManager.default
        guard let base = fm.containerURL(
            forSecurityApplicationGroupIdentifier: SharedDefaults.appGroupID
        ) else { return nil }
        let dir = base.appending(path: "Holan", directoryHint: .isDirectory)
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: filename, directoryHint: .notDirectory)
    }

    static func read(filename: String) -> Any {
        guard let url = fileURL(named: filename),
              FileManager.default.fileExists(atPath: url.path),
              let data = try? Data(contentsOf: url),
              let obj = try? JSONSerialization.jsonObject(with: data)
        else { return [Any]() }
        return obj
    }

    static func write(_ value: Any, filename: String) {
        guard let url = fileURL(named: filename),
              JSONSerialization.isValidJSONObject(value),
              let data = try? JSONSerialization.data(
                  withJSONObject: value, options: [.prettyPrinted, .sortedKeys]
              )
        else { return }
        try? data.write(to: url, options: .atomic)
    }
}

// MARK: - Replies that outlive the popup

/// Safari closes the popup as soon as the user clicks back into the page, and
/// its script dies with it. Generation keeps running here, so the handler saves
/// the reply into the shared store itself and posts a notification; the next
/// popup opens straight onto it (`unreadReply`).
private enum ReplyStore {
    static func save(conversationID: String, messageID: String, text: String) {
        let filename = "conversations.json"
        guard var conversations = SharedJSONStore.read(filename: filename) as? [[String: Any]],
              let ci = conversations.firstIndex(where: { ConvMerge.id($0) == conversationID.uppercased() }),
              var messages = conversations[ci]["messages"] as? [[String: Any]],
              let mi = messages.firstIndex(where: {
                  ($0["id"] as? String)?.uppercased() == messageID.uppercased()
              })
        else { return }

        messages[mi]["text"] = text
        messages[mi].removeValue(forKey: "pending")
        conversations[ci]["messages"] = messages
        conversations[ci]["unreadReply"] = true
        conversations[ci]["updatedAt"] = ConvMerge.isoFractional.string(from: Date())
        SharedJSONStore.write(conversations, filename: filename)
    }
}

private enum ReplyNotifier {
    /// Long enough for a popup that is still open to cancel it once it has the reply.
    static let delay: TimeInterval = 2

    static func identifier(for messageID: String) -> String { "holan-reply-\(messageID)" }

    /// Queued before the reply goes back to the popup, so a cancel can't race it.
    static func schedule(messageID: String, title: String, body: String) async {
        let center = UNUserNotificationCenter.current()
        if await center.notificationSettings().authorizationStatus == .notDetermined {
            _ = try? await center.requestAuthorization(options: [.alert, .sound])
        }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.threadIdentifier = "holan-replies"
        let request = UNNotificationRequest(
            identifier: identifier(for: messageID),
            content: content,
            trigger: UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
        )
        do {
            try await center.add(request)
        } catch {
            os_log(.default, "Holane native: notification not scheduled: %@", error.localizedDescription)
        }
    }

    static func cancel(messageID: String) {
        let id = identifier(for: messageID)
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [id])
        center.removeDeliveredNotifications(withIdentifiers: [id])
    }

    static func excerpt(_ text: String) -> String {
        let flat = text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        return flat.count > 180 ? String(flat.prefix(180)) + "…" : flat
    }
}

// MARK: - On-device generation

/// Whether the on-device system language model is ready to use right now.
private func isOnDeviceModelAvailable() -> Bool {
    if #available(macOS 26.0, iOS 26.0, *) {
        if case .available = SystemLanguageModel.default.availability { return true }
    }
    return false
}

/// A human-readable reason the on-device model can't be used, or `nil` when it's available.
private func onDeviceUnavailableReason() -> String? {
    if #available(macOS 26.0, iOS 26.0, *) {
        switch SystemLanguageModel.default.availability {
        case .available:
            return nil
        case .unavailable(.deviceNotEligible):
            return "This device doesn't support Apple Intelligence."
        case .unavailable(.appleIntelligenceNotEnabled):
            return "Turn on Apple Intelligence in System Settings (Apple Intelligence & Siri) to use Holane."
        case .unavailable(.modelNotReady):
            return "The on-device model is still downloading or preparing. Try again in a few minutes."
        case .unavailable:
            return "The on-device model is currently unavailable."
        }
    }
    return "This system needs macOS 26 or iOS 26 (with Apple Intelligence) for Holane."
}

/// A stable code for the model's state, read by the popup: `notReady` means
/// Apple Intelligence is on but the model is loading or downloading, so it
/// will come back by itself and the popup keeps checking.
private func onDeviceStateCode() -> String {
    if #available(macOS 26.0, iOS 26.0, *) {
        switch SystemLanguageModel.default.availability {
        case .available: return "available"
        case .unavailable(.deviceNotEligible): return "notEligible"
        case .unavailable(.appleIntelligenceNotEnabled): return "notEnabled"
        case .unavailable(.modelNotReady): return "notReady"
        case .unavailable: return "unavailable"
        }
    }
    return "unsupported"
}

@available(macOS 26.0, iOS 26.0, *)
private enum OnDeviceGenerator {
    /// Runs a single (non-streaming) generation and returns a JSON-friendly payload.
    static func run(
        system: String?,
        language: String?,
        prompt: String,
        history: [[String: Any]]
    ) async -> [String: Any] {
        let model = SystemLanguageModel.default
        // The system unloads the model when it's idle and reports it "not
        // ready" while loading it back: wait a moment rather than failing.
        guard await waitUntilAvailable(model) else {
            return ["ok": false, "error": "unavailable", "reason": reason(for: model.availability)]
        }

        let instructions = system ?? defaultInstructions(language: language)

        do {
            // Non-streaming respond is recommended for background generation
            // to avoid rate-limit errors, and native messaging is one-shot anyway.
            // Cap the response length so generation stays well within the time
            // Safari is willing to wait for a native-messaging reply.
            let options = GenerationOptions(maximumResponseTokens: 800)
            let text: String
            do {
                text = try await respondRecovering(
                    model: model, instructions: instructions, prompt: prompt,
                    history: history.suffix(20), options: options
                )
            } catch LanguageModelSession.GenerationError.exceededContextWindowSize {
                // Conversation too long for the on-device window: retry once
                // with only the most recent turns instead of failing outright.
                text = try await respondRecovering(
                    model: model, instructions: instructions, prompt: prompt,
                    history: history.suffix(6), options: options
                )
            }
            if text.isEmpty {
                return ["ok": false, "error": "empty"]
            }
            return ["ok": true, "text": text]
        } catch let error as LanguageModelSession.GenerationError {
            return ["ok": false, "error": "generation", "reason": friendlyMessage(for: error)]
        } catch {
            return ["ok": false, "error": error.localizedDescription]
        }
    }

    /// How long a generation waits for a model that is loading back in.
    private static let modelReadyTimeout: Duration = .seconds(8)

    /// True once the model is available. Waits out `modelNotReady` (and only
    /// that: a switched-off or unsupported Apple Intelligence won't change in
    /// a few seconds).
    private static func waitUntilAvailable(_ model: SystemLanguageModel) async -> Bool {
        let deadline = ContinuousClock.now + modelReadyTimeout
        while true {
            switch model.availability {
            case .available:
                return true
            case .unavailable(.modelNotReady) where ContinuousClock.now < deadline:
                try? await Task.sleep(for: .milliseconds(500))
            default:
                return false
            }
        }
    }

    /// `respondOnce`, retried once after a transient failure: the model's
    /// assets were unloaded mid-request, or the system rate-limited a
    /// background process. Other errors go straight to the caller.
    private static func respondRecovering(
        model: SystemLanguageModel,
        instructions: String,
        prompt: String,
        history: ArraySlice<[String: Any]>,
        options: GenerationOptions
    ) async throws -> String {
        do {
            return try await respondOnce(
                instructions: instructions, prompt: prompt, history: history, options: options
            )
        } catch let error as LanguageModelSession.GenerationError {
            switch error {
            case .assetsUnavailable, .rateLimited:
                os_log(.default, "Holane native: transient generation error, retrying: %@", String(describing: error))
                try? await Task.sleep(for: .seconds(1))
                guard await waitUntilAvailable(model) else { throw error }
                return try await respondOnce(
                    instructions: instructions, prompt: prompt, history: history, options: options
                )
            default:
                throw error
            }
        }
    }

    /// Runs one generation over a session seeded with the conversation as a
    /// Transcript, so the model natively tracks who said what across turns.
    private static func respondOnce(
        instructions: String,
        prompt: String,
        history: ArraySlice<[String: Any]>,
        options: GenerationOptions
    ) async throws -> String {
        let session = LanguageModelSession(
            transcript: makeTranscript(instructions: instructions, history: history)
        )
        return try await session.respond(to: prompt, options: options).content
    }

    /// Builds a Transcript with the system instructions followed by the prior
    /// turns as real prompt/response entries. Long turns are truncated to
    /// protect the small on-device context window.
    private static func makeTranscript(
        instructions: String,
        history: ArraySlice<[String: Any]>
    ) -> Transcript {
        var entries: [Transcript.Entry] = [
            .instructions(Transcript.Instructions(
                segments: [.text(Transcript.TextSegment(content: instructions))],
                toolDefinitions: []
            )),
        ]
        for item in history {
            guard let raw = item["text"] as? String, !raw.isEmpty else { continue }
            let text = String(raw.prefix(4000))
            let segments: [Transcript.Segment] = [.text(Transcript.TextSegment(content: text))]
            if item["role"] as? String == "assistant" {
                entries.append(.response(Transcript.Response(assetIDs: [], segments: segments)))
            } else {
                entries.append(.prompt(Transcript.Prompt(segments: segments)))
            }
        }
        return Transcript(entries: entries)
    }

    /// Maps the framework's generation errors to actionable, user-facing text.
    private static func friendlyMessage(for error: LanguageModelSession.GenerationError) -> String {
        switch error {
        case .exceededContextWindowSize:
            return "This conversation is too long for the on-device model. Start a new conversation and try again."
        case .guardrailViolation:
            return "This request was blocked by on-device safety guardrails."
        case .unsupportedLanguageOrLocale:
            return "The on-device model doesn't support this language yet."
        case .rateLimited:
            return "Too many requests in a row. Try again in a moment."
        case .refusal:
            return "The model declined to answer this request."
        case .assetsUnavailable:
            return "Apple Intelligence became unavailable. Check it's enabled in System Settings."
        default:
            return error.recoverySuggestion ?? error.localizedDescription
        }
    }

    private static func reason(for availability: SystemLanguageModel.Availability) -> String {
        guard case .unavailable(let r) = availability else {
            return "The on-device model is currently unavailable."
        }
        switch r {
        case .deviceNotEligible:
            return "This device doesn't support Apple Intelligence."
        case .appleIntelligenceNotEnabled:
            return "Turn on Apple Intelligence in System Settings to use Holane."
        case .modelNotReady:
            return "The on-device model is still preparing. Try again shortly."
        @unknown default:
            return "The on-device model is currently unavailable."
        }
    }

    private static func defaultInstructions(language: String?) -> String {
        let langName = displayName(for: language)
        return """
        You are Holane, a helpful AI assistant. Answer the user's request directly and concisely. \
        Do not introduce yourself, state your name, or mention who created or developed you unless \
        the user explicitly asks, and never begin a reply with phrases like "I am Holane" or "As an AI". \
        You MUST always respond in \(langName) regardless of the input language. \
        Use Markdown when helpful, but write in natural prose: never format your entire answer as \
        JSON or wrap it in a code block unless the user explicitly asks for that format. \
        If the provided page or document context lacks the information you \
        need, say briefly what is missing and ask for it once instead of repeating a disclaimer.
        """
    }

    private static func displayName(for code: String?) -> String {
        switch code {
        case "fr": return "Français"
        case "es": return "Español"
        case "de": return "Deutsch"
        case "it": return "Italiano"
        case "pt": return "Português"
        case "nl": return "Nederlands"
        case "ja": return "日本語"
        case "zh": return "中文"
        case "ko": return "한국어"
        case "ar": return "العربية"
        case "ru": return "Русский"
        default:   return "English"
        }
    }
}

class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {

    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let message = request?.userInfo?[SFExtensionMessageKey]

        os_log(.default, "Holane native: received %@", String(describing: message))

        // On-device generation is async, but we must finish it *before* returning
        // from beginRequest. If we return early and complete from a detached Task,
        // Safari suspends the extension process — freezing the Task — and the late
        // response never reaches the popup (it sees a rejected sendNativeMessage).
        // Block here so the reply is delivered through the same synchronous path
        // as every other message type.
        if let dict = message as? [String: Any], dict["type"] as? String == "generate" {
            let payload = Self.runBlocking {
                let result = await self.generate(dict)
                await self.keepReplyForLater(result, request: dict)
                return result
            }
            complete(context, with: payload)
            return
        }

        complete(context, with: handle(message: message))
    }

    /// Runs an async operation to completion on the current (background) thread,
    /// blocking until it finishes. Used to keep the extension process alive for
    /// the duration of on-device generation.
    private static func runBlocking(_ operation: @escaping () async -> [String: Any]) -> [String: Any] {
        let semaphore = DispatchSemaphore(value: 0)
        nonisolated(unsafe) var result: [String: Any] = ["ok": false, "error": "internal"]
        Task {
            result = await operation()
            semaphore.signal()
        }
        semaphore.wait()
        return result
    }

    private func complete(_ context: NSExtensionContext, with payload: [String: Any]) {
        let response = NSExtensionItem()
        response.userInfo = [ SFExtensionMessageKey: payload ]
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }

    // MARK: - Generation

    private func generate(_ dict: [String: Any]) async -> [String: Any] {
        let prompt = (dict["prompt"] as? String) ?? ""
        guard !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return ["ok": false, "error": "empty prompt"]
        }
        let system = dict["system"] as? String
        let language = dict["language"] as? String
        let history = (dict["history"] as? [[String: Any]]) ?? []

        if #available(macOS 26.0, iOS 26.0, *) {
            return await OnDeviceGenerator.run(
                system: system, language: language, prompt: prompt, history: history
            )
        } else {
            return [
                "ok": false,
                "error": "unavailable",
                "reason": "Holane needs macOS 26 or iOS 26 for on-device responses.",
            ]
        }
    }

    /// Saves the reply into its conversation and queues the "response ready"
    /// notification, for when the popup that asked has been closed meanwhile.
    /// A popup that is still open cancels the notification on receipt.
    private func keepReplyForLater(_ result: [String: Any], request dict: [String: Any]) async {
        guard let conversationID = dict["conversationId"] as? String,
              let messageID = dict["messageId"] as? String
        else { return } // one-shot generations (titles, rewrites) have no conversation

        let ok = result["ok"] as? Bool == true
        let text = ok
            ? ((result["text"] as? String) ?? "")
            : "Error: \((result["reason"] as? String) ?? (result["error"] as? String) ?? "Generation failed")"
        ReplyStore.save(conversationID: conversationID, messageID: messageID, text: text)

        let title = ok ? ((dict["notificationTitle"] as? String) ?? "Holane") : "Holane"
        await ReplyNotifier.schedule(messageID: messageID, title: title, body: ReplyNotifier.excerpt(text))
    }

    // MARK: - Routing

    private func handle(message: Any?) -> [String: Any] {
        guard let dict = message as? [String: Any],
              let type = dict["type"] as? String else {
            return ["ok": false, "error": "invalid message"]
        }

        switch type {
        case "getPrefs":
            return ["ok": true, "prefs": currentPrefs()]

        case "setPrefs":
            guard let prefs = dict["prefs"] as? [String: Any] else {
                return ["ok": false, "error": "missing prefs"]
            }
            writePrefs(prefs)
            return ["ok": true, "prefs": currentPrefs()]

        case "getConversations":
            return ["ok": true, "conversations": SharedJSONStore.read(filename: "conversations.json")]

        case "setConversations":
            if let conversations = dict["conversations"] {
                SharedJSONStore.write(conversations, filename: "conversations.json")
            }
            return ["ok": true]

        case "getArchives":
            return ["ok": true, "archives": SharedJSONStore.read(filename: "archives.json")]

        case "setArchives":
            if let archives = dict["archives"] {
                SharedJSONStore.write(archives, filename: "archives.json")
            }
            return ["ok": true]

        case "cancelReplyNotification":
            if let messageID = dict["messageId"] as? String {
                ReplyNotifier.cancel(messageID: messageID)
            }
            return ["ok": true]

        case "ping":
            return ["ok": true, "pong": true]

        default:
            return ["ok": false, "error": "unknown type \(type)"]
        }
    }

    // MARK: - Storage

    private func currentPrefs() -> [String: Any] {
        let s = SharedDefaults.store
        return [
            "language": s.string(forKey: PrefsKey.language) ?? "",
            "theme":    s.string(forKey: PrefsKey.theme)    ?? "",
            "floatingButtonEnabled": s.object(forKey: PrefsKey.floatingButtonEnabled) as? Bool ?? true,
            "floatingButtonPosition": s.string(forKey: PrefsKey.floatingButtonPosition) ?? "rightCenter",
            "floatingButtonSize": s.string(forKey: PrefsKey.floatingButtonSize) ?? "medium",
            "hiddenFloatingButtonHosts": s.stringArray(forKey: PrefsKey.hiddenFloatingButtonHosts) ?? [],
            "onDeviceAvailable": isOnDeviceModelAvailable(),
            "onDeviceReason": onDeviceUnavailableReason() ?? "",
            "onDeviceState": onDeviceStateCode(),
        ]
    }

    private func writePrefs(_ prefs: [String: Any]) {
        let s = SharedDefaults.store
        if let v = prefs["language"] as? String { s.set(v, forKey: PrefsKey.language) }
        if let v = prefs["theme"]    as? String { s.set(v, forKey: PrefsKey.theme) }
        if let v = prefs["floatingButtonEnabled"] as? Bool { s.set(v, forKey: PrefsKey.floatingButtonEnabled) }
        if let v = prefs["floatingButtonPosition"] as? String { s.set(v, forKey: PrefsKey.floatingButtonPosition) }
        if let v = prefs["floatingButtonSize"] as? String { s.set(v, forKey: PrefsKey.floatingButtonSize) }
        if let v = prefs["hiddenFloatingButtonHosts"] as? [String] { s.set(v, forKey: PrefsKey.hiddenFloatingButtonHosts) }
    }
}
