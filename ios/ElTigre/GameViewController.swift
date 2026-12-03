import UIKit
import WebKit

/// Full-screen WKWebView host for the single-file El Tigre Adventures game bundled in www/index.html.
final class GameViewController: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!
    private static let background = UIColor(red: 0x2B / 255, green: 0x1D / 255, blue: 0x14 / 255, alpha: 1)

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()   // localStorage keeps progress and settings
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
        // The game reads " ElTigreApp/" in the user agent to stay in touch mode, as in the Android app.
        config.applicationNameForUserAgent = "Mobile/15E148 ElTigreApp/\(version)"

        web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = Self.background
        web.scrollView.backgroundColor = Self.background
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        load()
    }

    private func load() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www") else { return }
        web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }

    func run(_ js: String) {
        web?.evaluateJavaScript(js, completionHandler: nil)
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    // Swipes from the screen edges reach the game first; a second swipe opens Control Center or goes home.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    // The game itself stays inside the bundle; any outside link opens in Safari.
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, !url.isFileURL, url.scheme != "about", url.scheme != "data", url.scheme != "blob" else {
            decisionHandler(.allow)
            return
        }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    // iOS can kill the web content process under memory pressure: reload instead of showing a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        load()
    }
}
