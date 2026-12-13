//
//  QuickAsk.swift
//  macOS (App)
//
//  "Quick Ask" — a floating panel that brings Holan in front of any app.
//  Triggered by a global hotkey (⌥Space) or the menu-bar item. Pre-fills the
//  foreground app's selected text (or the clipboard) as context and streams a reply.
//

import AppKit
import ApplicationServices
import Carbon.HIToolbox
import SwiftUI

extension Notification.Name {
    /// Posted when the user changes the Quick Ask shortcut in Settings.
    static let holanQuickAskHotKeyChanged = Notification.Name("holan.quickAskHotKeyChanged")
    /// Posted from UI (e.g. the guide window) to summon the Quick Ask panel.
    static let holanShowQuickAsk = Notification.Name("holan.showQuickAsk")
}

// MARK: - Hot key combo

/// A user-configurable global shortcut. `carbonModifiers` is a Carbon modifier
/// mask (ready for `RegisterEventHotKey`); `display` is the glyph string shown in UI.
struct HotKeyCombo: Equatable {
    var keyCode: UInt32
    var carbonModifiers: UInt32
    var display: String

    static let `default` = HotKeyCombo(
        keyCode: UInt32(kVK_Space),
        carbonModifiers: UInt32(optionKey),
        display: "⌥Space"
    )

    /// Builds a combo from a recorded key event. Requires at least one modifier so
    /// we never hijack a bare key. Returns `nil` for modifier-only presses.
    init?(event: NSEvent) {
        let cocoa = event.modifierFlags.intersection([.command, .option, .control, .shift])
        guard !cocoa.isEmpty else { return nil }

        var carbon: UInt32 = 0
        if cocoa.contains(.control) { carbon |= UInt32(controlKey) }
        if cocoa.contains(.option)  { carbon |= UInt32(optionKey) }
        if cocoa.contains(.shift)   { carbon |= UInt32(shiftKey) }
        if cocoa.contains(.command) { carbon |= UInt32(cmdKey) }

        self.keyCode = UInt32(event.keyCode)
        self.carbonModifiers = carbon
        self.display = HotKeyCombo.modifierGlyphs(cocoa) + HotKeyCombo.keyLabel(for: event)
    }

    init(keyCode: UInt32, carbonModifiers: UInt32, display: String) {
        self.keyCode = keyCode
        self.carbonModifiers = carbonModifiers
        self.display = display
    }

    static func load(from defaults: UserDefaults) -> HotKeyCombo {
        guard defaults.object(forKey: PrefsKey.hotKeyCode) != nil else { return .default }
        return HotKeyCombo(
            keyCode: UInt32(defaults.integer(forKey: PrefsKey.hotKeyCode)),
            carbonModifiers: UInt32(defaults.integer(forKey: PrefsKey.hotKeyModifiers)),
            display: defaults.string(forKey: PrefsKey.hotKeyDisplay) ?? HotKeyCombo.default.display
        )
    }

    func save(to defaults: UserDefaults) {
        defaults.set(Int(keyCode), forKey: PrefsKey.hotKeyCode)
        defaults.set(Int(carbonModifiers), forKey: PrefsKey.hotKeyModifiers)
        defaults.set(display, forKey: PrefsKey.hotKeyDisplay)
    }

    private static func modifierGlyphs(_ flags: NSEvent.ModifierFlags) -> String {
        var s = ""
        if flags.contains(.control) { s += "⌃" }
        if flags.contains(.option)  { s += "⌥" }
        if flags.contains(.shift)   { s += "⇧" }
        if flags.contains(.command) { s += "⌘" }
        return s
    }

    private static func keyLabel(for event: NSEvent) -> String {
        switch Int(event.keyCode) {
        case kVK_Space:  return "Space"
        case kVK_Return: return "↩"
        case kVK_Tab:    return "⇥"
        case kVK_Delete: return "⌫"
        case kVK_Escape: return "⎋"
        default:
            let chars = (event.charactersIgnoringModifiers ?? "").uppercased()
            return chars.isEmpty ? "Key \(event.keyCode)" : chars
        }
    }
}

// MARK: - Global hotkey

/// Thin wrapper around Carbon's `RegisterEventHotKey`, the only API that gives a
/// truly global, app-independent shortcut without the Accessibility permission.
final class GlobalHotKey {
    private var hotKeyRef: EventHotKeyRef?
    private var handlerRef: EventHandlerRef?
    private let onFire: () -> Void

