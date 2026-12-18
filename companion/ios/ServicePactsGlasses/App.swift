import MWDATCore
import SwiftUI

/// Hosts the Field Reports web app and bridges a pair of Meta glasses' camera to it (SP-6). Sign-in, drafts and saving stay in the
/// web app. Contract: docs/companion/bridge.md.
@main
struct ServicePactsGlassesApp: App {
    @StateObject private var glasses = GlassesController()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        do {
            try Wearables.configure()
        } catch {
            assertionFailure("Wearables.configure failed: \(error)")
        }
    }

    var body: some Scene {
        WindowGroup {
            WebContainer(glasses: glasses)
                .ignoresSafeArea(edges: .bottom)
                .onOpenURL { url in
                    // The Meta AI app returns here to finish registration or a permission request.
                    Task { _ = try? await Wearables.shared.handleUrl(url) }
                }
                .task { glasses.start() }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { glasses.stop() }
        }
    }
}
