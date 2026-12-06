import EventKit
import EventKitUI
import SafariServices
import UIKit
import WebKit

/// The whole screen: the web app in a web view, plus the iPhone things the page asks for (bridge.js is the page's side of it).
final class WebViewController: UIViewController {
    private var webView: WKWebView!
    private var cover: UIView?
    private let start: URL
    private let location = Location()
    private var loaded = false
    private var undelivered: [[String: Any]] = []
    private var lightStatus = true
    private var calendarDone: CheckedContinuation<String, Never>?

    init(start: URL?) {
        self.start = start ?? App.home
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    override var preferredStatusBarStyle: UIStatusBarStyle { lightStatus ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "NightSky")

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: App.scheme)
        config.applicationNameForUserAgent = "Daylight/\(App.version)"
        config.allowsInlineMediaPlayback = true
        config.dataDetectorTypes = []
        let script = (try? String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8)) ?? ""
        config.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addScriptMessageHandler(Bridge(self), contentWorld: .page, name: "daylight")

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never      // the page draws under the status bar and the home indicator and pads itself
        webView.scrollView.bounces = false
        webView.allowsLinkPreview = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        view.addSubview(webView)

        // The page's own colors are a moment away. Until it says it has drawn, the launch color (the night sky, as on the icon) stays up.
        let cover = UIView(frame: view.bounds)
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = view.backgroundColor
        view.addSubview(cover)
        self.cover = cover
        Task { try? await Task.sleep(for: .seconds(4)); uncover() }

        location.onMove = { [weak self] fix in self?.run("window.DaylightNative && DaylightNative.moved(\(fix.lat), \(fix.lon), \(fix.acc), \(fix.at))") }
        webView.load(URLRequest(url: start))
        #if DEBUG && targetEnvironment(simulator)
        watchForTestScripts()
        #endif
    }

    private func uncover() {
        guard let cover else { return }
        self.cover = nil
        UIView.animate(withDuration: 0.18, animations: { cover.alpha = 0 }, completion: { _ in cover.removeFromSuperview() })
    }

    private func run(_ js: String) { webView.evaluateJavaScript(js) { _, _ in } }

    /// Opens a page of the app (from a daylight:// link).
    func open(_ page: URL) {
        loaded = false
        webView.load(URLRequest(url: page))
    }

    /// Tells the page something happened outside it (a reminder was tapped). Kept until the page is up.
    func deliver(_ what: [String: Any]) {
        guard loaded, let json = try? JSONSerialization.data(withJSONObject: what), let text = String(data: json, encoding: .utf8) else { undelivered.append(what); return }
        run("window.DaylightNative && DaylightNative.deliver(\(text))")
    }

    private var front: UIViewController {
        var top: UIViewController = self
        while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }

    // MARK: What the page can ask for

    fileprivate func handle(_ name: String, _ ask: [String: Any]) async throws -> Any? {
        let text = { (key: String) in ask[key] as? String ?? "" }
        let number = { (key: String) in ask[key] as? Double ?? 0 }
        switch name {
        case "ready":
            uncover()
        case "theme":      // light by day, dark after sunset: alerts, the share sheet and the keyboard follow the page, not the phone's setting
            view.window?.overrideUserInterfaceStyle = text("theme") == "light" ? .light : .dark
            view.backgroundColor = UIColor(named: "PageBackground")
        case "status":
            lightStatus = text("style") != "dark"
            setNeedsStatusBarAppearanceUpdate()
        case "fetch":
            return try await Net.fetch(ask)
        case "locate":
            do { return try await location.current(precise: ask["high"] as? Bool ?? false, timeout: number("timeout"), maxAge: number("maxAge")).json }
            catch let failure as Location.Failure { throw BridgeError("geo:\(failure.code)") }
        case "watch":
            await location.watch(ask["on"] as? Bool ?? false, precise: ask["high"] as? Bool ?? false)
        case "share":
            var items: [Any] = [text("text")].filter { !$0.isEmpty }
            if let url = URL(string: text("url")), url.scheme == "https" { items.append(url) }
            share(items)
        case "file":
            let name = text("name").replacingOccurrences(of: "/", with: "-")
            let file = FileManager.default.temporaryDirectory.appendingPathComponent(name.isEmpty ? "daylight.txt" : name)
            try Data(text("text").utf8).write(to: file, options: .atomic)
            share([file])
        case "calendar":
            return await addToCalendar(ask)
        case "remind":
            try await Reminders.shared.set(id: text("id"), title: text("title"), body: text("body"), at: Date(timeIntervalSince1970: number("at") / 1000))
        case "unremind":
            Reminders.shared.clear(id: text("id"))
        case "reminders":
            return await Reminders.shared.waiting()
        case "haptic":
            switch text("kind") {
            case "done": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "tick": UISelectionFeedbackGenerator().selectionChanged()
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
        case "open":
            if let url = URL(string: text("url")) { openOutside(url) }
        #if DEBUG && targetEnvironment(simulator)
        case "evalout":
            try? text("out").write(to: FileManager.default.temporaryDirectory.appendingPathComponent("eval.out"), atomically: true, encoding: .utf8)
        #endif
        default:
            throw BridgeError("Daylight for iPhone has no \(name)")
        }
        return nil
    }

    private func share(_ items: [Any]) {
        guard !items.isEmpty else { return }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view      // on a wide screen the share sheet hangs off a point
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        front.present(sheet, animated: true)
    }

    /// The iPhone's own new-event sheet, filled in. Since iOS 17 it needs no access to the calendar: the person sees the event and saves it.
    private func addToCalendar(_ ask: [String: Any]) async -> String {
        guard calendarDone == nil, let title = ask["title"] as? String, let start = ask["start"] as? Double, let end = ask["end"] as? Double else { return "refused" }
        let store = EKEventStore()
        let event = EKEvent(eventStore: store)
        event.title = title
        event.startDate = Date(timeIntervalSince1970: start / 1000)
        event.endDate = Date(timeIntervalSince1970: max(start, end) / 1000)
        event.isAllDay = ask["allDay"] as? Bool ?? false
        event.location = ask["location"] as? String
        event.notes = ask["notes"] as? String
        if let link = ask["url"] as? String, let url = URL(string: link), url.scheme == "https" { event.url = url }
        let editor = EKEventEditViewController()
        editor.eventStore = store
        editor.event = event
        editor.editViewDelegate = self
        front.present(editor, animated: true)
        return await withCheckedContinuation { calendarDone = $0 }
    }

    /// A link that leaves the app. Another app that claims it (Maps, a ride or food app) gets it; anything else opens in a browser sheet over Daylight.
    private func openOutside(_ url: URL) {
        switch url.scheme?.lowercased() {
        case "https", "http":
            UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { [weak self] taken in
                guard !taken, let self else { return }
                let safari = SFSafariViewController(url: url)
                safari.dismissButtonStyle = .close
                self.front.present(safari, animated: true)
            }
        case "tel", "sms", "mailto", "maps", "facetime":
            UIApplication.shared.open(url)
        default:
            break      // nothing else has a reason to leave the app
        }
    }

    #if DEBUG && targetEnvironment(simulator)
    /// For testing on the simulator only (this is not in a release build): a script left in the app's tmp folder as eval.js is run in the page
    /// and its result written to eval.out, the way a browser's console would be used. The result comes back as a message ("evalout"),
    /// so a script may wait on promises.
    private func watchForTestScripts() {
        let folder = FileManager.default.temporaryDirectory
        Task {
            while true {
                try? await Task.sleep(for: .milliseconds(400))
                let file = folder.appendingPathComponent("eval.js")
                guard let source = try? String(contentsOf: file, encoding: .utf8) else { continue }
                try? FileManager.default.removeItem(at: file)
                run("(async () => { \(source)\n })().then((v) => JSON.stringify([v === undefined ? null : v])).catch((e) => 'ERROR ' + e).then((out) => webkit.messageHandlers.daylight.postMessage({ do: 'evalout', out: String(out) }))")
            }
        }
    }
    #endif
}

