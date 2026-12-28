import SwiftUI
import WidgetKit

/// N5: the iPhone Home Screen widgets, matching Android's (A5). No network, no account, nothing from the household
/// plan. Each tap opens one of three fixed bundled pages in the app (WidgetData.page). None of them appears on the
/// Lock Screen, and none is offered for StandBy; the check-in count and the code word card hide when the phone is
/// locked (privacy redaction), as Android shows them only where the widget can't be on a lock screen.
@main
struct KeepWiseWidgets: WidgetBundle {
    var body: some Widget {
        ContactWidget()
        CheckInWidget()
        CodeWordWidget()
    }
}

struct LabelEntry: TimelineEntry {
    let date: Date
}

struct LabelProvider: TimelineProvider {
    func placeholder(in context: Context) -> LabelEntry { LabelEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (LabelEntry) -> Void) { completion(LabelEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<LabelEntry>) -> Void) {
        completion(Timeline(entries: [LabelEntry(date: Date())], policy: .never))
    }
}

struct CheckInEntry: TimelineEntry {
    let date: Date
    let days: Int
}

struct CheckInProvider: TimelineProvider {
    private func entry(at date: Date) -> CheckInEntry {
        let stored = WidgetData.load(from: WidgetData.shared)
        return CheckInEntry(date: date, days: WidgetData.daysUntil(stored.choice, now: date, lastReminder: stored.lastReminder))
    }

    func placeholder(in context: Context) -> CheckInEntry { CheckInEntry(date: Date(), days: -1) }
    func getSnapshot(in context: Context, completion: @escaping (CheckInEntry) -> Void) { completion(entry(at: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<CheckInEntry>) -> Void) {
        // Redrawn at midnight, when the count changes, and whenever the app changes the reminder.
        let now = Date()
        let midnight = Calendar.current.nextDate(after: now, matching: DateComponents(hour: 0, minute: 0), matchingPolicy: .nextTime)
            ?? now.addingTimeInterval(3600)
        completion(Timeline(entries: [entry(at: now)], policy: .after(midnight)))
    }
}

/// A widget that only names where it goes, with an icon.
struct LabelView: View {
    let title: String
    let symbol: String
    let widget: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image(systemName: symbol).font(.title2).accessibilityHidden(true)
            Spacer(minLength: 0)
            Text(title).font(.headline).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(title)
        .widgetURL(WidgetData.link(widget))
    }
}

/// The code word card: nothing at all while the phone is locked.
struct CodeWordView: View {
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        Group {
            if redaction.contains(.privacy) {
                Color.clear
            } else {
                LabelView(title: WidgetData.codeWordTitle, symbol: "lock", widget: WidgetData.codeWord).privacySensitive()
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

struct CheckInView: View {
    let entry: CheckInEntry
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        // The count only on an unlocked Home Screen; otherwise the label alone, as on Android.
        let showCount = entry.days >= 0 && !redaction.contains(.privacy)
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: "calendar").font(.title2).accessibilityHidden(true)
            Spacer(minLength: 0)
            if showCount {
                Text(String(entry.days)).font(.largeTitle.bold()).privacySensitive()
                Text(WidgetData.unit(entry.days)).font(.subheadline).privacySensitive()
            }
            Text(WidgetData.checkInTitle).font(.headline).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(showCount ? "\(WidgetData.checkInTitle), \(entry.days) \(WidgetData.unit(entry.days))" : WidgetData.checkInTitle)
        .widgetURL(WidgetData.link(WidgetData.checkIn))
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

struct ContactWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "uk.keepwise.app.widget.contact", provider: LabelProvider()) { _ in
            LabelView(title: WidgetData.contactTitle, symbol: "phone", widget: WidgetData.contact)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName(WidgetData.contactTitle)
        .supportedFamilies([.systemSmall])
        .disfavoredLocations([.standBy, .iPhoneWidgetsOnMac], for: [.systemSmall])
    }
}

struct CheckInWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetData.checkInKind, provider: CheckInProvider()) { entry in
            CheckInView(entry: entry)
        }
        .configurationDisplayName(WidgetData.checkInTitle)
        .supportedFamilies([.systemSmall])
        .disfavoredLocations([.standBy, .iPhoneWidgetsOnMac], for: [.systemSmall])
    }
}

struct CodeWordWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "uk.keepwise.app.widget.codeword", provider: LabelProvider()) { _ in
            CodeWordView()
        }
        .configurationDisplayName(WidgetData.codeWordTitle)
        // Home Screen only: no Lock Screen families, and not offered for StandBy.
        .supportedFamilies([.systemSmall])
        .disfavoredLocations([.standBy, .iPhoneWidgetsOnMac], for: [.systemSmall])
    }
}
