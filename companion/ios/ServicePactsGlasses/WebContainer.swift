import SwiftUI
import WebKit

/// The Field Reports web app in a web view. Only pages on the Service Pacts origin can post to `servicePacts`; other links open in
/// Safari.
struct WebContainer: UIViewRepresentable {
    let glasses: GlassesController

    func makeCoordinator() -> Coordinator { Coordinator(glasses: glasses) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(context.coordinator, name: "servicePacts")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        context.coordinator.webView = webView
        glasses.send = { [weak coordinator = context.coordinator] message in coordinator?.deliver(message) }
        webView.load(URLRequest(url: Coordinator.home))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
        static let home: URL = {
            let value = Bundle.main.object(forInfoDictionaryKey: "ServicePactsWebURL") as? String
            return URL(string: value ?? "") ?? URL(string: "https://servicepacts.com/technical-reports")!
        }()

        let glasses: GlassesController
        weak var webView: WKWebView?

        init(glasses: GlassesController) { self.glasses = glasses }

        private func isOurs(_ url: URL?) -> Bool {
            url?.scheme == Self.home.scheme && url?.host == Self.home.host && url?.port == Self.home.port
        }

        private func isOurs(_ origin: WKSecurityOrigin) -> Bool {
            origin.protocol == Self.home.scheme && origin.host == Self.home.host && origin.port == (Self.home.port ?? 0)
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, isOurs(message.frameInfo.securityOrigin) else { return }
            switch Bridge.parse(message.body) {
            case .hello: glasses.hello()
            case .connect: glasses.connect()
            case let .capture(id, purpose): glasses.capture(id: id, purpose: purpose)
            case nil: break
            }
        }

        func deliver(_ message: [String: Any]) {
            guard let webView, isOurs(webView.url), let script = Bridge.script(for: message) else { return }
            webView.evaluateJavaScript(script)
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url, !isOurs(url), action.targetFrame?.isMainFrame ?? true,
                  ["http", "https", "mailto", "tel"].contains(url.scheme ?? "") else { return decisionHandler(.allow) }
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        }

        /// The page's microphone and camera (getUserMedia) are allowed on the Service Pacts origin only; iOS still asks the user once.
        func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
            decisionHandler(isOurs(origin) ? .grant : .deny)
        }
    }
}
