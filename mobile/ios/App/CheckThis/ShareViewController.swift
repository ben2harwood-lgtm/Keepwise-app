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
        if let jpeg = await sharedImage() {
            SharedImageInbox.put(jpeg)
            if let url = URL(string: "keepwise://check") { openApp(url) }
            label.text = "Open KeepWise to see the check."
            try? await Task.sleep(nanoseconds: 600_000_000)
            extensionContext?.completeRequest(returningItems: nil)
            return
        }
        let text = await sharedText()
        guard let text, !text.isEmpty else {
            label.text = "KeepWise can check text, links and screenshots."
            try? await Task.sleep(nanoseconds: 1_800_000_000)
            extensionContext?.completeRequest(returningItems: nil)
            return
        }
        SharedInbox.put(text)
        if let url = URL(string: "keepwise://check") { openApp(url) }
        label.text = "Open KeepWise to see the check."
        try? await Task.sleep(nanoseconds: 600_000_000)
        extensionContext?.completeRequest(returningItems: nil)
    }

    /// The first shared image, shrunk on the phone. Read from a file where the sharing app offers one.
    private func sharedImage() async -> Data? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        for item in items {
            for provider in item.attachments ?? [] where provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                guard let loaded = try? await provider.loadItem(forTypeIdentifier: UTType.image.identifier) else { continue }
                var source: CGImageSource?
                if let url = loaded as? URL { source = CGImageSourceCreateWithURL(url as CFURL, nil) }
                else if let data = loaded as? Data { source = CGImageSourceCreateWithData(data as CFData, nil) }
                else if let image = loaded as? UIImage, let data = image.pngData() { source = CGImageSourceCreateWithData(data as CFData, nil) }
                if let source, let jpeg = SharedImageInbox.shrink(source) { return jpeg }
            }
        }
        return nil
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
