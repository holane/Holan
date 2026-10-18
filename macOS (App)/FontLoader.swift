//
//  FontLoader.swift
//  macOS (App)
//
//  Registers custom fonts (Caveat — to match the Safari extension's typography)
//  and exposes a SwiftUI accessor with a graceful fallback chain.
//

import AppKit
import CoreText
import SwiftUI

enum FontLoader {
    /// PostScript family names tried in priority order when resolving the
    /// "Caveat" handwritten face used by the Safari extension.
    static let caveatCandidates = [
        "Caveat-Bold", "Caveat",
        "BradleyHandITCTT-Bold", "Bradley Hand Bold", "Bradley Hand",
    ]

    /// Source-of-truth URL for the variable Caveat TTF.
    private static let caveatDownloadURL = URL(
        string: "https://github.com/google/fonts/raw/main/ofl/caveat/Caveat%5Bwght%5D.ttf"
    )!

    /// Registers every TTF/OTF shipped in the macOS app bundle, then makes a
    /// best-effort attempt to register Caveat from a local cache (downloading
    /// it once if missing). Safe to call multiple times.
    static func registerBundledFonts() {
        guard !didRegister else { return }
        didRegister = true

        registerEveryBundledFont()

        // If Caveat isn't already resolvable (not bundled, not system-installed),
        // pull it from Google Fonts and cache it under Application Support.
        if !caveatIsResolvable() {
            Task.detached(priority: .utility) {
                await ensureCaveatCached()
            }
        }
    }

    // MARK: Bundle scan

    private static func registerEveryBundledFont() {
        let bundle = Bundle.main
        let fontFiles: [URL] = ["ttf", "otf"]
            .flatMap { bundle.urls(forResourcesWithExtension: $0, subdirectory: nil) ?? [] }
        for url in fontFiles { register(url: url) }
    }

    private static func register(url: URL) {
        var error: Unmanaged<CFError>?
        if !CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error),
           let err = error?.takeRetainedValue(),
           CFErrorGetCode(err) != CTFontManagerError.alreadyRegistered.rawValue {
            NSLog("Holan: font registration failed for \(url.lastPathComponent): \(err)")
        }
    }

    // MARK: Caveat resolution

    static func caveatIsResolvable() -> Bool {
        caveatCandidates.contains { NSFont(name: $0, size: 14) != nil }
    }

    private static var cacheURL: URL {
        let fm = FileManager.default
        let base = (try? fm.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )) ?? URL(fileURLWithPath: NSTemporaryDirectory())
        let dir = base.appending(path: "Holan/Fonts", directoryHint: .isDirectory)
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: "Caveat.ttf", directoryHint: .notDirectory)
    }

    private static func ensureCaveatCached() async {
        let url = cacheURL
        if FileManager.default.fileExists(atPath: url.path) {
            register(url: url)
            return
        }
        do {
            let (data, response) = try await URLSession.shared.data(from: caveatDownloadURL)
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                return
            }
            try data.write(to: url, options: .atomic)
            register(url: url)
        } catch {
            // Silent fallback — the SwiftUI Font helper has a built-in chain.
        }
    }

    private static var didRegister = false
}

extension Font {
    /// Casual handwritten face — Caveat from the Safari extension. Falls back
    /// to a built-in macOS handwritten font if Caveat isn't available yet.
    static func caveat(size: CGFloat) -> Font {
        for name in FontLoader.caveatCandidates where NSFont(name: name, size: size) != nil {
            return .custom(name, size: size)
        }
        return .system(size: size, weight: .semibold, design: .rounded)
    }
}
