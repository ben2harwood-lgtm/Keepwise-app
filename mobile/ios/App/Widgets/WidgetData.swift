import Foundation

/// N5 iPhone widgets (A5 on Android): what they may hold and where a tap goes. Shared by the app and the Widgets
/// extension, and unit-tested in AppTests. Mirrors android/.../WidgetData.java.
///
/// The widgets hold one value: the check-in reminder choice the app home already keeps on this phone ("off",
/// "monthly" or "quarterly"), and when the last reminder actually scheduled is due. No names, no numbers, no code
/// word, nothing from the household plan. They live in the App Group the share extension already uses.
enum WidgetData {
    static let appGroup = "group.uk.keepwise.app"
    static let off = "off"
    static let key = "checkIn"
    static let untilKey = "until"
    private static let storedChoice = "kw.widget.checkIn"
    private static let storedUntil = "kw.widget.until"

    static let contact = "contact"
    static let checkIn = "checkin"
    static let codeWord = "codeword"

    /// The Android widgets' approved words (res/values/strings.xml), unchanged.
    static let contactTitle = "Who to contact"
    static let checkInTitle = "Next family check-in"
    static let codeWordTitle = "Your family code word card"
    static let day = "day"
    static let days = "days"

    /// The widget kinds WidgetKit knows them by.
    static let checkInKind = "uk.keepwise.app.widget.checkin"

    /// Q02 J01-1: what a widget tap still waiting keeps on an account change: only Who to contact (emergency help).
    static func keptOnAccountChange(_ page: String?) -> String? {
        page == Self.page(contact) ? page : nil
    }

    /// The bundled page each widget opens. Fixed here; nothing in the tap chooses a page. Unknown: nil.
    /// Who to contact opens the app's own offline emergency screen; numbers there open the phone's dialer to confirm,
    /// so nothing is ever dialled from the widget. The code word card shows only after the device unlock (A3).
    static func page(_ widget: String) -> String? {
        switch widget {
        case contact: return "emergency.html"
        case checkIn: return "check-in.html"
        case codeWord: return "lock.html#card"
        default: return nil
        }
    }

    /// The tap: keepwise://widget/<name>. Only the three names; the app reads nothing else from it.
    static func link(_ widget: String) -> URL? {
        guard page(widget) != nil else { return nil }
        return URL(string: "keepwise://widget/" + widget)
    }

    /// The widget a tap came from, or nil if the URL isn't exactly one of the three links.
    static func widget(from url: URL) -> String? {
        guard url.scheme?.lowercased() == "keepwise", url.host?.lowercased() == "widget", url.query == nil,
              url.fragment == nil, url.user == nil, url.port == nil else { return nil }
        let parts = url.path.split(separator: "/", omittingEmptySubsequences: false)
        guard parts.count == 2, parts[0].isEmpty else { return nil }
        let name = String(parts[1])
        return page(name) != nil ? name : nil
    }

    private static func isChoice(_ value: Any?) -> Bool {
        guard let value = value as? String else { return false }
        return value == off || value == "monthly" || value == "quarterly"
    }

    /// J09-8: the last scheduled reminder's time in ms, or nil unless it is a positive whole number.
    static func lastReminder(_ until: Any?) -> Double? {
        guard let number = until as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
        let value = number.doubleValue
        return value > 0 && value == value.rounded() && value < 1e15 ? value : nil
    }

    /// Widgets.update: { checkIn: "off" }, or { checkIn: "monthly" or "quarterly", until: when the last reminder
    /// actually scheduled is due }. Exactly those keys. Anything else: nil.
    static func checkIn(_ data: [String: Any]) -> (choice: String, until: Double?)? {
        guard isChoice(data[key]), let choice = data[key] as? String else { return nil }
        if choice == off { return data.count == 1 ? (off, nil) : nil }
        guard data.count == 2, let until = lastReminder(data[untilKey]) else { return nil }
        return (choice, until)
    }

    static var shared: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static func save(_ choice: String, until: Double?, to defaults: UserDefaults?) {
        guard let defaults else { return }
        let stored = isChoice(choice) ? choice : off
        defaults.set(stored, forKey: storedChoice)
        if stored == off || until == nil { defaults.removeObject(forKey: storedUntil) } else { defaults.set(until, forKey: storedUntil) }
    }

    /// What was stored, read back. Anything unexpected counts as off.
    static func load(from defaults: UserDefaults?) -> (choice: String, lastReminder: Date?) {
        let raw = defaults?.object(forKey: storedChoice)
        let choice = isChoice(raw) ? raw as! String : off
        let until = lastReminder(defaults?.object(forKey: storedUntil)).map { Date(timeIntervalSince1970: $0 / 1000) }
        return (choice, choice == off ? nil : until)
    }

    /// The next reminder: 6pm on the 1st of the month; quarterly only in January, April, July and October. The same
    /// dates as www/logic.js reminderDates and WidgetData.java.
    static func nextDue(_ choice: String, now: Date, calendar: Calendar = .current) -> Date? {
        let step = choice == "monthly" ? 1 : choice == "quarterly" ? 3 : 0
        guard step > 0 else { return nil }
        var parts = calendar.dateComponents([.year, .month], from: now)
        parts.day = 1
        parts.hour = 18
        guard var due = calendar.date(from: parts) else { return nil }
        if due <= now, let next = calendar.date(byAdding: .month, value: 1, to: due) { due = next }
        while step == 3, (calendar.component(.month, from: due) - 1) % 3 != 0 {
            guard let next = calendar.date(byAdding: .month, value: 1, to: due) else { return nil }
            due = next
        }
        return due
    }

    /// J09-8: calendar days until the next check-in reminder, only while that reminder is one actually scheduled;
    /// otherwise -1 (no count).
    static func daysUntil(_ choice: String, now: Date, lastReminder: Date?, calendar: Calendar = .current) -> Int {
        guard let due = nextDue(choice, now: now, calendar: calendar), let lastReminder, due <= lastReminder else { return -1 }
        let from = calendar.startOfDay(for: now)
        let to = calendar.startOfDay(for: due)
        return calendar.dateComponents([.day], from: from, to: to).day ?? -1
    }

    /// When the check-in widget redraws next: midnight, or just after the next reminder if that comes first.
    static func nextRefresh(now: Date, calendar: Calendar = .current, defaults: UserDefaults? = shared) -> Date {
        let midnight = calendar.nextDate(after: now, matching: DateComponents(hour: 0, minute: 0), matchingPolicy: .nextTime)
            ?? now.addingTimeInterval(3600)
        let stored = load(from: defaults)
        guard let due = nextDue(stored.choice, now: now, calendar: calendar)?.addingTimeInterval(1) else { return midnight }
        return min(midnight, due)
    }

    /// "3 days", "1 day": the Android widget's unit words.
    static func unit(_ count: Int) -> String { count == 1 ? day : days }
}
