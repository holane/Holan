//
//  Install.swift
//  macOS (Native Host)
//
//  Writes the native-messaging manifests that tell Chrome- and Gecko-family
//  browsers where to find this executable.
//
//  Installation lives here rather than in the macOS app because the app is
//  sandboxed (`ENABLE_APP_SANDBOX = YES`), and a sandboxed process cannot write
//  into `~/Library/Application Support/Google/Chrome/…`. Running this binary
//  directly from a shell is not sandboxed, so `--install` works there.
//

import Foundation

enum Install {
    /// Must match the name the extensions pass to `connectNative`.
    static let hostName = "com.davidamz.holan"
    static let description = "Holan on-device model bridge (Apple Foundation Models)"

    /// Packed-CRX id derived from `Chrome (Extension).pem`. The Chrome build
    /// pins the matching public key in its manifest so an unpacked load gets
    /// this same id — otherwise Chrome derives the id from the folder path and
    /// `allowed_origins` would never match.
    static let chromeExtensionID = "jphbfphmeachofamgbbabjbnafknkcjg"

    /// Matches `browser_specific_settings.gecko.id` in the Firefox manifest.
    static let firefoxExtensionID = "holan@holan.app"

    /// A browser we can register with: the manifest directory (relative to
    /// ~/Library/Application Support) plus the app bundles that read it.
    ///
    /// Both signals matter. The support directory alone is not enough — Firefox
    /// only creates `Mozilla/` once it has run with a real profile, so a fresh
    /// install (or one only ever driven by `web-ext`'s throwaway profiles) has
    /// no directory yet while still being perfectly able to use the host. The
    /// app bundle alone is not enough either, because Chromium forks can be
    /// installed outside /Applications.
    struct Browser {
        let dir: String
        let apps: [String]
        let family: Family
    }

    static let browsers: [Browser] = [
        .init(dir: "Google/Chrome",              apps: ["Google Chrome"],        family: .chromium),
        .init(dir: "Google/Chrome Beta",         apps: ["Google Chrome Beta"],   family: .chromium),
        .init(dir: "Google/Chrome Dev",          apps: ["Google Chrome Dev"],    family: .chromium),
        .init(dir: "Google/Chrome Canary",       apps: ["Google Chrome Canary"], family: .chromium),
        .init(dir: "Chromium",                   apps: ["Chromium"],             family: .chromium),
        .init(dir: "BraveSoftware/Brave-Browser", apps: ["Brave Browser"],       family: .chromium),
        .init(dir: "Microsoft Edge",             apps: ["Microsoft Edge"],       family: .chromium),
        .init(dir: "Vivaldi",                    apps: ["Vivaldi"],              family: .chromium),
        .init(dir: "Arc/User Data",              apps: ["Arc"],                  family: .chromium),
        .init(dir: "Dia/User Data",              apps: ["Dia"],                  family: .chromium),
        // Every Firefox channel shares one manifest directory.
        .init(dir: "Mozilla",
              apps: ["Firefox", "Firefox Developer Edition", "Firefox Nightly"],
              family: .gecko),
    ]

    // MARK: - Entry points

    static func run(install: Bool, explicitPath: String?, dryRun: Bool) -> Int32 {
        let binaryPath = explicitPath ?? resolvedBinaryPath()

        if install {
            guard FileManager.default.isExecutableFile(atPath: binaryPath) else {
                log("refusing to install: \(binaryPath) is not an executable file")
                return 1
            }
            log("host binary: \(binaryPath)")
        }
        if dryRun { log("dry run — no files will be written") }

        var touched = 0
        for browser in browsers {
            if apply(install: install, browser: browser, binaryPath: binaryPath, dryRun: dryRun) {
                touched += 1
            }
        }

        if touched == 0 {
            log(install
                ? "no supported browser profile directories found — is Chrome or Firefox installed?"
                : "nothing to remove")
            return install ? 1 : 0
        }
        let verb = dryRun ? "would \(install ? "install" : "remove")" : (install ? "installed" : "removed")
        log("\(verb) \(touched) manifest(s)")
        return 0
    }

