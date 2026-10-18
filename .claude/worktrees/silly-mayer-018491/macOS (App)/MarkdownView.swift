//
//  MarkdownView.swift
//  macOS (App)
//
//  Lightweight Markdown renderer for assistant replies. Handles headings,
//  bold/italic, inline code, bullet/ordered lists, blockquotes, horizontal
//  rules and fenced code blocks with basic syntax highlighting — all native,
//  no external dependencies.
//

import AppKit
import SwiftUI

// MARK: - View

struct MarkdownView: View {
    let markdown: String

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            ForEach(Array(MarkdownParser.parse(markdown).enumerated()), id: \.offset) { _, block in
                blockView(block)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    @ViewBuilder
    private func blockView(_ block: MarkdownBlock) -> some View {
        switch block {
        case let .heading(level, text):
            inlineText(text)
                .font(.system(size: headingSize(level), weight: .bold))
                .padding(.top, 2)

        case let .paragraph(text):
            inlineText(text)
                .fixedSize(horizontal: false, vertical: true)

        case let .bullet(items):
            VStack(alignment: .leading, spacing: 4) {
                ForEach(items.indices, id: \.self) { i in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text("•").foregroundStyle(.secondary)
                        inlineText(items[i]).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }

        case let .ordered(items):
            VStack(alignment: .leading, spacing: 4) {
                ForEach(items.indices, id: \.self) { i in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text("\(i + 1).")
                            .foregroundStyle(.secondary)
                            .monospacedDigit()
                        inlineText(items[i]).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }

        case let .quote(text):
            HStack(spacing: 10) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(Color.white.opacity(0.22))
                    .frame(width: 3)
                inlineText(text)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

        case .rule:
            Divider().overlay(Color.white.opacity(0.12))

        case let .code(language, code):
            CodeBlockView(language: language, code: code)

        case let .table(headers, alignments, rows):
            tableView(headers: headers, alignments: alignments, rows: rows)
        }
    }

    @ViewBuilder
    private func tableView(headers: [String], alignments: [TableAlignment], rows: [[String]]) -> some View {
        let columns = max(headers.count, 1)
        Grid(alignment: .topLeading, horizontalSpacing: 0, verticalSpacing: 0) {
            GridRow {
                ForEach(0..<columns, id: \.self) { c in
                    tableCell(c < headers.count ? headers[c] : "", alignment(alignments, c), header: true)
                        .background(Color.white.opacity(0.05))
                }
            }
            ForEach(rows.indices, id: \.self) { r in
                Divider().overlay(Color.white.opacity(0.08))
                GridRow {
                    ForEach(0..<columns, id: \.self) { c in
                        tableCell(c < rows[r].count ? rows[r][c] : "", alignment(alignments, c), header: false)
                    }
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .strokeBorder(Color.white.opacity(0.1), lineWidth: 1)
        )
    }

    private func tableCell(_ text: String, _ alignment: TableAlignment, header: Bool) -> some View {
        inlineText(text)
            .font(header ? .system(size: 13, weight: .semibold) : .callout)
            .multilineTextAlignment(alignment.textAlignment)
            .frame(maxWidth: .infinity, alignment: alignment.frameAlignment)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
    }

    private func alignment(_ alignments: [TableAlignment], _ column: Int) -> TableAlignment {
        column < alignments.count ? alignments[column] : .leading
    }

    private func headingSize(_ level: Int) -> CGFloat {
        switch level {
        case 1: 19
        case 2: 16.5
        case 3: 15
        default: 14
        }
    }

    /// Renders inline Markdown (bold/italic/inline code) into a styled `Text`.
    private func inlineText(_ text: String) -> Text {
        guard var attributed = try? AttributedString(
            markdown: text,
            options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        ) else {
            return Text(text)
        }

        for run in attributed.runs where run.inlinePresentationIntent?.contains(.code) == true {
            attributed[run.range].font = .system(.callout, design: .monospaced)
            attributed[run.range].foregroundColor = Color(red: 0.94, green: 0.6, blue: 0.5)
        }

        return Text(attributed)
    }
}

// MARK: - Code block

private struct CodeBlockView: View {
    let language: String
    let code: String

    @State private var copied = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            ScrollView(.horizontal, showsIndicators: false) {
                Text(SyntaxHighlighter.highlight(code, language: language))
                    .font(.system(size: 12.5, design: .monospaced))
                    .textSelection(.enabled)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .background(Color.white.opacity(0.035))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private var header: some View {
        HStack {
            Text(language.isEmpty ? "code" : language.lowercased())
                .font(.system(size: 11, weight: .medium, design: .monospaced))
                .foregroundStyle(.white.opacity(0.4))
            Spacer()
            Button {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(code, forType: .string)
                copied = true
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: copied ? "checkmark" : "doc.on.doc")
                    Text(copied ? "Copié" : "Copier")
                }
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(.white.opacity(copied ? 0.7 : 0.5))
            }
            .buttonStyle(.plain)
            .task(id: copied) {
                guard copied else { return }
                try? await Task.sleep(nanoseconds: 1_400_000_000)
                copied = false
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(Color.white.opacity(0.05))
    }
}

// MARK: - Block model & parser

enum TableAlignment {
    case leading, center, trailing

    var textAlignment: TextAlignment {
        switch self {
        case .leading: .leading
        case .center: .center
        case .trailing: .trailing
        }
    }

    var frameAlignment: Alignment {
        switch self {
        case .leading: .leading
        case .center: .center
        case .trailing: .trailing
        }
    }
}

enum MarkdownBlock {
    case heading(Int, String)
    case paragraph(String)
    case bullet([String])
    case ordered([String])
    case quote(String)
    case rule
    case code(language: String, code: String)
    case table(headers: [String], alignments: [TableAlignment], rows: [[String]])
}

enum MarkdownParser {
    static func parse(_ markdown: String) -> [MarkdownBlock] {
        var blocks: [MarkdownBlock] = []
        let lines = markdown.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n")

        var paragraph: [String] = []
        func flushParagraph() {
            guard !paragraph.isEmpty else { return }
            blocks.append(.paragraph(paragraph.joined(separator: "\n")))
            paragraph = []
        }

        var i = 0
        while i < lines.count {
            let line = lines[i]
            let trimmed = line.trimmingCharacters(in: .whitespaces)

            // Fenced code block.
            if trimmed.hasPrefix("```") {
                flushParagraph()
                let language = String(trimmed.dropFirst(3)).trimmingCharacters(in: .whitespaces)
                var code: [String] = []
                i += 1
                while i < lines.count, !lines[i].trimmingCharacters(in: .whitespaces).hasPrefix("```") {
                    code.append(lines[i])
                    i += 1
                }
                i += 1 // Skip the closing fence (if present).
                blocks.append(.code(language: language, code: code.joined(separator: "\n")))
                continue
            }

            // Heading.
            if let heading = headingMatch(trimmed) {
                flushParagraph()
                blocks.append(.heading(heading.level, heading.text))
                i += 1
                continue
            }

            // Horizontal rule.
            if trimmed == "---" || trimmed == "***" || trimmed == "___" {
                flushParagraph()
                blocks.append(.rule)
                i += 1
                continue
            }

            // Blockquote (consume consecutive quote lines).
            if trimmed == ">" || trimmed.hasPrefix("> ") {
                flushParagraph()
                var quoteLines: [String] = []
                while i < lines.count {
                    let t = lines[i].trimmingCharacters(in: .whitespaces)
                    guard t.hasPrefix(">") else { break }
                    quoteLines.append(String(t.dropFirst()).trimmingCharacters(in: .whitespaces))
                    i += 1
                }
                blocks.append(.quote(quoteLines.joined(separator: "\n")))
                continue
            }

            // GitHub-flavored table: a header row followed by a divider row.
            if tableCells(trimmed).count > 1, i + 1 < lines.count, isTableDivider(lines[i + 1]) {
                flushParagraph()
                let headers = tableCells(trimmed)
                let alignments = tableCells(lines[i + 1]).map { tableAlignment($0) }
                i += 2
                var rows: [[String]] = []
                while i < lines.count {
                    let cells = tableCells(lines[i])
                    guard cells.count > 1 else { break }
                    rows.append(cells)
                    i += 1
                }
                blocks.append(.table(headers: headers, alignments: alignments, rows: rows))
                continue
            }

            // Unordered list.
            if bulletContent(trimmed) != nil {
                flushParagraph()
                var items: [String] = []
                while i < lines.count, let item = bulletContent(lines[i].trimmingCharacters(in: .whitespaces)) {
                    items.append(item)
                    i += 1
                }
                blocks.append(.bullet(items))
                continue
            }

            // Ordered list.
            if orderedContent(trimmed) != nil {
                flushParagraph()
                var items: [String] = []
                while i < lines.count, let item = orderedContent(lines[i].trimmingCharacters(in: .whitespaces)) {
                    items.append(item)
                    i += 1
                }
                blocks.append(.ordered(items))
                continue
            }

            // Blank line ends a paragraph.
            if trimmed.isEmpty {
                flushParagraph()
                i += 1
                continue
            }

            paragraph.append(line)
            i += 1
        }
        flushParagraph()
        return blocks
    }

    private static func headingMatch(_ line: String) -> (level: Int, text: String)? {
        var level = 0
        var index = line.startIndex
        while index < line.endIndex, line[index] == "#", level < 6 {
            level += 1
            index = line.index(after: index)
        }
        guard level > 0, index < line.endIndex, line[index] == " " else { return nil }
        return (level, String(line[index...]).trimmingCharacters(in: .whitespaces))
    }

    private static func bulletContent(_ line: String) -> String? {
        for marker in ["- ", "* ", "+ "] where line.hasPrefix(marker) {
            return String(line.dropFirst(marker.count)).trimmingCharacters(in: .whitespaces)
        }
        return nil
    }

    private static func orderedContent(_ line: String) -> String? {
        var digits = 0
        var index = line.startIndex
        while index < line.endIndex, line[index].isNumber {
            digits += 1
            index = line.index(after: index)
        }
        guard digits > 0, index < line.endIndex, line[index] == "." else { return nil }
        let afterDot = line.index(after: index)
        guard afterDot < line.endIndex, line[afterDot] == " " else { return nil }
        return String(line[line.index(after: afterDot)...]).trimmingCharacters(in: .whitespaces)
    }

    /// Splits a table row into trimmed cells, ignoring the optional outer pipes.
    private static func tableCells(_ line: String) -> [String] {
        var trimmed = line.trimmingCharacters(in: .whitespaces)
        guard trimmed.contains("|") else { return [] }
        if trimmed.hasPrefix("|") { trimmed.removeFirst() }
        if trimmed.hasSuffix("|") { trimmed.removeLast() }
        return trimmed.components(separatedBy: "|").map { $0.trimmingCharacters(in: .whitespaces) }
    }

    /// A divider row is `| --- | :--: |` — every cell is dashes with optional colons.
    private static func isTableDivider(_ line: String) -> Bool {
        let cells = tableCells(line)
        guard cells.count > 1 else { return false }
        return cells.allSatisfy { cell in
            cell.contains("-") && cell.allSatisfy { $0 == "-" || $0 == ":" }
        }
    }

    private static func tableAlignment(_ dividerCell: String) -> TableAlignment {
        let left = dividerCell.hasPrefix(":")
        let right = dividerCell.hasSuffix(":")
        if left && right { return .center }
        if right { return .trailing }
        return .leading
    }
}

// MARK: - Syntax highlighting

/// A small, language-agnostic tokenizer. It colours strings, comments, numbers,
/// keywords and call sites well enough to make code legible without bundling a
/// full grammar for every language.
enum SyntaxHighlighter {
    private static let palette = (
        keyword: Color(red: 0.84, green: 0.49, blue: 0.86),
        string: Color(red: 0.56, green: 0.80, blue: 0.50),
        comment: Color(red: 0.45, green: 0.49, blue: 0.55),
        number: Color(red: 0.93, green: 0.66, blue: 0.40),
        function: Color(red: 0.40, green: 0.70, blue: 0.95),
        plain: Color.white.opacity(0.88)
    )

    private static let keywords: Set<String> = [
        "func", "function", "fn", "def", "lambda", "var", "let", "const", "val",
        "mut", "static", "final", "public", "private", "protected", "internal",
        "open", "fileprivate", "if", "else", "elif", "for", "while", "do", "switch",
        "case", "default", "match", "when", "break", "continue", "return", "yield",
        "guard", "where", "in", "of", "is", "as", "and", "or", "not", "try", "catch",
        "throw", "throws", "finally", "rescue", "ensure", "async", "await", "class",
        "struct", "enum", "protocol", "interface", "trait", "impl", "extension",
        "extends", "implements", "super", "self", "this", "new", "delete", "init",
        "deinit", "import", "from", "export", "package", "module", "use", "using",
        "require", "include", "namespace", "typedef", "type", "typeof", "instanceof",
        "void", "int", "float", "double", "bool", "boolean", "char", "string", "str",
        "true", "false", "nil", "null", "none", "None", "True", "False", "undefined",
        "with", "pass", "pub", "fn", "let", "loop", "go", "defer", "select", "chan",
        "map", "set", "list", "dict", "tuple", "print", "println", "echo"
    ]

    private static let hashCommentLanguages: Set<String> = [
        "python", "py", "ruby", "rb", "bash", "sh", "shell", "zsh", "fish",
        "yaml", "yml", "toml", "ini", "r", "perl", "pl", "makefile", "dockerfile"
    ]

    static func highlight(_ code: String, language: String) -> AttributedString {
        let hashComments = hashCommentLanguages.contains(language.lowercased())
        let chars = Array(code)
        var result = AttributedString()
        var i = 0

        func emit(_ text: String, _ color: Color) {
            var piece = AttributedString(text)
            piece.foregroundColor = color
            result.append(piece)
        }

        while i < chars.count {
            let c = chars[i]

            // Line comment: // ... or # ... (hash languages only).
            if c == "/" && i + 1 < chars.count && chars[i + 1] == "/" {
                let start = i
                while i < chars.count, chars[i] != "\n" { i += 1 }
                emit(String(chars[start..<i]), palette.comment)
                continue
            }
            if c == "#" && hashComments {
                let start = i
                while i < chars.count, chars[i] != "\n" { i += 1 }
                emit(String(chars[start..<i]), palette.comment)
                continue
            }

            // Block comment: /* ... */
            if c == "/" && i + 1 < chars.count && chars[i + 1] == "*" {
                let start = i
                i += 2
                while i + 1 < chars.count, !(chars[i] == "*" && chars[i + 1] == "/") { i += 1 }
                i = min(i + 2, chars.count)
                emit(String(chars[start..<i]), palette.comment)
                continue
            }

            // String literal: " ', or backtick.
            if c == "\"" || c == "'" || c == "`" {
                let quote = c
                let start = i
                i += 1
                while i < chars.count {
                    if chars[i] == "\\" { i = min(i + 2, chars.count); continue }
                    if chars[i] == quote { i += 1; break }
                    if chars[i] == "\n" && quote != "`" { break }
                    i += 1
                }
                emit(String(chars[start..<i]), palette.string)
                continue
            }

            // Number.
            if c.isNumber {
                let start = i
                while i < chars.count, chars[i].isNumber || chars[i] == "." || chars[i] == "_"
                    || "xXbBoOaAbBcCdDeEfF".contains(chars[i]) {
                    i += 1
                }
                emit(String(chars[start..<i]), palette.number)
                continue
            }

            // Identifier / keyword / function call.
            if c.isLetter || c == "_" || c == "$" {
                let start = i
                while i < chars.count, chars[i].isLetter || chars[i].isNumber || chars[i] == "_" || chars[i] == "$" {
                    i += 1
                }
                let word = String(chars[start..<i])
                if keywords.contains(word) {
                    emit(word, palette.keyword)
                } else if i < chars.count, chars[i] == "(" {
                    emit(word, palette.function)
                } else {
                    emit(word, palette.plain)
                }
                continue
            }

            emit(String(c), palette.plain)
            i += 1
        }

        return result
    }
}
