# Holan Native Messaging Host

`HolanNativeHost` is the bridge that lets **Chrome and Firefox** reach Apple's
Foundation Models. Those browsers are pure JS sandboxes — they cannot load
`FoundationModels` — so they spawn this executable as a child process and talk
to it over stdio using the WebExtension native-messaging protocol.

Safari does **not** use this. It reaches the same model in-process through
[SafariWebExtensionHandler.swift](../Shared (Extension)/SafariWebExtensionHandler.swift),
which uses `NSExtensionRequestHandling` — a different, incompatible mechanism.

| | Safari | Chrome / Firefox | macOS app |
| --- | --- | --- | --- |
| Reaches the model via | in-bundle app extension | this stdio host | `FoundationModelService` directly |
| Streaming | no (request/response) | yes (`connectNative`) | yes |

## Building

The host is target `HolanNativeHost` in `Holan.xcodeproj`, and the app's
**Embed Native Messaging Host** copy phase places it at
`Holan.app/Contents/MacOS/HolanNativeHost`. Building the app builds and embeds
it. For a standalone build:

```sh
cd "macOS (Native Host)"
xcrun swiftc -O -o /tmp/HolanNativeHost \
  NativeMessaging.swift OnDeviceEngine.swift Install.swift main.swift
```

## Registering it with the browsers

A browser only launches a host it has a manifest for. The quickest way, with or
without Holan.app installed:

```sh
"macOS (Native Host)/install.sh"
```

It builds the host into `~/Library/Application Support/Holan/` (or reuses the
copy embedded in `/Applications/Holan.app`), ad-hoc signs it, registers it with
every installed browser and pings it to confirm Foundation Models answers.
`install.sh --uninstall` reverts it. Under the hood it runs:

```sh
/Applications/Holan.app/Contents/MacOS/HolanNativeHost --install
```

This writes `com.davidamz.holan.json` into the `NativeMessagingHosts` directory
of every installed Chrome- and Firefox-family browser it finds. Use
`--dry-run` first to see what it would touch, and `--uninstall` to remove them.

**The macOS app cannot do this itself.** It is sandboxed
(`ENABLE_APP_SANDBOX = YES`), and a sandboxed process cannot write into
`~/Library/Application Support/Google/Chrome/…`. Running this binary from a
shell is not sandboxed, which is why installation lives here. If you ever want
the app to register the host on launch, the app has to leave the sandbox —
which also rules out Mac App Store distribution.

The host itself is deliberately **not** sandboxed (`ENABLE_APP_SANDBOX = NO` on
its target): the browser spawns it directly, and it must reach the Foundation
Models daemon on its own.

## Protocol

4-byte little-endian `UInt32` length prefix, then UTF-8 JSON, both directions.
Nothing else may ever be written to stdout — a stray `print` desynchronizes the
stream and the browser drops the connection. Diagnostics go to stderr, which the
browser captures in its own log.

**In:**

```jsonc
{ "type": "ping" }
{ "type": "availability" }
{ "type": "generate", "requestId": "…", "stream": true,
  "system": "…", "language": "fr", "prompt": "…",
  "history": [ { "role": "user", "text": "…" } ], "maxTokens": 1200 }
{ "type": "cancel", "requestId": "…" }
```

**Out:**

```jsonc
{ "type": "pong",   "ok": true, "available": true, "reason": "" }
{ "type": "chunk",  "requestId": "…", "accumulated": "…" }   // streaming only
{ "type": "done",   "requestId": "…", "ok": true, "text": "…" }
{ "type": "error",  "requestId": "…", "error": "…" }
```

`chunk` carries the **accumulated** text, not a delta — that matches what the
panel's chunk handler already expected from the SSE transport it replaced, so
the extension side needed no change there.

### Which transport to use

- `connectNative` — a persistent port, required for `stream: true`. The host
  emits many messages per request, and only a port can deliver them.
- `sendNativeMessage` — one message, **first reply only**, then the process is
  torn down. Used for titles, archive summaries, rewrites and inline
  translation. Always pass `stream: false` here, or the browser would take the
  first `chunk` as the answer.

## Known limitation

The on-device model is **text-only**. Images, screenshots and PDFs that the
extensions can attach cannot be sent to it. `promptWithAttachmentContext()`
folds page text, selections, transcripts and file metadata (name, MIME type,
size) into the prompt, so the model knows a file is attached and what it is —
but it never sees the bytes. The Gemini transport this replaced could read them
via `inline_data`.