    // MARK: - Manifest writing

    enum Family { case chromium, gecko }

    /// Returns whether this browser was actually touched. Skips browsers that
    /// show no sign of being installed, so we don't scatter folders for every
    /// browser in the table.
    private static func apply(
        install: Bool, browser: Browser, binaryPath: String, dryRun: Bool
    ) -> Bool {
        let fm = FileManager.default
        let support = homeDirectory
            .appending(path: "Library/Application Support", directoryHint: .isDirectory)
        let browserDir = support.appending(path: browser.dir, directoryHint: .isDirectory)

        // Uninstalling only ever removes a file that is already there, so the
        // presence check would just get in the way.
        if install && !fm.fileExists(atPath: browserDir.path) && !isInstalled(browser) {
            return false
        }
        if !install && !fm.fileExists(atPath: browserDir.path) { return false }

        let hostsDir = browserDir.appending(path: "NativeMessagingHosts", directoryHint: .isDirectory)
        let manifestURL = hostsDir.appending(path: "\(hostName).json", directoryHint: .notDirectory)

        if !install {
            guard fm.fileExists(atPath: manifestURL.path) else { return false }
            if dryRun { log("would remove \(manifestURL.path)"); return true }
            do {
                try fm.removeItem(at: manifestURL)
                log("removed \(manifestURL.path)")
                return true
            } catch {
                log("could not remove \(manifestURL.path): \(error.localizedDescription)")
                return false
            }
        }

        if dryRun { log("would write \(manifestURL.path)"); return true }

        var manifest: [String: Any] = [
            "name": hostName,
            "description": description,
            "path": binaryPath,
            "type": "stdio",
        ]
        switch browser.family {
        case .chromium:
            manifest["allowed_origins"] = ["chrome-extension://\(chromeExtensionID)/"]
        case .gecko:
            manifest["allowed_extensions"] = [firefoxExtensionID]
        }

        do {
            try fm.createDirectory(at: hostsDir, withIntermediateDirectories: true)
            let data = try JSONSerialization.data(
                withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys]
            )
            try data.write(to: manifestURL, options: .atomic)
            log("wrote \(manifestURL.path)")
            return true
        } catch {
            log("could not write \(manifestURL.path): \(error.localizedDescription)")
            return false
        }
    }

    /// Whether any of a browser's app bundles is present in the usual places.
    private static func isInstalled(_ browser: Browser) -> Bool {
        let roots = [
            URL(fileURLWithPath: "/Applications"),
            homeDirectory.appending(path: "Applications", directoryHint: .isDirectory),
        ]
        return browser.apps.contains { name in
            roots.contains { root in
                FileManager.default.fileExists(
                    atPath: root.appending(path: "\(name).app", directoryHint: .isDirectory).path
                )
            }
        }
    }

    // MARK: - Locating the home directory

    /// Both `NSHomeDirectory()` and `FileManager.homeDirectoryForCurrentUser`
    /// read the passwd database and ignore `$HOME`, which would make every test
    /// run write into the real browser profiles. Read the environment directly
    /// so an overridden HOME is honoured, and fall back to passwd when unset.
    private static var homeDirectory: URL {
        if let home = ProcessInfo.processInfo.environment["HOME"], !home.isEmpty {
            return URL(fileURLWithPath: home, isDirectory: true)
        }
        return FileManager.default.homeDirectoryForCurrentUser
    }

    // MARK: - Locating ourselves

    /// The manifest needs an absolute path to a stable copy of this binary.
    /// Resolves symlinks so a manifest written from a build directory still
    /// points somewhere real.
    private static func resolvedBinaryPath() -> String {
        let raw = CommandLine.arguments.first ?? ""
        let url = URL(fileURLWithPath: raw).standardizedFileURL.resolvingSymlinksInPath()
        return url.path
    }
}
