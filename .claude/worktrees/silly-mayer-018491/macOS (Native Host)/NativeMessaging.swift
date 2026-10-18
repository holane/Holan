//
//  NativeMessaging.swift
//  macOS (Native Host)
//
//  Framing for the WebExtension native-messaging protocol that Chrome and
//  Firefox speak over stdio: a 4-byte native-endian UInt32 length prefix
//  followed by that many bytes of UTF-8 JSON.
//
//  This is *not* the protocol Safari uses. Safari web extensions reach the
//  host app through `NSExtensionRequestHandling` / `SFExtensionMessageKey`
//  (see `Shared (Extension)/SafariWebExtensionHandler.swift`), which is a
//  request/response call inside the same app bundle. Chrome and Firefox
//  instead spawn this executable as a child process, which is the only way
//  a non-Safari browser can reach the Foundation Models framework.
//

import Foundation

enum NativeMessaging {
    /// Chrome caps a host→browser message at 64 MB and a browser→host message
    /// at 1 MB. Refusing anything larger keeps a corrupt length prefix from
    /// making us allocate wildly.
    static let maxMessageBytes = 64 * 1024 * 1024

    // Writes come from concurrent generation tasks, so they must not interleave
    // — a torn length prefix desynchronizes the stream permanently.
    private static let writeLock = NSLock()

    // MARK: - Reading

    /// Reads one message from stdin. Returns `nil` at EOF or on a malformed
    /// frame, which the caller treats as "the browser hung up".
    static func readMessage() -> [String: Any]? {
        guard let header = readExactly(4) else { return nil }
        let length = header.withUnsafeBytes { $0.loadUnaligned(as: UInt32.self) }
        guard length > 0, Int(length) <= maxMessageBytes else { return nil }
        guard let body = readExactly(Int(length)) else { return nil }
        return (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
    }

    /// `read(2)` is free to return fewer bytes than asked for on a pipe, so
    /// loop until the frame is whole.
    private static func readExactly(_ count: Int) -> Data? {
        var buffer = [UInt8](repeating: 0, count: count)
        var filled = 0
        while filled < count {
            let n = buffer[filled...].withUnsafeMutableBufferPointer { ptr in
                read(STDIN_FILENO, ptr.baseAddress, count - filled)
            }
            if n == 0 { return nil }             // EOF
            if n < 0 {
                if errno == EINTR { continue }   // interrupted, not fatal
                return nil
            }
            filled += n
        }
        return Data(buffer)
    }

    // MARK: - Writing

    static func write(_ payload: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(payload),
              let body = try? JSONSerialization.data(withJSONObject: payload)
        else { return }
        guard body.count <= maxMessageBytes else {
            write(["type": "error", "error": "response too large"])
            return
        }

        var length = UInt32(body.count).littleEndian
        var frame = Data(bytes: &length, count: 4)
        frame.append(body)

        writeLock.lock()
        defer { writeLock.unlock() }
        writeAll(frame)
    }

    private static func writeAll(_ data: Data) {
        data.withUnsafeBytes { raw in
            guard var ptr = raw.baseAddress else { return }
            var remaining = raw.count
            while remaining > 0 {
                let n = Foundation.write(STDOUT_FILENO, ptr, remaining)
                if n <= 0 {
                    if n < 0 && errno == EINTR { continue }
                    return // browser closed the pipe; nothing useful left to do
                }
                ptr += n
                remaining -= n
            }
        }
    }
}