    /// - Parameters:
    ///   - keyCode: A virtual key code (e.g. `kVK_Space` = 49).
    ///   - modifiers: Carbon modifier mask (e.g. `optionKey`).
    init?(keyCode: UInt32, modifiers: UInt32, onFire: @escaping () -> Void) {
        self.onFire = onFire

        var eventType = EventTypeSpec(
            eventClass: OSType(kEventClassKeyboard),
            eventKind: UInt32(kEventHotKeyPressed)
        )
        let selfPtr = Unmanaged.passUnretained(self).toOpaque()

        let installStatus = InstallEventHandler(
            GetApplicationEventTarget(),
            { _, _, userData in
                guard let userData else { return noErr }
                let me = Unmanaged<GlobalHotKey>.fromOpaque(userData).takeUnretainedValue()
                me.onFire()
                return noErr
            },
            1, &eventType, selfPtr, &handlerRef
        )
        guard installStatus == noErr else { return nil }

        // Signature 'HLN!' keeps the hot key unique to Holan.
        let hotKeyID = EventHotKeyID(signature: OSType(0x484C_4E21), id: 1)
        let registerStatus = RegisterEventHotKey(
            keyCode, modifiers, hotKeyID,
            GetApplicationEventTarget(), 0, &hotKeyRef
        )
        guard registerStatus == noErr else { return nil }
    }

    deinit {
        if let hotKeyRef { UnregisterEventHotKey(hotKeyRef) }
        if let handlerRef { RemoveEventHandler(handlerRef) }
    }
}

// MARK: - Selection reader

/// Reads the selected text of the frontmost app through the Accessibility API.
/// Needs the user to grant Accessibility permission; returns `nil` otherwise so
/// callers can fall back to the clipboard.
enum SelectionReader {
    static var isTrusted: Bool { AXIsProcessTrusted() }

    /// Shows the system prompt that deep-links to Privacy & Security ▸ Accessibility.
    static func requestPermission() {
        let key = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
        _ = AXIsProcessTrustedWithOptions([key: true] as CFDictionary)
    }

    static func selectedText() -> String? {
        guard isTrusted else { return nil }

        let systemWide = AXUIElementCreateSystemWide()
        var focused: CFTypeRef?
        guard AXUIElementCopyAttributeValue(
            systemWide, kAXFocusedUIElementAttribute as CFString, &focused
        ) == .success, let focused else { return nil }

        let element = focused as! AXUIElement
        var value: CFTypeRef?
        guard AXUIElementCopyAttributeValue(
            element, kAXSelectedTextAttribute as CFString, &value
        ) == .success,
            let text = value as? String,
            !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        else { return nil }

        return text
    }
}

// MARK: - Quick Ask model

@MainActor
@Observable
final class QuickAskModel {
    enum ContextSource { case selection, clipboard, none }

    var instruction: String = ""
    var context: String = ""
    var contextSource: ContextSource = .none
    var includeContext: Bool = true
    var answer: String = ""
    var isStreaming: Bool = false
    var errorText: String?

    private var streamTask: Task<Void, Never>?

    /// Resets the panel for a fresh invocation, preferring the live selection and
    /// falling back to the clipboard when no selection is available.
    func reset(selection: String?, clipboard: String?) {
        streamTask?.cancel()
        instruction = ""
        answer = ""
        errorText = nil

        let sel = (selection ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let clip = (clipboard ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !sel.isEmpty {
            context = sel
            contextSource = .selection
        } else if !clip.isEmpty {
            context = clip
            contextSource = .clipboard
        } else {
            context = ""
            contextSource = .none
        }
        includeContext = !context.isEmpty
    }

    /// Runs `text` as the instruction, optionally folding in the captured context.
    func run(_ text: String, state: AppState) {
        let instr = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !instr.isEmpty else { return }

        // Surface the config instead of failing mid-stream when the on-device
        // model can't answer.
        guard state.canGenerate else {
            errorText = state.l10n(.needOnDevice)
            state.revealAppleIntelligence = true
            return
        }

        streamTask?.cancel()
        answer = ""
        errorText = nil
        isStreaming = true

        let activeContext = includeContext ? context : ""
        let prompt = activeContext.isEmpty
            ? instr
            : "\(instr)\n\nText:\n\"\"\"\n\(activeContext)\n\"\"\""

        streamTask = Task { [weak self] in
            await self?.stream(prompt: prompt, state: state)
        }
    }

    func cancel() {
        streamTask?.cancel()
        isStreaming = false
    }

    private func stream(prompt: String, state: AppState) async {
        do {
            let stream: AsyncThrowingStream<String, Error>
            if #available(macOS 26.0, *) {
                stream = FoundationModelService.stream(
                    language: state.language,
                    prompt: prompt,
                    history: []
                )
            } else {
                throw FoundationModelError.unavailable(
                    "Holan needs macOS 26 or later for on-device responses."
                )
            }
            for try await accumulated in stream {
                if Task.isCancelled { break }
                answer = accumulated
            }
        } catch is CancellationError {
            // Superseded by a newer request — nothing to surface.
        } catch {
            errorText = error.localizedDescription
        }
        isStreaming = false
    }
}

// MARK: - Quick Ask view

struct QuickAskView: View {
    @Bindable var model: QuickAskModel
    let state: AppState
    let onClose: () -> Void

