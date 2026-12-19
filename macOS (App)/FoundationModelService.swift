//
//  FoundationModelService.swift
//  macOS (App)
//
//  On-device LLM client backed by Apple's Foundation Models framework.
//  The only generation path in Holane: the system language model, macOS 26+.
//

import Foundation
import FoundationModels

enum FoundationModelError: LocalizedError {
    case unavailable(String)
    case empty

    var errorDescription: String? {
        switch self {
        case .unavailable(let reason): reason
        case .empty:                   "Empty response"
        }
    }
}

/// A single prior turn in a conversation, fed to the model as context.
struct ChatTurn {
    enum Role { case user, assistant }
    let role: Role
    let text: String
}

@available(macOS 26.0, *)
enum FoundationModelService {
    /// Whether the on-device system language model is ready to use right now.
    static var isAvailable: Bool {
        SystemLanguageModel.default.isAvailable
    }

    /// A human-readable reason the model can't be used, or `nil` when it's available.
    static func unavailableReason() -> String? {
        switch SystemLanguageModel.default.availability {
        case .available:
            return nil
        case .unavailable(.deviceNotEligible):
            return "This device doesn't support Apple Intelligence."
        case .unavailable(.appleIntelligenceNotEnabled):
            return "Turn on Apple Intelligence in System Settings to use Holane."
        case .unavailable(.modelNotReady):
            return "The on-device model is still downloading or preparing. Try again shortly."
        case .unavailable:
            return "The on-device model is currently unavailable."
        }
    }

    /// Streams chunks of the assistant's reply.
    /// Yields the *accumulated* text on each chunk so callers can replace the bubble's text.
    static func stream(
        language: AppLanguage,
        prompt: String,
        history: [ChatTurn]
    ) -> AsyncThrowingStream<String, Error> {
        AsyncThrowingStream { continuation in
            Task {
                do {
                    let model = SystemLanguageModel.default
                    guard model.isAvailable else {
                        throw FoundationModelError.unavailable(
                            unavailableReason() ?? "The on-device model is currently unavailable."
                        )
                    }

                    // Seed the session with the real conversation as a Transcript so
                    // the model natively tracks who said what across turns, instead
                    // of a flattened "User:/Assistant:" text blob it easily loses.
                    var lastSnapshot = ""
                    do {
                        lastSnapshot = try await streamOnce(
                            language: language, prompt: prompt,
                            history: history.suffix(20), continuation: continuation
                        )
                    } catch LanguageModelSession.GenerationError.exceededContextWindowSize {
                        // Conversation too long for the on-device window: retry once
                        // with only the most recent turns instead of failing outright.
                        lastSnapshot = try await streamOnce(
                            language: language, prompt: prompt,
                            history: history.suffix(6), continuation: continuation
                        )
                    }

                    if lastSnapshot.isEmpty {
                        continuation.finish(throwing: FoundationModelError.empty)
                    } else {
                        continuation.finish()
                    }
                } catch let error as LanguageModelSession.GenerationError {
                    continuation.finish(throwing: FoundationModelError.unavailable(friendlyMessage(for: error)))
                } catch {
                    continuation.finish(throwing: error)
                }
            }
        }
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

    private static func instructions(for language: AppLanguage) -> String {
        let langName = L10n.languageDisplayName(for: language)
        return """
        You are Holane, a helpful AI assistant for macOS. Answer the user's request directly and concisely. \
        Do not introduce yourself, state your name, or mention who created or developed you unless \
        the user explicitly asks, and never begin a reply with phrases like "I am Holane" or "As an AI". \
        You MUST always respond in \(langName) regardless of the input language. \
        Use Markdown when helpful, but write in natural prose: never format your entire answer as \
        JSON or wrap it in a code block unless the user explicitly asks for that format. \
        If the provided page or document context lacks the information you \
        need, say briefly what is missing and ask for it once instead of repeating a disclaimer.
        """
    }

    /// Runs one streamed generation over a session seeded with `history`,
    /// yielding accumulated text. Returns the final text (empty if none).
    private static func streamOnce(
        language: AppLanguage,
        prompt: String,
        history: ArraySlice<ChatTurn>,
        continuation: AsyncThrowingStream<String, Error>.Continuation
    ) async throws -> String {
        let session = LanguageModelSession(
            transcript: makeTranscript(language: language, history: history)
        )
        var lastSnapshot = ""
        for try await snapshot in session.streamResponse(to: prompt) {
            lastSnapshot = snapshot.content
            continuation.yield(lastSnapshot)
        }
        return lastSnapshot
    }

    /// Builds a Transcript with the system instructions followed by the prior
    /// turns as real prompt/response entries, so the model keeps the thread of
    /// the conversation. Long turns are truncated to protect the small
    /// on-device context window.
    private static func makeTranscript(
        language: AppLanguage,
        history: ArraySlice<ChatTurn>
    ) -> Transcript {
        var entries: [Transcript.Entry] = [
            .instructions(Transcript.Instructions(
                segments: [.text(Transcript.TextSegment(content: instructions(for: language)))],
                toolDefinitions: []
            )),
        ]
        for turn in history {
            let text = String(turn.text.prefix(4000))
            guard !text.isEmpty else { continue }
            let segments: [Transcript.Segment] = [.text(Transcript.TextSegment(content: text))]
            if turn.role == .assistant {
                entries.append(.response(Transcript.Response(assetIDs: [], segments: segments)))
            } else {
                entries.append(.prompt(Transcript.Prompt(segments: segments)))
            }
        }
        return Transcript(entries: entries)
    }
}
