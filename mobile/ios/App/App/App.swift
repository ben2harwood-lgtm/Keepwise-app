import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                .onOpenURL { url in
                    // N5: a Home Screen widget tap opens one of three fixed bundled pages, nothing else (KeepWiseLink).
                    // The keepwise:// scheme is registered in every build for these taps.
                    if KeepWiseBridgeViewController.openWidget(url) { return }
                    // Never forward malformed wake-ups or their payloads to the web view.
                    if url.scheme?.lowercased() == "keepwise" {
                        if SharedInbox.isWakeURL(url), let bridge = KeepWiseBridgeViewController.current, bridge.allowsWake(url) {
                            bridge.openPendingShare()
                        }
                        return
                    }
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
                .onChange(of: scenePhase) { phase in
                    if phase == .inactive { KeepWiseBridgeViewController.current?.rules.cover() }
                    if phase == .active { KeepWiseBridgeViewController.current?.rules.resume() }
                    // A8: clear files left by a share sheet (never while one is open).
                    if phase == .active { FileSheets.shared.becameActive() }
                    // Pick up a pending share when the user returns to KeepWise.
                    if phase == .active { KeepWiseBridgeViewController.current?.openPendingShare() }
                    // Leaving the app (for example to share something else) drops a picture still waiting.
                    if phase == .background { KeepWiseBridgeViewController.current?.appLeft() }
                }
        }
    }
}
