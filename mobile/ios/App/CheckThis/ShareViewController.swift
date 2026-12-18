import UIKit
import UniformTypeIdentifiers
import ImageIO

/// When enabled, save in the app group and ask the system to open KeepWise.
final class ShareViewController: UIViewController {
    private let label = UILabel()
    private let done = UIButton(type: .system)
    private var started = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        label.text = "KeepWise"
        label.font = .preferredFont(forTextStyle: .headline)
        label.adjustsFontForContentSizeCategory = true
        label.textAlignment = .center
        label.numberOfLines = 0
        done.setTitle("Done", for: .normal)
        done.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        done.titleLabel?.adjustsFontForContentSizeCategory = true
        done.isHidden = true
        // The stack collapses its hidden button to zero height until a result is ready.
        let targetHeight = done.heightAnchor.constraint(greaterThanOrEqualToConstant: 48)
        targetHeight.priority = .defaultHigh
        targetHeight.isActive = true

        let scroll = UIScrollView()
        let stack = UIStackView(arrangedSubviews: [label, done])
        stack.axis = .vertical
        stack.spacing = 16
        scroll.translatesAutoresizingMaskIntoConstraints = false
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        scroll.addSubview(stack)
        let margins = view.layoutMarginsGuide
        let content = scroll.contentLayoutGuide
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            scroll.topAnchor.constraint(equalTo: margins.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            stack.topAnchor.constraint(equalTo: content.topAnchor),
            stack.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor),
        ])
    }

    private func prepareResult(_ message: String, action: Selector) {
        label.text = message
        done.addTarget(self, action: action, for: .touchUpInside)
        UIAccessibility.post(notification: .layoutChanged, argument: label)
    }

    private func showResult(_ message: String) {
        prepareResult(message, action: #selector(dismissResult))
        done.isHidden = false
    }

    @objc private func dismissResult() {
        extensionContext?.completeRequest(returningItems: nil)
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
            showResult("Checking shared messages and screenshots in KeepWise opens soon. Nothing you shared was saved.")
            return
        }
        guard ShareRequest.current()?.id == request else {
            await finish(saved: false)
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
        showResult(offeredImage
            ? "KeepWise couldn't read that picture, and it wasn't kept. Try sharing a screenshot instead."
            : "KeepWise can check text, links and screenshots.")
    }

    @MainActor
    private func finish(saved: Bool) async {
        if saved {
            label.text = "Open KeepWise to continue."
            if await extensionContext?.open(SharedInbox.wakeURL) != true {
                prepareResult("Tap Done, then open KeepWise.", action: #selector(dismissShare))
                done.isHidden = false
                return
            }
            dismissShare()
        } else {
            showResult("KeepWise couldn't save that for checking. Please try again.")
        }
    }

    @objc private func dismissShare() {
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
                } else if let image = loaded as? UIImage, let jpeg = SharedImageInbox.shrink(image: image) {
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
}
