import UIKit
import UniformTypeIdentifiers
import ImageIO

/// When enabled, save in the app group and ask the system to open KeepWise.
final class ShareViewController: UIViewController {
    private let label = UILabel()
    private let done = UIButton(type: .system)
    private var started = false
    /// Q02 J01-11: reading what was shared, cancelled by Done or by the deadline; a late result is never saved.
    private var reading: Task<Void, Never>?
    private var readDeadline: Timer?
    private var closed = false
    /// How long the sharing app may take to hand over the picture or text.
    static let readTimeout: TimeInterval = 20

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
        // J01-11: Done is always there, so the family can always leave, even while a picture is still being read.
        done.addTarget(self, action: #selector(dismissResult), for: .touchUpInside)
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

    private func showResult(_ message: String) {
        readDeadline?.invalidate()
        label.text = message
        UIAccessibility.post(notification: .layoutChanged, argument: label)
    }

    /// Done: closes, and stops any reading still going (its result is dropped).
    @objc private func dismissResult() {
        extensionContext?.completeRequest(returningItems: nil)
        closed = true
        reading?.cancel()
        readDeadline?.invalidate()
    }

    /// J01-9: the result wasn't saved. A newer share took over: close quietly. Otherwise say it couldn't be saved.
    @MainActor
    private func notSaved(_ request: String) async {
        if ShareRequest.isCurrent(request) { await finish(saved: false) } else { dismissResult() }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !started else { return }
        started = true
        reading = Task { await handOver() }
    }

    /// J01-11: the sharing app didn't hand over in time. Stop reading, save nothing, and say so.
    @MainActor
    private func readTimedOut() {
        guard !closed, reading?.isCancelled == false else { return }
        reading?.cancel()
        showResult("KeepWise couldn't save that for checking. Please try again.")
    }

    /// True while this share is still wanted: not cancelled by Done or the deadline.
    private var stillWanted: Bool { !closed && !Task.isCancelled }

    @MainActor
    private func handOver() async {
        // A new share replaces whatever an earlier one left waiting, even if this one then fails, so the app can
        // never open someone's earlier screenshot or text by mistake. Only this request's result is saved.
        // J01-9: begin() clears both and takes ownership under the share lock.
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
        // J01-11: a sharing app that never hands over can't keep the family waiting.
        readDeadline = Timer.scheduledTimer(withTimeInterval: Self.readTimeout, repeats: false) { [weak self] _ in
            Task { @MainActor in self?.readTimedOut() }
        }
        let offeredImage = hasImage()
        if offeredImage, let jpeg = await sharedImage() {
            guard stillWanted else { return }
            // A newer share started while this one was reading: it wins, and this result is dropped (J01-9: checked
            // and saved under the share lock).
            guard ShareRequest.publish(request, { SharedImageInbox.put(jpeg, request: request) }) else {
                return await notSaved(request)
            }
            await finish(saved: true)
            return
        }
        // No picture, or one we couldn't read: fall back to any text or link that came with it.
        let text = await sharedText()
        guard stillWanted else { return }
        if let text, !text.isEmpty {
            guard ShareRequest.publish(request, { SharedInbox.put(text, request: request) }) else {
                return await notSaved(request)
            }
            await finish(saved: true)
            return
        }
        showResult(offeredImage
            ? "KeepWise couldn't read that picture, and it wasn't kept. Try sharing a screenshot instead."
            : "KeepWise can check text, links and screenshots.")
    }

    @MainActor
    private func finish(saved: Bool) async {
        if saved {
            readDeadline?.invalidate()
            label.text = "Open KeepWise to continue."
            if await extensionContext?.open(SharedInbox.wakeURL) != true {
                showResult("Tap Done, then open KeepWise.")
                return
            }
            dismissShare()
        } else {
            showResult("KeepWise couldn't save that for checking. Please try again.")
        }
    }

    private func dismissShare() { dismissResult() }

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
                guard !Task.isCancelled else { return nil }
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

    /// J01-10: message text and web links, each collected from every item and attachment (a provider offering both
    /// gives both), then combined once each (ShareText.combine).
    private func sharedText() async -> String? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        var texts: [String] = []
        var links: [String] = []
        for item in items {
            if let text = item.attributedContentText?.string { texts.append(text) }
            for provider in item.attachments ?? [] {
                guard !Task.isCancelled else { return nil }
                if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
                   let url = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL,
                   let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
                    // Web links only: never a file:// path from the sharing app.
                    links.append(url.absoluteString)
                }
                if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                   let text = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
                    texts.append(text)
                }
            }
        }
        return ShareText.combine(texts: texts, links: links)
    }
}