    @FocusState private var inputFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            header

            if !model.context.isEmpty {
                contextChip
            }

            inputRow
            quickActions

            if model.errorText != nil || !model.answer.isEmpty || model.isStreaming {
                Divider().overlay(Color.white.opacity(0.08))
                answerArea
            }
        }
        .padding(16)
        .frame(width: 460)
        .background(Color(red: 0.04, green: 0.04, blue: 0.05))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
        )
        .preferredColorScheme(.dark)
        .onExitCommand(perform: onClose)
        .onAppear { inputFocused = true }
    }

    private var header: some View {
        HStack(spacing: 8) {
            Image(systemName: "sparkles")
                .foregroundStyle(.tint)
            Text(state.l10n(.quickAsk))
                .font(.headline)
            Spacer()
            Text(providerLabel)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
    }

    private var contextChip: some View {
        Toggle(isOn: $model.includeContext) {
            HStack(spacing: 6) {
                Image(systemName: model.contextSource == .selection ? "text.viewfinder" : "doc.on.clipboard")
                    .font(.caption)
                Text(contextPreview)
                    .font(.caption)
                    .lineLimit(1)
                    .truncationMode(.tail)
            }
        }
        .toggleStyle(.checkbox)
        .foregroundStyle(.secondary)
    }

    private var inputRow: some View {
        HStack(spacing: 8) {
            TextField(state.l10n(.quickAskAskAnything), text: $model.instruction, axis: .vertical)
                .textFieldStyle(.plain)
                .lineLimit(1...4)
                .focused($inputFocused)
                .onSubmit { model.run(model.instruction, state: state) }
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .background(Color.white.opacity(0.06))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

            Button {
                model.isStreaming ? model.cancel() : model.run(model.instruction, state: state)
            } label: {
                Image(systemName: model.isStreaming ? "stop.fill" : "arrow.up")
                    .frame(width: 30, height: 30)
            }
            .buttonStyle(.borderedProminent)
            .disabled(!model.isStreaming && model.instruction.trimmingCharacters(in: .whitespaces).isEmpty)
        }
    }

    private var quickActions: some View {
        HStack(spacing: 8) {
            ForEach(state.quickActions) { action in
                Button {
                    let prompt = action.prompt(in: state.language)
                    model.instruction = prompt
                    model.run(prompt, state: state)
                } label: {
                    Label(action.label(in: state.language), systemImage: action.symbol)
                        .font(.caption)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
            }
        }
    }

    @ViewBuilder
    private var answerArea: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                if let errorText = model.errorText {
                    Text(errorText)
                        .foregroundStyle(.red)
                        .font(.callout)
                } else if model.answer.isEmpty && model.isStreaming {
                    Text("…")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    MarkdownView(markdown: model.answer)
                        .font(.callout)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .frame(maxHeight: 260)

        if !model.answer.isEmpty && !model.isStreaming {
            HStack {
                Spacer()
                Button {
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(model.answer, forType: .string)
                } label: {
                    Label(state.l10n(.copy), systemImage: "doc.on.doc")
                        .font(.caption)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
            }
        }
    }

    private var providerLabel: String { "On-device" }

    private var contextPreview: String {
        let oneLine = model.context.replacingOccurrences(of: "\n", with: " ")
        let label = state.l10n(model.contextSource == .selection ? .quickAskUseSelection : .quickAskUseClipboard)
        return "\(label): \(String(oneLine.prefix(46)))"
    }
}

// MARK: - Shortcut recorder

/// A button that records the next key combination the user presses. Used in
/// Settings to rebind the Quick Ask global shortcut.
struct ShortcutRecorder: View {
    @Binding var combo: HotKeyCombo
    var lang: AppLanguage = .en
    @State private var recording = false
    @State private var monitor: Any?

    var body: some View {
        Button {
            if recording { stop() } else { start() }
        } label: {
            Text(recording ? L10n.string(.quickAskRecording, in: lang) : combo.display)
                .frame(minWidth: 120)
        }
        .help("Click, then press a key with at least one modifier (⌘ ⌥ ⌃ ⇧).")
        .onDisappear { stop() }
    }

    private func start() {
        recording = true
        monitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
            // Esc cancels recording without changing the binding.
            if Int(event.keyCode) == kVK_Escape {
                stop()
                return nil
            }
            if let newCombo = HotKeyCombo(event: event) {
                combo = newCombo
                stop()
            }
            return nil // swallow keystrokes while recording
        }
    }

    private func stop() {
        recording = false
        if let monitor { NSEvent.removeMonitor(monitor) }
        monitor = nil
    }
}

// MARK: - Quick Ask controller

/// Owns the floating panel and the global hot key, and bridges them to `AppState`.
@MainActor
final class QuickAskController: NSObject, NSWindowDelegate {
    private let model = QuickAskModel()
    private var panel: NSPanel?
    private var hotKey: GlobalHotKey?
    private weak var state: AppState?
    private var didRequestAX = false
    private var hotKeyObserver: NSObjectProtocol?
    private var showObserver: NSObjectProtocol?

    /// Wires the controller to the app state, registers the shortcut, and re-registers
    /// it whenever the user changes it in Settings. Idempotent.
    func configure(state: AppState) {
        self.state = state
        if hotKeyObserver == nil {
            hotKeyObserver = NotificationCenter.default.addObserver(
                forName: .holanQuickAskHotKeyChanged, object: nil, queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.registerHotKey() }
            }
        }
        if showObserver == nil {
            showObserver = NotificationCenter.default.addObserver(
                forName: .holanShowQuickAsk, object: nil, queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.show() }
            }
        }
        registerHotKey()
    }

    /// (Re)registers the global hot key from the current `AppState` shortcut.
    private func registerHotKey() {
        guard let state else { return }
        hotKey = nil // releasing the old instance unregisters it
        let combo = state.quickAskHotKey
        hotKey = GlobalHotKey(
            keyCode: combo.keyCode,
            modifiers: combo.carbonModifiers
        ) { [weak self] in
            Task { @MainActor in self?.toggle() }
        }
    }

    func toggle() {
        if let panel, panel.isVisible {
            close()
        } else {
            show()
        }
    }

    func show() {
        guard let state else { return }
        requestAXPermissionIfNeeded()

        // Capture the foreground app's selection BEFORE activating Holan — once we
        // steal focus the system-wide focused element becomes ours, not theirs.
        let selection = SelectionReader.selectedText()
        model.reset(
            selection: selection,
            clipboard: NSPasteboard.general.string(forType: .string)
        )

        let panel = self.panel ?? makePanel(state: state)
        self.panel = panel
        position(panel)
        NSApp.activate(ignoringOtherApps: true)
        panel.makeKeyAndOrderFront(nil)
    }

    /// Prompts for Accessibility permission once, the first time it's needed.
    private func requestAXPermissionIfNeeded() {
        guard !didRequestAX, !SelectionReader.isTrusted else { return }
        didRequestAX = true
        SelectionReader.requestPermission()
    }

    func close() {
        panel?.orderOut(nil)
        model.cancel()
    }

    private func makePanel(state: AppState) -> NSPanel {
        let hosting = NSHostingView(
            rootView: QuickAskView(model: model, state: state) { [weak self] in
                self?.close()
            }
        )
        hosting.translatesAutoresizingMaskIntoConstraints = false

        let panel = KeyablePanel(
            contentRect: NSRect(x: 0, y: 0, width: 460, height: 200),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isFloatingPanel = true
        panel.level = .floating
        panel.hidesOnDeactivate = false
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.contentView = hosting
        panel.delegate = self
        return panel
    }

    /// Centers the panel horizontally in the upper third of the active screen.
    private func position(_ panel: NSPanel) {
        panel.layoutIfNeeded()
        guard let screen = NSScreen.main else { panel.center(); return }
        let frame = panel.frame
        let visible = screen.visibleFrame
        let x = visible.midX - frame.width / 2
        let y = visible.maxY - frame.height - visible.height * 0.18
        panel.setFrameOrigin(NSPoint(x: x, y: y))
    }

    // Dismiss when the user clicks away or switches apps.
    func windowDidResignKey(_ notification: Notification) {
        close()
    }
}

/// A borderless panel must opt in to becoming key so its text field can take focus.
private final class KeyablePanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}
