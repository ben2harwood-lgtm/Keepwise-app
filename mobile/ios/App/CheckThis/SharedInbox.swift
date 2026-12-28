import Foundation
import ImageIO
import CoreGraphics
import UIKit

/// Where shares wait between the extension and the app: the app group's Caches folder.
enum ShareStore {
    /// Tests point this at a temporary folder (an unsigned test build has no app group).
    static var directoryOverride: URL?

    static var directory: URL? {
        if let directoryOverride {
            try? FileManager.default.createDirectory(at: directoryOverride, withIntermediateDirectories: true)
            return directoryOverride
        }
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: SharedInbox.group) else { return nil }
        let caches = container.appendingPathComponent("Library/Caches", isDirectory: true)
        try? FileManager.default.createDirectory(at: caches, withIntermediateDirectories: true)
        return caches
    }
}

/// Q02 J01-12: elapsed time for share deadlines, so moving the phone's clock can't revive an old share. The clock
/// runs from boot and keeps counting while the phone sleeps (CLOCK_MONOTONIC on iOS), and a stamp is only compared
/// with one from the same boot (kern.bootsessionuuid). From another boot, or unreadable: no age, so not fresh.
enum ShareClock {
    static func now() -> Date { Date(timeIntervalSinceReferenceDate: seconds()) }

    static func seconds() -> Double { Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000_000 }

    static let boot: String? = {
        var size = 0
        guard sysctlbyname("kern.bootsessionuuid", nil, &size, nil, 0) == 0, size > 1 else { return nil }
        var bytes = [CChar](repeating: 0, count: size)
        guard sysctlbyname("kern.bootsessionuuid", &bytes, &size, nil, 0) == 0 else { return nil }
        let id = String(cString: bytes)
        return id.isEmpty ? nil : id
    }()

    /// Seconds since a stamp taken by stamp(); nil if it is from another boot, unreadable or in the future.
    static func elapsed(boot stampBoot: String?, at: Double?) -> TimeInterval? {
        guard let boot, let stampBoot, stampBoot == boot, let at else { return nil }
        let elapsed = seconds() - at
        return elapsed >= 0 ? elapsed : nil
    }
}

/// Q02 J01-9: one request at a time across the app and the extension. A file lock (flock) in the app group is held
/// around starting a request (clearing what an earlier one left, then recording the new owner) and around checking
/// ownership and saving a result, so a slower, older extension can never overwrite or discard a newer request's
/// result. Held only for a few file operations, never across a wait. Re-entrant within one process. No lock (the
/// folder or file can't be opened): nil, and the caller treats that as a failure.
enum ShareLock {
    private static let local = NSRecursiveLock()
    private static var depth = 0
    private static var fd: Int32 = -1

    static func run<T>(_ body: () -> T) -> T? {
        local.lock()
        defer { local.unlock() }
        if depth == 0 {
            guard let url = ShareStore.directory?.appendingPathComponent("share.lock") else { return nil }
            let opened = open(url.path, O_RDWR | O_CREAT | O_CLOEXEC, 0o600)
            guard opened >= 0 else { return nil }
            guard flock(opened, LOCK_EX) == 0 else { close(opened); return nil }
            fd = opened
        }
        depth += 1
        defer {
            depth -= 1
            if depth == 0 {
                flock(fd, LOCK_UN)
                close(fd)
                fd = -1
            }
        }
        return body()
    }
}

/// Q02 J01-10: the words of a share. Message text and web links are collected separately from every item, so a
/// message is never lost because its link came too (or the other way round). Exact repeats go, and so does a link
/// already written in the message; then the usual length limit applies (SharedInbox.clean when it is saved).
enum ShareText {
    static func combine(texts: [String], links: [String]) -> String {
        var seen = Set<String>()
        var parts: [String] = []
        for text in texts {
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty, seen.insert(trimmed).inserted { parts.append(trimmed) }
        }
        for link in links {
            let trimmed = link.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty, !parts.contains(where: { $0.contains(trimmed) }), seen.insert(trimmed).inserted else { continue }
            parts.append(trimmed)
        }
        return parts.joined(separator: "\n")
    }
}

/// The hand-over point between the share extension and the app. Built into both targets.
/// One small file in the app group's Caches folder: capped at 4,000 UTF-16 units before it is written,
/// excluded from backups, readable only while the phone is unlocked, read once, and dropped after
/// 10 minutes (also on every app launch), so shared text never sits around.
enum SharedInbox {
    static let wakeURL = URL(string: "keepwise://check")!

