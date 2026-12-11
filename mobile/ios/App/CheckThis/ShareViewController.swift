import UIKit
import UniformTypeIdentifiers
import ImageIO

/// "Check with KeepWise" in the share sheet. Takes the shared text or link, leaves it in the app group
/// for the app, and opens the app on the scam checker. Nothing is sent anywhere from here.
final class ShareViewController: UIViewController {
    private let label = UILabel()
    private var started = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        label.text = "Opening KeepWise…"
        label.font = .preferredFont(forTextStyle: .headline)
        label.adjustsFontForContentSizeCategory = true
        label.textAlignment = .center
        label.numberOfLines = 0
        label.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: view.layoutMarginsGuide.leadingAnchor),
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !started else { return }
        started = true
        Task { await handOver() }
    }

    @MainActor
    private func handOver() async {
        // A new share replaces whatever an earlier one left waiting, even if this one then fails, so the app can
        // never open someone's earlier screenshot or text by mistake. Only this request's result is saved.
        SharedImageInbox.discard()
        SharedInbox.discard()
        let request = ShareRequest.begin()
        // Until the checker is live, nothing is read or saved: say so straight away.
        guard (Bundle.main.object(forInfoDictionaryKey: "KWCheckerLive") as? Bool) == true else {
            label.text = "Checking shared messages and screenshots in KeepWise opens soon. Nothing you shared was saved."
            try? await Task.sleep(nanoseconds: 2_400_000_000)
            extensionContext?.completeRequest(returningItems: nil)
            return
        }
        let offeredImage = hasImage()
        if offeredImage, let jpeg = await sharedImage() {
            // A newer share started while this one was reading: it wins, and this result is dropped.
            guard ShareRequest.isCurrent(request) else { extensionContext?.completeRequest(returningItems: nil); return }
            await finish(saved: SharedImageInbox.put(jpeg, request: request))
            return
        }
        // No picture, or one we couldn't read: fall back to any text or link that came with it.
        let text = await sharedText()
        if let text, !text.isEmpty {
            guard ShareRequest.isCurrent(request) else { extensionContext?.completeRequest(returningItems: nil); return }
            await finish(saved: SharedInbox.put(text, request: request))
            return
        }
        label.text = offeredImage
            ? "KeepWise couldn't read that picture, and it wasn't kept. Try sharing a screenshot instead."
            : "KeepWise can check text, links and screenshots."
        try? await Task.sleep(nanoseconds: 2_400_000_000)
        extensionContext?.completeRequest(returningItems: nil)
    }

    @MainActor
    private func finish(saved: Bool) async {
        if saved {
            if let url = URL(string: "keepwise://check") { openApp(url) }
            label.text = "Open KeepWise to see the check."
            try? await Task.sleep(nanoseconds: 600_000_000)
        } else {
            label.text = "KeepWise couldn't save that for checking. Please try again."
            try? await Task.sleep(nanoseconds: 2_400_000_000)
        }
        extensionContext?.completeRequest(returningItems: nil)
    }

    private func hasImage() -> Bool {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        return items.contains { item in
            (item.attachments ?? []).contains { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }
        }
    }

    /// The first shared image, shrunk on the phone. Read from a file where the sharing app offers one, so the full
    /// picture is never decoded in the extension's small memory.
    private func sharedImage() async -> Data? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        for item in items {
            for provider in item.attachments ?? [] where provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                if let jpeg = await shrinkFileRepresentation(provider) { return jpeg }
                guard let loaded = try? await provider.loadItem(forTypeIdentifier: UTType.image.identifier) else { continue }
                if let url = loaded as? URL, url.isFileURL {
                    let scoped = url.startAccessingSecurityScopedResource()
                    let jpeg = SharedImageInbox.shrink(url: url)
                    if scoped { url.stopAccessingSecurityScopedResource() }
                    if let jpeg { return jpeg }
                } else if let data = loaded as? Data, let jpeg = SharedImageInbox.shrink(data: data) {
                    return jpeg
                } else if let image = loaded as? UIImage, let jpeg = Self.shrink(image) {
                    return jpeg
                }
            }
        }
        return nil
    }

    /// The system's copy of the file is only there during the callback, so it is shrunk inside it.
    private func shrinkFileRepresentation(_ provider: NSItemProvider) async -> Data? {
        await withCheckedContinuation { (done: CheckedContinuation<Data?, Never>) in
            _ = provider.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
                done.resume(returning: url.flatMap { SharedImageInbox.shrink(url: $0) })
            }
        }
    }

    /// Some apps (the screenshot editor) hand over a UIImage. Draw it straight to the small size, which also turns
    /// it upright, instead of re-encoding the full picture. Sized in pixels (points × scale), so a Retina
    /// screenshot keeps its small text for the checker's OCR.
    private static func shrink(_ image: UIImage) -> Data? {
        let size = CGSize(width: image.size.width * image.scale, height: image.size.height * image.scale)
        let longest = max(size.width, size.height)
        guard longest > 0 else { return nil }
        let scale = min(1, SharedImageInbox.maxSide / longest)
        let target = CGSize(width: max(1, (size.width * scale).rounded()), height: max(1, (size.height * scale).rounded()))
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        let drawn = UIGraphicsImageRenderer(size: target, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: target))  // renderer scale is 1, so points here are pixels
        }
        guard let cgImage = drawn.cgImage else { return nil }
        return SharedImageInbox.encode(cgImage)
    }

    /// Plain text first, then a web link.
    private func sharedText() async -> String? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        var parts: [String] = []
        for item in items {
            for provider in item.attachments ?? [] {
                if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
                   let url = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL,
                   let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
                    // Web links only: never a file:// path from the sharing app.
                    parts.append(url.absoluteString)
                } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                          let text = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
                    parts.append(text)
                }
            }
            if parts.isEmpty, let text = item.attributedContentText?.string { parts.append(text) }
        }
        // Some apps send the message and its link as two items: keep both, once each.
        var seen = Set<String>()
        let joined = parts.filter { seen.insert($0).inserted }.joined(separator: "\n")
        return joined.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Extensions can't call UIApplication.open directly; walk the responder chain to the app object.
    private func openApp(_ url: URL) {
        var responder: UIResponder? = self
        while let current = responder {
            if let application = current as? UIApplication {
                application.open(url, options: [:], completionHandler: nil)
                return
            }
            responder = current.next
        }
    }
}
