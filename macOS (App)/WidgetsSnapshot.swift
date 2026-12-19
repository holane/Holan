//
//  WidgetsSnapshot.swift
//  macOS (App)
//
//  `Holane --snapshot [file.png]` saves a PNG of the desktop widgets, to
//  check their rendering without the desktop. Rows: this Mac's real data,
//  an empty calendar, sample data, and sample data in monochrome. In the
//  sandboxed build the PNG can only be written inside the app's container.
//

import AppKit
import SwiftUI
import WidgetKit

enum WidgetsSnapshot {
    static func run() {
        let view = VStack(alignment: .leading, spacing: 20) {
            row(events: liveEvents(), battery: liveBattery())
            row(events: Sample.emptyEventsEntry(), battery: Sample.battery)
            row(events: Sample.eventsEntry(), battery: Sample.battery)
            // Monochrome, as when macOS desaturates the widgets.
            row(events: Sample.eventsEntry(), battery: Sample.battery)
                .environment(\.widgetRenderingMode, .vibrant)
        }
        .padding(30)
        .background(Color.black)
        write(view)
    }

    private static func row(events: EventsEntry, battery: BatteryEntry) -> some View {
        HStack(spacing: 20) {
            WidgetPreviewFrame(family: .systemSmall) { NextEventView(entry: events) }
            WidgetPreviewFrame(family: .systemSmall) { DateCardView(entry: events) }
            WidgetPreviewFrame(family: .systemSmall) { BatteryCardView(entry: battery) }
        }
    }

    private static func write(_ view: some View) {
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        guard let cg = renderer.cgImage,
              let png = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:]) else {
            print("snapshot: rendering failed")
            return
        }
        let args = CommandLine.arguments
        let url: URL
        if let i = args.firstIndex(of: "--snapshot"), i + 1 < args.count {
            url = URL(fileURLWithPath: args[i + 1])
        } else {
            url = FileManager.default.temporaryDirectory.appendingPathComponent("widgets-snapshot.png")
        }
        do {
            try png.write(to: url)
            print(url.path)
        } catch {
            print("snapshot: \(error)")
        }
    }

    /// Same sources as the widget extension.
    private static func liveEvents() -> EventsEntry {
        let (events, authorized) = CalendarSource.events()
        return EventsEntry(date: .now, events: events, authorized: authorized)
    }

    private static func liveBattery() -> BatteryEntry {
        let name = SharedStore.load().deviceName
        return BatteryEntry(date: .now, battery: Battery.read(), deviceName: name.isEmpty ? DeviceInfo.name() : name)
    }
}