    static func isWakeURL(_ url: URL) -> Bool {
        url.absoluteString == wakeURL.absoluteString
    }

    static let group = "group.uk.keepwise.app"
    static let maxShare = 4000
    static let maxAge: TimeInterval = 10 * 60

    private static var fileURL: URL? { ShareStore.directory?.appendingPathComponent("share-inbox.json") }

    /// True when the text is longer than the agreed length, so the checker is told it was cut.
    static func isCut(_ text: String) -> Bool {
        text.replacingOccurrences(of: "\u{0}", with: "").trimmingCharacters(in: .whitespacesAndNewlines).utf16.count > maxShare
    }

    /// Cuts to the agreed length without splitting an emoji, and drops nulls.
    static func clean(_ text: String) -> String? {
        var clean = text.replacingOccurrences(of: "\u{0}", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.utf16.count > maxShare {
            var units = Array(clean.utf16.prefix(maxShare))
            if let last = units.last, UTF16.isLeadSurrogate(last) { units.removeLast() }
            clean = String(decoding: units, as: UTF16.self)
        }
        return clean.isEmpty ? nil : clean
    }

    /// Saves the text for the app; false if it couldn't be saved. Replaces any picture still waiting.
    @discardableResult
    static func put(_ text: String, request: String) -> Bool {
        guard let clean = clean(text), var url = fileURL else { return false }
        var record: [String: Any] = ["text": clean, "cut": isCut(text), "request": request, "at": Date().timeIntervalSince1970,
                                     "elapsedAt": ShareClock.seconds()]
        if let boot = ShareClock.boot { record["boot"] = boot }
        guard let data = try? JSONSerialization.data(withJSONObject: record) else { return false }
        SharedImageInbox.discard()
        do {
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
            return true
        } catch {
            try? FileManager.default.removeItem(at: url)
            return false
        }
    }

    static func discard() {
        if let url = fileURL { try? FileManager.default.removeItem(at: url) }
    }

    /// The waiting text, if fresh. Claims the file first (renames it), so a newer share written meanwhile is never
    /// deleted by mistake, then always deletes the claimed copy.
    static func take() -> (text: String, cut: Bool, request: String)? {
        guard let url = fileURL, let claimed = claim(url) else { return nil }
        defer { try? FileManager.default.removeItem(at: claimed) }
        guard let data = try? Data(contentsOf: claimed),
              let record = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let text = record["text"] as? String,
              let at = record["at"] as? Double,
              // J01-12: never dated in the future, and fresh by elapsed time, not by the phone's clock.
              Date().timeIntervalSince1970 >= at,
              let elapsed = ShareClock.elapsed(boot: record["boot"] as? String, at: record["elapsedAt"] as? Double),
              elapsed <= maxAge,
              let request = record["request"] as? String,
              let clean = clean(text) else { return nil }
        return (clean, (record["cut"] as? Bool) ?? false, request)
    }

    /// Removes a stale item without opening it. Claims it first, so a fresh share the extension writes at the same
    /// moment is never deleted on the old file's timestamp; a fresh claimed item is put back unless a newer one
    /// arrived meanwhile.
    static func dropIfStale() {
        guard let url = fileURL else { return }
        dropIfStale(url)
    }

    static let claimedPrefix = "claimed-"

    /// Moves the item aside under a unique name; nil if there is none. The extension only ever writes the
    /// original name, so whatever it writes after this is left alone.
    static func claim(_ url: URL) -> URL? {
        let claimed = url.deletingLastPathComponent()
            .appendingPathComponent(claimedPrefix + UUID().uuidString + "-" + url.lastPathComponent)
        return (try? FileManager.default.moveItem(at: url, to: claimed)) != nil ? claimed : nil
    }

    static func isFresh(_ url: URL) -> Bool {
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
              let modified = attrs[.modificationDate] as? Date else { return false }
        // J01-12: a file dated in the future (the clock was moved back) is never fresh.
        let age = Date().timeIntervalSince(modified)
        return age >= 0 && age <= maxAge
    }

    static func dropIfStale(_ url: URL) {
        // Leftovers from a crash between claiming and deleting.
        let dir = url.deletingLastPathComponent()
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        for file in files where file.lastPathComponent.hasPrefix(claimedPrefix) && file.lastPathComponent.hasSuffix("-" + url.lastPathComponent) {
            try? FileManager.default.removeItem(at: file)
        }
        guard FileManager.default.fileExists(atPath: url.path), !isFresh(url), let claimed = claim(url) else { return }
        // moveItem never overwrites: if a newer share landed meanwhile, it wins and the claimed copy goes.
        if isFresh(claimed), (try? FileManager.default.moveItem(at: claimed, to: url)) != nil { return }
        try? FileManager.default.removeItem(at: claimed)
    }
}

/// The newest share request. The extension starts one (a fresh id) before it reads anything, and saves its result
/// only while it is still the newest; the app cancels any picture it is still waiting to deliver whenever a newer
/// request has started, even one that then failed. So a failed share can never let an earlier picture through.
enum ShareRequest {
    private static var fileURL: URL? { ShareStore.directory?.appendingPathComponent("share-request") }
    private static var ownerURL: URL? { ShareStore.directory?.appendingPathComponent("share-owner") }