/// Receives the page's requests. Only the app's own page, in the main frame, is listened to.
private final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    private weak var host: WebViewController?
    init(_ host: WebViewController) { self.host = host }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == App.scheme,
              let ask = message.body as? [String: Any], let name = ask["do"] as? String, let host else { return (nil, "refused") }
        do { return (try await host.handle(name, ask), nil) }
        catch let error as BridgeError { return (nil, error.message) }
        catch { return (nil, error.localizedDescription) }
    }
}

extension WebViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else { return .cancel }
        if url.scheme == App.scheme || url.scheme == "about" { return .allow }
        if navigationAction.targetFrame?.isMainFrame == false { return .cancel }      // the app has no frames
        if url.scheme == App.linkScheme, let page = App.page(for: url) { open(page) } else { openOutside(url) }
        return .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        let waiting = undelivered; undelivered = []
        waiting.forEach(deliver)
        Task { try? await Task.sleep(for: .milliseconds(1200)); uncover() }      // a page that never says it is ready (the game) still gets shown
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) { uncover() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) { uncover() }

    /// iOS can end the page's process when memory is short. Start it again rather than leave a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded = false
        webView.load(URLRequest(url: App.home))
    }
}

extension WebViewController: WKUIDelegate {
    /// A link meant for a new tab: there are no tabs, so it leaves the app.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url { openOutside(url) }
        return nil
    }

    // The page's alert(), confirm() and prompt(), as iPhone alerts.
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume() })
            front.present(alert, animated: true)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await withCheckedContinuation { done in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done.resume(returning: false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume(returning: true) })
            front.present(alert, animated: true)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        await withCheckedContinuation { done in
            let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            alert.addTextField { $0.text = defaultText }
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done.resume(returning: nil) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in done.resume(returning: alert?.textFields?.first?.text ?? "") })
            front.present(alert, animated: true)
        }
    }
}

extension WebViewController: EKEventEditViewDelegate {
    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
        calendarDone?.resume(returning: action == .saved ? "saved" : "canceled")
        calendarDone = nil
    }
}
