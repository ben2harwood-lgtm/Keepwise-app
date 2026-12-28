import XCTest

/// Apple's automated accessibility audit (performAccessibilityAudit, iOS 17+) on the app's own bundled screens:
/// Home, Who to contact, Home offline and the code word card lock. Light and dark, default text size and the largest
/// accessibility size. Runs on whichever iPhone or iPad simulator the scheme is given. Nothing here signs in or
/// unlocks: the lock screen is audited as it first appears.
///
/// Run: xcodebuild -project App.xcodeproj -scheme AppUITests -destination 'platform=iOS Simulator,name=<device>' test
final class AccessibilityAuditTests: XCTestCase {
    /// Findings that are listed rather than fixed, each with its reason. A finding is skipped when
    /// "<screen>|<audit type>|<element label>" matches the key (see matches). KW_AUDIT_LIST_ALL=1 (TEST_RUNNER_KW_AUDIT_LIST_ALL
    /// for xcodebuild) reports these too.
    static let listed: [(key: String, reason: String)] = [
        // The date above the greeting is plain text, not a control; the audit flags any element under 20 points tall.
        ("home|hitRegion|MONDAY", "date line: plain text, not a control"),
        ("home|hitRegion|TUESDAY", "date line"), ("home|hitRegion|WEDNESDAY", "date line"),
        ("home|hitRegion|THURSDAY", "date line"), ("home|hitRegion|FRIDAY", "date line"),
        ("home|hitRegion|SATURDAY", "date line"), ("home|hitRegion|SUNDAY", "date line"),
        ("offline|hitRegion|MONDAY", "date line"), ("offline|hitRegion|TUESDAY", "date line"),
        ("offline|hitRegion|WEDNESDAY", "date line"), ("offline|hitRegion|THURSDAY", "date line"),
        ("offline|hitRegion|FRIDAY", "date line"), ("offline|hitRegion|SATURDAY", "date line"),
        ("offline|hitRegion|SUNDAY", "date line"),
        // WebKit reports a link holding one line of text by that text's box; each tab is a 50-point-tall link
        // (app.css .tabs a { min-height: 50px; flex: 1 }), so the touch target itself is large enough.
        ("home|hitRegion|Home", "tab bar"), ("home|hitRegion|Check-in", "tab bar"),
        ("home|hitRegion|Learn", "tab bar"), ("home|hitRegion|Help", "tab bar"), ("home|hitRegion|Plan", "tab bar"),
        ("offline|hitRegion|Home", "tab bar"), ("offline|hitRegion|Check-in", "tab bar"),
        ("offline|hitRegion|Help", "tab bar"), ("offline|hitRegion|Plan", "tab bar"),
        // The code word card is one link the size of the card (at least 100 points tall); WebKit also reports its
        // title line inside it, by that line's own box.
        ("home|hitRegion|YOUR FAMILY CODE WORD CARD", "code word card title inside the card link"),
        ("offline|hitRegion|YOUR FAMILY CODE WORD CARD", "code word card title inside the card link"),
        // iPad, largest size only, with no element named: a drawn mark the audit reads as text. Removing the K logo
        // (aria-hidden, beside the word KeepWise) cleared it on the offline screen but not every time on Home; the
        // other drawn marks there are the urgent card's chevron and the code word dots, all aria-hidden on purpose.
        ("home|elementDetection|", "decorative mark read as text (iPad, largest size)"),
        ("offline|elementDetection|", "decorative mark read as text (iPad, largest size)"),
        // The 999 badge is drawn by CSS beside the band's words, and VoiceOver reads the band as "If a child is in
        // immediate danger, call 999 now. Emergency services". The emergency page and its 999-first order stay as
        // they are; listed for Ben.
        ("emergency|elementDetection|", "999 badge on the emergency band"),
    ]
    static let listAll = ProcessInfo.processInfo.environment["KW_AUDIT_LIST_ALL"] != nil

    override func setUp() {
        continueAfterFailure = true
    }

    override func tearDown() {
        XCUIDevice.shared.appearance = .light
    }

    func testDefaultTextSize() throws {
        try auditEveryScreen(size: nil)
    }

    func testLargestAccessibilityTextSize() throws {
        try auditEveryScreen(size: "UICTContentSizeCategoryAccessibilityXXXL")
    }