    /// Split View can leave the app polling throughout a failed share. Change the owner in place first:
    /// an existing file can still be truncated when the directory forbids both atomic replacement and
    /// removal of the request marker. An incomplete owner or a mismatch authorises neither request.
    /// J01-9: under the share lock, so it clears what an earlier request left and takes ownership in one step.
    @discardableResult
    static func begin() -> String {
        let id = UUID().uuidString
        ShareLock.run {
            SharedImageInbox.discard()
            SharedInbox.discard()
            guard var url = fileURL, let owner = ownerURL else { return }
            do {
                try Data(id.utf8).write(to: owner)
                // J01-12: when it started, by the phone's clock and by elapsed time since boot.
                let record = "\(id)\n\(Date().timeIntervalSince1970)\n\(ShareClock.boot ?? "-")\n\(ShareClock.seconds())"
                guard let data = record.data(using: .utf8) else { throw CocoaError(.fileWriteUnknown) }
                try data.write(to: url, options: [.atomic])
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try? url.setResourceValues(values)
            } catch {
                try? FileManager.default.removeItem(at: url)
            }
        }
        return id
    }

    /// The newest request: its id, when it started (before the extension read anything) by the phone's clock, and
    /// how long ago that was by elapsed time (J01-12).
    static func current() -> (id: String, at: Date, elapsed: TimeInterval)? { ShareLock.run { read() } ?? nil }

    /// J01-9: an owner marker that can't be rewritten could never be replaced by a newer request, so it authorises
    /// nothing: a failed replacement never leaves an older request (and its delivery) current. J01-12: a request
    /// from another boot, or dated in the future, isn't current either.
    private static func read() -> (id: String, at: Date, elapsed: TimeInterval)? {
        guard let url = fileURL, let owner = ownerURL, FileManager.default.isWritableFile(atPath: owner.path) else { return nil }
        do {
            let text = try String(contentsOf: url, encoding: .utf8)
            let parts = text.split(separator: "\n")
            guard parts.count == 4, let seconds = Double(parts[1]), seconds <= Date().timeIntervalSince1970,
                  let elapsed = ShareClock.elapsed(boot: String(parts[2]), at: Double(parts[3])),
                  try String(contentsOf: owner, encoding: .utf8) == String(parts[0]) else { return nil }
            return (String(parts[0]), Date(timeIntervalSince1970: seconds), elapsed)
        } catch {
            return nil
        }
    }

    static func isCurrent(_ id: String) -> Bool { current()?.id == id }

    /// When the newest request started, if any.
    static func startedAt() -> Date? { current()?.at }

    /// J01-9: saves a result only while its request is still the newest, checked and written under the share lock,
    /// so a newer request can't start in between. False if it isn't the newest, or it couldn't be saved.
    static func publish(_ request: String, _ save: () -> Bool) -> Bool {
        ShareLock.run { read()?.id == request && save() } ?? false
    }
}

/// A shared screenshot waiting for the app: one JPEG in the app group's Caches folder, shrunk on the phone to a
/// longest side of 2,000 px and at most 4 MB, excluded from backups, file protection on, read once. A picture older
/// than 10 minutes is never handed over, and is deleted the next time KeepWise starts or comes forward.
/// The app hands it to the checker page in memory (agreed with Team 5), never in a URL.
enum SharedImageInbox {
    static let maxSide: CGFloat = 2000
    static let maxBytes = 4 * 1024 * 1024
    static let quality: CGFloat = 0.85
    /// A picture must be picked up within this time of being shared (the extension opens the app straight away).
    static let maxAge: TimeInterval = 2 * 60
    private static let name = "share-image.jpg"

