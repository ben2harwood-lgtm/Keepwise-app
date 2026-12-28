import XCTest
@testable import App

/// N5: the iPhone widgets hold only the reminder choice and its last date, open only three fixed pages, and count
/// to the same reminder as the app home (www/logic.js) and the Android widget (WidgetData.java).
final class WidgetDataTests: XCTestCase {
    var london: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/London")!
        return calendar
    }

    func date(_ text: String) -> Date {
        let parser = ISO8601DateFormatter()
        parser.timeZone = TimeZone(identifier: "Europe/London")
        parser.formatOptions = [.withFullDate, .withTime, .withColonSeparatorInTime, .withDashSeparatorInDate]
        return parser.date(from: text)!
    }

    func testTapsOpenOnlyTheThreeFixedPages() {
        XCTAssertEqual(WidgetData.page(WidgetData.contact), "emergency.html")
        XCTAssertEqual(WidgetData.page(WidgetData.checkIn), "check-in.html")
        XCTAssertEqual(WidgetData.page(WidgetData.codeWord), "lock.html#card")
        XCTAssertNil(WidgetData.page("household"))
        for name in [WidgetData.contact, WidgetData.checkIn, WidgetData.codeWord] {
            XCTAssertEqual(WidgetData.widget(from: WidgetData.link(name)!), name)
        }
        for text in ["keepwise://widget/household", "keepwise://widget/contact?page=x", "keepwise://widget/contact#x",
                     "keepwise://widget/contact/more", "keepwise://check", "https://keepwise.uk/widget/contact",
                     "keepwise://other/contact", "keepwise://widget/"] {
            XCTAssertNil(WidgetData.widget(from: URL(string: text)!), text)
        }
    }

    func testOnlyTheCheckedValuesAreKept() {
        XCTAssertEqual(WidgetData.checkIn(["checkIn": "off"])?.choice, "off")
        XCTAssertEqual(WidgetData.checkIn(["checkIn": "monthly", "until": 1_800_000_000_000])?.until, 1_800_000_000_000)
        XCTAssertNil(WidgetData.checkIn(["checkIn": "off", "until": 1]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "monthly"]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "monthly", "until": 1.5]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "monthly", "until": -1]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "monthly", "until": true]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "weekly", "until": 1]))
        XCTAssertNil(WidgetData.checkIn(["checkIn": "monthly", "until": 1, "name": "x"]))
        XCTAssertNil(WidgetData.checkIn([:]))
    }

    func testStoredValuesReadBackSafely() {
        let defaults = UserDefaults(suiteName: "widget-data-tests")!
        defaults.removePersistentDomain(forName: "widget-data-tests")
        XCTAssertEqual(WidgetData.load(from: defaults).choice, "off")
        WidgetData.save("quarterly", until: 1_800_000_000_000, to: defaults)
        XCTAssertEqual(WidgetData.load(from: defaults).choice, "quarterly")
        XCTAssertEqual(WidgetData.load(from: defaults).lastReminder, Date(timeIntervalSince1970: 1_800_000_000))
        WidgetData.save("off", until: nil, to: defaults)
        XCTAssertNil(WidgetData.load(from: defaults).lastReminder)
        defaults.set(42, forKey: "kw.widget.checkIn")
        XCTAssertEqual(WidgetData.load(from: defaults).choice, "off")
    }

    func testCountsToTheSameReminderAsTheHome() {
        let now = date("2026-12-28T12:00:00")
        let later = date("2027-12-01T18:00:00")
        // 6pm on the 1st; quarterly only in January, April, July and October.
        XCTAssertEqual(WidgetData.daysUntil("monthly", now: now, lastReminder: later, calendar: london), 4)
        XCTAssertEqual(WidgetData.daysUntil("quarterly", now: date("2027-01-02T09:00:00"), lastReminder: later, calendar: london), 89)
        XCTAssertEqual(WidgetData.daysUntil("monthly", now: date("2027-02-01T17:00:00"), lastReminder: later, calendar: london), 0)
        XCTAssertEqual(WidgetData.daysUntil("monthly", now: date("2027-02-01T18:00:00"), lastReminder: later, calendar: london), 28)
        // No count when off, with no schedule known, or past the last scheduled reminder.
        XCTAssertEqual(WidgetData.daysUntil("off", now: now, lastReminder: later, calendar: london), -1)
        XCTAssertEqual(WidgetData.daysUntil("monthly", now: now, lastReminder: nil, calendar: london), -1)
        XCTAssertEqual(WidgetData.daysUntil("monthly", now: now, lastReminder: date("2026-12-31T00:00:00"), calendar: london), -1)
        XCTAssertEqual(WidgetData.unit(1), "day")
        XCTAssertEqual(WidgetData.unit(4), "days")
    }

    func testRedrawsJustAfterTheReminderWhenThatComesBeforeMidnight() {
        let defaults = UserDefaults(suiteName: "widget-refresh-tests")!
        defaults.removePersistentDomain(forName: "widget-refresh-tests")
        WidgetData.save("monthly", until: 1_900_000_000_000, to: defaults)
        // 1 February, 5pm: the reminder at 6pm comes before midnight.
        XCTAssertEqual(WidgetData.nextRefresh(now: date("2027-02-01T17:00:00"), calendar: london, defaults: defaults),
                       date("2027-02-01T18:00:01"))
        // Any other day: midnight.
        XCTAssertEqual(WidgetData.nextRefresh(now: date("2027-02-10T17:00:00"), calendar: london, defaults: defaults),
                       date("2027-02-11T00:00:00"))
        WidgetData.save("off", until: nil, to: defaults)
        XCTAssertEqual(WidgetData.nextRefresh(now: date("2027-02-01T17:00:00"), calendar: london, defaults: defaults),
                       date("2027-02-02T00:00:00"))
    }

    func testKeepWiseLinksOpenOnlyTheThreeWidgetsAndTheWakeOnlyWithTheCheckerOn() {
        for live in [false, true] {
            XCTAssertEqual(KeepWiseLink.route(URL(string: "keepwise://widget/contact")!, checkerLive: live), .widget("contact"))
            XCTAssertEqual(KeepWiseLink.route(URL(string: "keepwise://widget/checkin")!, checkerLive: live), .widget("checkin"))
            XCTAssertEqual(KeepWiseLink.route(URL(string: "keepwise://widget/codeword")!, checkerLive: live), .widget("codeword"))
            for other in ["keepwise://widget/household", "keepwise://widget/contact?x=1", "keepwise://plan",
                          "keepwise://check?x=1", "KEEPWISE://widget/lock"] {
                XCTAssertEqual(KeepWiseLink.route(URL(string: other)!, checkerLive: live), .ignore, other)
            }
            XCTAssertNil(KeepWiseLink.route(URL(string: "https://keepwise.uk/widget/contact")!, checkerLive: live))
        }
        // The share extension's wake-up is refused while the checker is off.
        XCTAssertEqual(KeepWiseLink.route(SharedInbox.wakeURL, checkerLive: false), .ignore)
        XCTAssertEqual(KeepWiseLink.route(SharedInbox.wakeURL, checkerLive: true), .wake)
    }

    func testTheAndroidWidgetsWords() {
        XCTAssertEqual(WidgetData.contactTitle, "Who to contact")
        XCTAssertEqual(WidgetData.checkInTitle, "Next family check-in")
        XCTAssertEqual(WidgetData.codeWordTitle, "Your family code word card")
    }

    func testAnAccountChangeKeepsOnlyEmergencyHelp() {
        XCTAssertEqual(WidgetData.keptOnAccountChange("emergency.html"), "emergency.html")
        XCTAssertNil(WidgetData.keptOnAccountChange("check-in.html"))
        XCTAssertNil(WidgetData.keptOnAccountChange("lock.html#card"))
        XCTAssertNil(WidgetData.keptOnAccountChange(nil))
        XCTAssertEqual(WidgetData.keptOnAccountChange(WidgetData.page(WidgetData.contact)), "emergency.html")
    }
}
