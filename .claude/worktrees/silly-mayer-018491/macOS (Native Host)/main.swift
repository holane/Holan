//
//  main.swift
//  macOS (Native Host)
//
//  Holan's native-messaging host for Chrome and Firefox. Those browsers spawn
//  this executable as a child process and talk to it over stdio; it is the only
//  route by which a non-Safari browser can reach Apple's Foundation Models.
//
//  Nothing may ever be written to stdout except a framed protocol message — a
//  stray `print` corrupts the stream and the browser drops the connection. All
//  diagnostics go to stderr, which the browser captures in its own log.
//

import Foundation

// MARK: - Diagnostics

func log(_ message: String) {
    FileHandle.standardError.write(Data("[Holan host] \(message)\n".utf8))
}

// MARK: - In-flight generation tracking

/// `connectNative` keeps this process alive across many messages, so a long
/// generation must not block the reader — otherwise a cancel could never
/// arrive. Generations run as detached tasks tracked here by request id.
final class TaskRegistry: @unchecked Sendable {
    private var tasks: [String: Task<Void, Never>] = [:]
    private let lock = NSLock()

    func register(_ id: String, _ task: Task<Void, Never>) {
        lock.lock(); defer { lock.unlock() }
        tasks[id] = task
    }

    func finish(_ id: String) {
        lock.lock(); defer { lock.unlock() }
        tasks[id] = nil
    }

    func cancel(_ id: String) {
        lock.lock()
        let task = tasks.removeValue(forKey: id)
        lock.unlock()
        task?.cancel()
    }

    func cancelAll() {
        lock.lock()
        let all = tasks.values
        tasks.removeAll()
        lock.unlock()
        for task in all { task.cancel() }
    }
}

let registry = TaskRegistry()

// MARK: - Handlers

func availabilityPayload() -> [String: Any] {
    [
        "ok": true,
        "available": OnDeviceEngine.isAvailable,
        "reason": OnDeviceEngine.unavailableReason() ?? "",
    ]
}

func handleGenerate(_ message: [String: Any]) {
    let requestId = (message["requestId"] as? String) ?? UUID().uuidString
    let prompt = (message["prompt"] as? String) ?? ""

    guard !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
        NativeMessaging.write(["type": "error", "requestId": requestId, "error": "Empty prompt."])
        return
    }

    guard #available(macOS 26.0, *) else {
        NativeMessaging.write([
            "type": "error", "requestId": requestId,
            "error": OnDeviceEngine.unavailableReason() ?? "On-device model unavailable.",
        ])
        return
    }

    let system = message["system"] as? String
    let language = message["language"] as? String
    let history = (message["history"] as? [[String: Any]]) ?? []
    let stream = (message["stream"] as? Bool) ?? true
    let maxTokens = (message["maxTokens"] as? Int) ?? 1200

    let task = Task {
        // Streaming yields the accumulated text, matching what the panel's
        // existing chunk handler already expects from the old SSE path.
        let onChunk: ((String) -> Void)? = stream ? { accumulated in
            guard !Task.isCancelled else { return }
            NativeMessaging.write([
                "type": "chunk", "requestId": requestId, "accumulated": accumulated,
            ])
        } : nil

        do {
            let text = try await OnDeviceEngine.generate(
                system: system, language: language, prompt: prompt,
                history: history, maxTokens: maxTokens, onChunk: onChunk
            )
            if Task.isCancelled {
                registry.finish(requestId)
                return
            }
            NativeMessaging.write([
                "type": "done", "requestId": requestId, "ok": true, "text": text,
            ])
        } catch {
            if !Task.isCancelled {
                NativeMessaging.write([
                    "type": "error", "requestId": requestId, "ok": false,
                    "error": OnDeviceEngine.friendlyMessage(for: error),
                ])
            }
        }
        registry.finish(requestId)
    }

    registry.register(requestId, task)
}

func handle(_ message: [String: Any]) {
    switch message["type"] as? String {
    case "ping":
        var payload = availabilityPayload()
        payload["type"] = "pong"
        NativeMessaging.write(payload)

    case "availability":
        var payload = availabilityPayload()
        payload["type"] = "availability"
        NativeMessaging.write(payload)

    case "generate":
        handleGenerate(message)

    case "cancel":
        if let requestId = message["requestId"] as? String { registry.cancel(requestId) }

    case let other:
        NativeMessaging.write([
            "type": "error",
            "error": "unknown message type \(other ?? "nil")",
        ])
    }
}

// MARK: - Command line

// Browsers spawn this binary with a single argument (the manifest path), never
// with our own flags, so handling these up front cannot collide with them.
let arguments = Array(CommandLine.arguments.dropFirst())

if arguments.contains("--help") || arguments.contains("-h") {
    log("""
        usage: HolanNativeHost [--install [--path <binary>] | --uninstall] [--dry-run]

        With no arguments, speaks the WebExtension native-messaging protocol on
        stdio. This is how Chrome and Firefox invoke it.

          --install    write native-messaging manifests for every installed
                       Chrome- and Firefox-family browser found
          --uninstall  remove those manifests
          --path       install a manifest pointing at this path instead of the
                       running binary (use when copying the binary elsewhere)
          --dry-run    report what would be written or removed, and stop

        Manifests are written under $HOME, so exporting a throwaway HOME is
        enough to exercise this without touching real browser profiles.
        """)
    exit(0)
}

if arguments.contains("--install") || arguments.contains("--uninstall") {
    let install = arguments.contains("--install")
    var explicitPath: String?
    if let index = arguments.firstIndex(of: "--path"), index + 1 < arguments.count {
        explicitPath = URL(fileURLWithPath: arguments[index + 1]).standardizedFileURL.path
    }
    exit(Install.run(
        install: install, explicitPath: explicitPath,
        dryRun: arguments.contains("--dry-run")
    ))
}

// MARK: - Read loop

log("started (pid \(ProcessInfo.processInfo.processIdentifier))")

while let message = NativeMessaging.readMessage() {
    handle(message)
}

// EOF: the browser closed the pipe. Abandon anything still generating.
log("stdin closed, exiting")
registry.cancelAll()
exit(0)