    private static var fileURL: URL? { ShareStore.directory?.appendingPathComponent(name) }

    /// Reads only what the thumbnail needs and never caches the full decoded image, so big photos fit in the
    /// extension's memory. Turns camera photos upright (EXIF orientation).
    static func shrink(_ source: CGImageSource) -> Data? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSide,
            kCGImageSourceShouldCache: false,
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        return encode(image)
    }

    static func shrink(url: URL) -> Data? {
        guard let source = CGImageSourceCreateWithURL(url as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        return shrink(source)
    }

    static func shrink(data: Data) -> Data? {
        guard let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        return shrink(source)
    }

    /// Some apps (the screenshot editor) hand over a UIImage. Draw it straight to the small size, which also turns
    /// it upright, instead of re-encoding the full picture. Sized in pixels (points × scale), so a Retina
    /// screenshot keeps its small text for the checker's OCR.
    static func shrink(image: UIImage) -> Data? {
        let size = CGSize(width: image.size.width * image.scale, height: image.size.height * image.scale)
        let longest = max(size.width, size.height)
        guard longest > 0 else { return nil }
        let scale = min(1, maxSide / longest)
        let target = CGSize(width: max(1, (size.width * scale).rounded()), height: max(1, (size.height * scale).rounded()))
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        let drawn = UIGraphicsImageRenderer(size: target, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: target))  // renderer scale is 1, so points here are pixels
        }
        guard let cgImage = drawn.cgImage else { return nil }
        return encode(cgImage)
    }

    /// JPEG at the agreed quality; nil if empty or over 4 MB.
    static func encode(_ image: CGImage) -> Data? {
        let data = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(data, "public.jpeg" as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
        guard CGImageDestinationFinalize(dest), data.length > 0, data.length <= maxBytes else { return nil }
        return data as Data
    }

    /// Saves the picture for the app; false if it couldn't be saved. Replaces any text still waiting.
    /// The saved file starts with the request id that produced it, so the app can tell whose picture it is.
    private static let header = "KWREQ1:"

    @discardableResult
    static func put(_ jpeg: Data, request: String) -> Bool {
        guard !jpeg.isEmpty, jpeg.count <= maxBytes, var url = fileURL,
              let tag = (header + request + "\n").data(using: .utf8) else { return false }
        SharedInbox.discard()
        do {
            try (tag + jpeg).write(to: url, options: [.atomic, .completeFileProtection])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
            return true
        } catch {
            try? FileManager.default.removeItem(at: url)
            return false
        }
    }

    /// The waiting picture, if fresh. Claims the file first (renames it), so a newer share written meanwhile is
    /// never deleted by mistake, then always deletes the claimed copy.
    enum Taken {
        /// A picture in time, and the request that produced it.
        case fresh(jpeg: Data, request: String)
        /// There was a picture, but too old or unreadable: it has been deleted, and the person should be told.
        case unusable
    }

    /// The waiting picture, if any. Claims the file first (renames it), so a newer share written meanwhile is never
    /// deleted by mistake, then always deletes the claimed copy.
    static func take() -> Taken? {
        guard let url = fileURL, let claimed = SharedInbox.claim(url) else { return nil }
        defer { try? FileManager.default.removeItem(at: claimed) }
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: claimed.path),
              let written = attrs[.modificationDate] as? Date,
              // J01-12: never a picture dated in the future.
              Date().timeIntervalSince(written) >= 0,
              Date().timeIntervalSince(written) <= maxAge,
              let data = try? Data(contentsOf: claimed),
              let newline = data.firstIndex(of: 0x0A), newline < 200,
              let tag = String(data: data[data.startIndex..<newline], encoding: .utf8), tag.hasPrefix(header) else { return .unusable }
        let jpeg = data[data.index(after: newline)...]
        guard !jpeg.isEmpty, jpeg.count <= maxBytes else { return .unusable }
        return .fresh(jpeg: Data(jpeg), request: String(tag.dropFirst(header.count)))
    }

    static func discard() {
        if let url = fileURL { try? FileManager.default.removeItem(at: url) }
    }

    /// Removes a stale picture without opening it, safely alongside the extension (see SharedInbox.dropIfStale).
    static func dropIfStale() {
        guard let url = fileURL else { return }
        SharedInbox.dropIfStale(url)
    }
}
