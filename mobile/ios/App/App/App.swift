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
                    // keepwise://check is sent by the share extension; the text itself waits in the app group.
                    if url.scheme == "keepwise" && url.host == "check" {
                        KeepWiseBridgeViewController.current?.openPendingShare()
                        return
                    }
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
                .onChange(of: scenePhase) { phase in
                    // If the extension couldn't open the app, the share is picked up next time it comes forward.
                    if phase == .active { KeepWiseBridgeViewController.current?.openPendingShare() }
                    // Leaving the app (for example to share something else) drops a picture still waiting.
                    if phase == .background { KeepWiseBridgeViewController.current?.appLeft() }
                }
        }
    }
}