    private func auditEveryScreen(size: String?) throws {
        let sizeName = size == nil ? "default" : "AX5"
        var found: [String] = []
        for offline in [false, true] {
            let app = XCUIApplication()
            if let size { app.launchArguments += ["-UIPreferredContentSizeCategoryName", size] }
            if offline { app.launchArguments += ["-KWUITestOffline"] }
            app.launch()
            for appearance in [XCUIDevice.Appearance.light, .dark] {
                XCUIDevice.shared.appearance = appearance
                let look = appearance == .dark ? "dark" : "light"
                if offline {
                    try audit(app, "offline", shows: "You're offline", into: &found, "\(sizeName) \(look)")
                    continue
                }
                app.open(URL(string: "keepwise://widget/contact")!)
                try audit(app, "emergency", shows: "Who to contact", into: &found, "\(sizeName) \(look)")
                app.open(URL(string: "keepwise://widget/codeword")!)
                try audit(app, "lock", shows: "Unlock", into: &found, "\(sizeName) \(look)")
                // Home: the lock page's own back link is not used (it needs the device unlock); relaunch instead.
                app.terminate()
                app.launch()
                try audit(app, "home", shows: "Something happening now?", into: &found, "\(sizeName) \(look)")
            }
            app.terminate()
        }
        let report = found.joined(separator: "\n")
        print("ACCESSIBILITY AUDIT \(sizeName): \(found.count) findings\n\(report)")
        let attachment = XCTAttachment(string: report)
        attachment.name = "Accessibility audit \(sizeName)"
        attachment.lifetime = .keepAlways
        add(attachment)
        XCTAssertEqual(found.count, 0, "Accessibility audit findings (\(sizeName)):\n\(report)")
    }

    private func audit(_ app: XCUIApplication, _ screen: String, shows text: String, into found: inout [String],
                       _ variant: String) throws {
        let page = app.webViews.firstMatch
        let marker = page.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
        XCTAssertTrue(marker.waitForExistence(timeout: 20), "\(screen) did not show \"\(text)\"")
        // Let the page settle (fonts, the text size probe) before auditing.
        Thread.sleep(forTimeInterval: 1)
        // The audit looks at what is on screen, so the page is audited a screenful at a time, top to bottom.
        var seen = Set<String>()
        var last = Data()
        var unchanged = 0
        for part in 1...20 {
            let picture = app.screenshot()
            // The end of the page: two swipes in a row that move nothing.
            if picture.pngRepresentation == last { unchanged += 1; if unchanged == 2 { break } } else { unchanged = 0 }
            last = picture.pngRepresentation
            if unchanged == 0 {
                let shot = XCTAttachment(screenshot: picture)
                shot.name = "\(screen) \(variant) \(part)"
                shot.lifetime = .keepAlways
                add(shot)
                var issues: [String] = []
                try app.performAccessibilityAudit { issue in
                    let key = "\(screen)|\(Self.name(issue.auditType))|\(issue.element?.label ?? "")"
                    if !Self.listAll, Self.listed.contains(where: { Self.matches(key, $0.key) }) { return true }
                    if seen.insert(key).inserted {
                        let frame = issue.element.map { "\($0.frame)" } ?? "-"
                        issues.append("\(variant) \(key) | \(issue.compactDescription) | \(frame)")
                    }
                    return true
                }
                found += issues
            }
            page.swipeUp()
            Thread.sleep(forTimeInterval: 0.5)
        }
    }

    /// A key ending in "|" (no label) matches only a finding with no label; any other key matches by prefix.
    private static func matches(_ key: String, _ listedKey: String) -> Bool {
        listedKey.hasSuffix("|") ? key == listedKey : key.hasPrefix(listedKey)
    }

    private static func name(_ type: XCUIAccessibilityAuditType) -> String {
        switch type {
        case .contrast: return "contrast"
        case .elementDetection: return "elementDetection"
        case .hitRegion: return "hitRegion"
        case .sufficientElementDescription: return "sufficientElementDescription"
        case .dynamicType: return "dynamicType"
        case .textClipped: return "textClipped"
        case .trait: return "trait"
        default: return "other(\(type.rawValue))"
        }
    }
}
