//
//  OnDeviceEngine.swift
//  macOS (Native Host)
//
//  Apple Foundation Models wrapper for the stdio host. Mirrors
//  `macOS (App)/FoundationModelService.swift`, but works on plain JSON
//  dictionaries instead of the app's model types so this target stays
//  standalone — it links no app sources.
//
//  Unlike the Safari handler, this host can stream: Chrome and Firefox keep
//  the process alive across a `runtime.connectNative` port, so partial
//  snapshots can be pushed to the panel as the model produces them.
//

import Foundation
import FoundationModels

enum OnDeviceEngine {

    // MARK: - Availability

    static var isAvailable: Bool {
        if #available(macOS 26.0, *) {
            if case .available = SystemLanguageModel.default.availability { return true }
        }
        return false
    }

    /// A human-readable reason the model can't be used, or `nil` when it's available.
    static func unavailableReason() -> String? {
        if #available(macOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available:
                return nil
            case .unavailable(.deviceNotEligible):
                return "This Mac doesn't support Apple Intelligence."
            case .unavailable(.appleIntelligenceNotEnabled):
                return "Turn on Apple Intelligence in System Settings (Apple Intelligence & Siri) to use Holan."
            case .unavailable(.modelNotReady):
                return "The on-device model is still downloading or preparing. Try again in a few minutes."
            case .unavailable:
                return "The on-device model is currently unavailable."
            }
        }
        return "Holan needs macOS 26 or later for on-device responses."
    }

    // MARK: - Generation

    /// Runs one generation. When `onChunk` is supplied the reply is streamed and
    /// the closure receives the *accumulated* text each time it grows; the final
    /// text is returned either way.
    @available(macOS 26.0, *)
    static func generate(
        system: String?,
        language: String?,
        prompt: String,
        history: [[String: Any]],
        maxTokens: Int,
        onChunk: ((String) -> Void)?
    ) async throws -> String {
        guard SystemLanguageModel.default.isAvailable else {
            throw EngineError.unavailable(unavailableReason() ?? "The on-device model is currently unavailable.")
        }

        let instructions = system ?? defaultInstructions(language: language)
        let options = GenerationOptions(maximumResponseTokens: maxTokens)

        let text: String
        do {
            text = try await run(
                instructions: instructions, prompt: prompt,
                history: history.suffix(20), options: options, onChunk: onChunk
            )
        } catch LanguageModelSession.GenerationError.exceededContextWindowSize {
            // Conversation too long for the on-device window: retry once with
            // only the most recent turns instead of failing outright.
            text = try await run(
                instructions: instructions, prompt: prompt,
                history: history.suffix(6), options: options, onChunk: onChunk
            )
        }

        guard !text.isEmpty else { throw EngineError.empty }
        return text
    }

    @available(macOS 26.0, *)
    private static func run(
        instructions: String,
        prompt: String,
        history: ArraySlice<[String: Any]>,
        options: GenerationOptions,
        onChunk: ((String) -> Void)?
    ) async throws -> String {
        let session = LanguageModelSession(
            transcript: makeTranscript(instructions: instructions, history: history)
        )

        guard let onChunk else {
            return try await session.respond(to: prompt, options: options).content
        }

        var lastSnapshot = ""
        for try await snapshot in session.streamResponse(to: prompt, options: options) {
            lastSnapshot = snapshot.content
            onChunk(lastSnapshot)
        }
        return lastSnapshot
    }

    /// Builds a Transcript with the system instructions followed by the prior
    /// turns as real prompt/response entries, so the model keeps the thread of
    /// the conversation. Long turns are truncated to protect the small
    /// on-device context window.
    @available(macOS 26.0, *)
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

    // MARK: - Errors

    enum EngineError: LocalizedError {
        case unavailable(String)
        case empty

        var errorDescription: String? {
            switch self {
            case .unavailable(let reason): reason
            case .empty:                   "The model returned an empty response."
            }
        }
    }

    /// Maps the framework's generation errors to actionable, user-facing text.
    @available(macOS 26.0, *)
    static func friendlyMessage(for error: Error) -> String {
        if let engine = error as? EngineError { return engine.errorDescription ?? "Generation failed." }
        guard let error = error as? LanguageModelSession.GenerationError else {
            return error.localizedDescription
        }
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

    // MARK: - Prompt scaffolding

    private static func defaultInstructions(language: String?) -> String {
        let langName = displayName(for: language)
        return """
        You are Holan, a helpful AI assistant. Answer the user's request directly and concisely. \
        Do not introduce yourself, state your name, or mention who created or developed you unless \
        the user explicitly asks, and never begin a reply with phrases like "I am Holan" or "As an AI". \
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
