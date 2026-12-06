import AppIntents
import WidgetKit
import EventKit
import EventKitUI
import SafariServices
import UIKit
import WebKit

/// The whole screen: the web app in a web view, plus the iPhone things the page asks for (bridge.js is the page's side of it).
final class WebViewController: UIViewController {
    private var webView: PageView!
    private let map = MapLayer()
    private let places = Places()
    private var sky: SkyView?
    private var cover: UIView?
    private let start: URL
    private let location = Location()
    private var loaded = false
    private var undelivered: [[String: Any]] = []
    private var lightStatus = true
    private var calendarDone: CheckedContinuation<String, Never>?
    private var viewing: NSUserActivity?
    private let tabBar = UITabBar()
    /// From iOS 26 the bar is a glass capsule that places itself above the home indicator. Before that it is a strip that ends at the
    /// safe area and fills the rest with its own background.
    private var barFloats: Bool { if #available(iOS 26.0, *) { true } else { false } }
    private var barWanted = false, barCovered = false, barInset: CGFloat = -1
    /// The page's six sections, in the order the website's own tab row has them.
    private static let tabs: [(id: String, title: String, symbol: String)] = [
        ("guide", "Guide", "safari"), ("feed", "Feed", "rectangle.stack"), ("map", "Explore", "map"), ("paper", "Paper", "newspaper"), ("events", "Happening", "calendar"), ("mine", "Mine", "person.2"),
    ]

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

        // The sky is drawn with Metal behind everything; the page's header is see-through over it. Without a GPU the page keeps its own gradients.
        if let sky = SkyView(in: view.bounds) { view.addSubview(sky); self.sky = sky }

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: App.scheme)
        config.applicationNameForUserAgent = "Daylight/\(App.version)"
        config.allowsInlineMediaPlayback = true
        config.dataDetectorTypes = []
        let script = (try? String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8)) ?? ""
        config.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if sky != nil { config.userContentController.addUserScript(WKUserScript(source: "document.documentElement.classList.add('metal-sky')", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        config.userContentController.addScriptMessageHandler(Bridge(self), contentWorld: .page, name: "daylight")

        webView = PageView(frame: view.bounds, configuration: config)
        webView.passes = { [weak self] point in self?.map.takes(point) ?? false }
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

        // Apple's map goes behind the page and shows through where the page's map would be.
        map.install(in: view, under: webView)
        map.moved = { [weak self] middle, zoom, done in self?.run("window.DaylightNative && DaylightNative.mapHooks && DaylightNative.mapHooks.moved(\(middle.latitude), \(middle.longitude), \(zoom), \(done))") }
        map.tapped = { [weak self] id in self?.run("window.DaylightNative && DaylightNative.mapHooks && DaylightNative.mapHooks.tapped(\(Self.quoted(id)))") }
        map.pressed = { [weak self] id in self?.run("window.DaylightNative && DaylightNative.mapHooks && DaylightNative.mapHooks.control(\(Self.quoted(id)))") }

        // The tab bar is the system's own, floating over the page (Liquid Glass on iOS 26 and later). The page hides its row of tabs and is told how much room to leave.
        tabBar.items = Self.tabs.enumerated().map { UITabBarItem(title: $1.title, image: UIImage(systemName: $1.symbol), tag: $0) }
        tabBar.selectedItem = tabBar.items?.first
        tabBar.delegate = self
        tabBar.translatesAutoresizingMaskIntoConstraints = false
        tabBar.alpha = 0
        tabBar.isUserInteractionEnabled = false
        view.addSubview(tabBar)
        NSLayoutConstraint.activate([tabBar.leadingAnchor.constraint(equalTo: view.leadingAnchor), tabBar.trailingAnchor.constraint(equalTo: view.trailingAnchor), tabBar.bottomAnchor.constraint(equalTo: barFloats ? view.bottomAnchor : view.safeAreaLayoutGuide.bottomAnchor)])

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

    /// A string as JavaScript would write it.
    private static func quoted(_ text: String) -> String {
        (try? JSONSerialization.data(withJSONObject: text, options: .fragmentsAllowed)).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        tellBarHeight()
    }

    /// How much of the bottom of the page the tab bar covers, above the home indicator. The page keeps its last lines and its map cards clear of it.
    private func tellBarHeight() {
        let inset = barWanted ? max(0, (view.bounds.maxY - tabBar.frame.minY - view.safeAreaInsets.bottom).rounded()) : 0
        guard inset != barInset else { return }
        barInset = inset
        run("document.documentElement.style.setProperty('--tabbar', '\(Int(inset))px')")
    }

    /// The page says which section is showing, whether this layout has a tab bar at all (the wide layout has its own rail), and whether a sheet is over it.
    private func chrome(_ ask: [String: Any]) {
        barWanted = ask["tabs"] as? Bool ?? false
        barCovered = ask["covered"] as? Bool ?? false
        if let i = Self.tabs.firstIndex(where: { $0.id == ask["tab"] as? String }) { tabBar.selectedItem = tabBar.items?[i] }
        if let i = Self.tabs.firstIndex(where: { $0.id == "paper" }), let paper = tabBar.items?[i] {      // new stories: a quiet dot. A weather warning: a red mark
            let badge = ask["badge"] as? String ?? ""
            paper.badgeValue = badge == "alert" ? "!" : badge == "dot" ? "" : nil
            paper.badgeColor = badge == "alert" ? .systemRed : view.tintColor
            paper.accessibilityLabel = badge == "alert" ? "Paper, weather warning" : badge == "dot" ? "Paper, new stories" : nil
        }
        let show = barWanted && !barCovered
        tabBar.isUserInteractionEnabled = show
        if (tabBar.alpha > 0.5) != show { UIView.animate(withDuration: 0.2) { self.tabBar.alpha = show ? 1 : 0 } }
        barInset = -1
        tellBarHeight()
    }

    /// Opens a page of the app (from a daylight:// link).
    func open(_ page: URL) {
        loaded = false
        chrome([:])
        map.reset()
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
        case "chrome":
            chrome(ask)
        case "map":
            return map.handle(ask)
        case "sky":
            sky?.show(ask)
            if let lat = ask["lat"] as? Double, let lon = ask["lon"] as? Double { Kept.write("here", ["lat": lat, "lon": lon, "name": text("name")]) }      // for Siri's "Daylight left"
        case "spotlight":
            Spotlight.index(ask)
        case "day":        // the day as the page has it, kept for Siri, Shortcuts, the widgets and Apple Intelligence
            if Day.keep(Data(text("day").utf8)) {
                DaylightShortcuts.updateAppShortcutParameters()
                WidgetCenter.shared.reloadAllTimelines()
            }
        case "showing":
            showing(ask)
        case "mind":
            return ["state": Mind.state]
        case "brief":
            guard let day = Day.read() else { throw BridgeError("no day") }
            do { return ["text": try await Mind.brief(day)] } catch let off as Mind.Off { throw BridgeError(off.state) }
        case "place":
            return await places.about(ask)
        case "route":
            return await places.route(ask)
        case "placeshow":
            places.show(text("what"), over: front)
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
        case "debug-search":     // what iPhone search holds for Daylight
            return ["found": await Spotlight.found(text("q"))]
        case "debug-day":        // the copy of the day, the answers made from it, and whether the on-device model is there
            let day = Day.read()
            var out: [String: Any] = ["mind": Mind.state, "folder": Day.folder.path, "seen": Day.seen().map(\.name)]
            if let day {
                out["lines"] = Brief.lines(day).map(\.text)
                out["facts"] = Mind.facts(day)
                out["events"] = day.events?.count ?? -1
                out["stories"] = day.stories?.count ?? -1
                out["saved"] = (day.saved ?? []).map(\.name)
            }
            return out
        case "debug-ask":        // what Apple Intelligence answers, as Siri would be given it
            guard let day = Day.read() else { return ["error": "no day"] }
            do { return ["text": try await Mind.answer(text("q"), about: day)] } catch let off as Mind.Off { return ["error": off.state] }
        case "debug-light":      // what Siri would be told, at a given time
            return ["says": LightLeft.answer(at: (ask["at"] as? Double).map { Date(timeIntervalSince1970: $0) } ?? Date()), "kept": Kept.read()]
        #endif
        default:
            throw BridgeError("Daylight for iPhone has no \(name)")
        }
        return nil
    }

    /// The place or event whose sheet is open is the phone's current activity, tied to the thing Siri and Apple Intelligence know it as.
    /// Asked "what is this" or "remind me about this" while it is up, they are handed that place or event.
    private func showing(_ ask: [String: Any]) {
        viewing?.invalidate()
        viewing = nil
        guard let kind = ask["kind"] as? String, let id = ask["id"] as? String, let title = ask["title"] as? String, kind == "place" || kind == "event" else { return }
        let activity = NSUserActivity(activityType: "io.github.robdon3.daylight.viewing")
        activity.title = title
        activity.userInfo = ["open": "\(kind == "place" ? "p" : "e"):\(id)"]
        activity.isEligibleForHandoff = false      // the other devices have the website, not this app
        if kind == "place", let lat = ask["lat"] as? Double, let lon = ask["lon"] as? Double {
            Day.see(Day.Spot(id: id, name: title, kind: ask["sub"] as? String, addr: ask["addr"] as? String, lat: lat, lon: lon))
            if #available(iOS 18.2, *) { activity.appEntityIdentifier = EntityIdentifier(for: PlaceEntity.self, identifier: id) }
        } else if kind == "event" {
            if #available(iOS 18.2, *) { activity.appEntityIdentifier = EntityIdentifier(for: EventEntity.self, identifier: id) }
        }
        activity.becomeCurrent()
        viewing = activity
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

    /// https://stocks.apple.com/symbol/BA as the Stocks app's own link, stocks://?symbol=BA. Apple's page at that address
    /// sends an iPhone to the same link and then on to Yahoo Finance; opened in a browser sheet, Yahoo is what shows.
    private static func stocks(_ url: URL) -> URL? {
        let parts = url.pathComponents
        guard url.host == "stocks.apple.com", parts.count == 3, parts[1] == "symbol",
              parts[2].range(of: "^[A-Z][A-Z.]{0,6}$", options: .regularExpression) != nil else { return nil }
        return URL(string: "stocks://?symbol=\(parts[2])")
    }

    /// A link that leaves the app. Another app that claims it (Maps, a ride or food app) gets it; anything else opens in a browser sheet over Daylight.
    private func openOutside(_ url: URL) {
        switch url.scheme?.lowercased() {
        case "https", "http":
            if let stocks = Self.stocks(url) {      // a listed company goes to the Stocks app, not to the web page that stands in for it
                UIApplication.shared.open(stocks) { [weak self] taken in
                    if !taken { self?.deliver(["say": "Apple’s Stocks app is not on this iPhone."]) }
                }
                return
            }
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

/// The page's web view. It is see-through where Apple's map shows, and lets touches there fall through to the map.
final class PageView: WKWebView {
    var passes: ((CGPoint) -> Bool)?
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        passes?(point) == true ? nil : super.hitTest(point, with: event)
    }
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
        chrome([:])
        map.reset()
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

extension WebViewController: UITabBarDelegate {
    /// A tab was tapped. The page changes section; tapping the section you are in goes back to its top.
    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        deliver(["tab": Self.tabs[item.tag].id])
    }
}

extension WebViewController: EKEventEditViewDelegate {
    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
        calendarDone?.resume(returning: action == .saved ? "saved" : "canceled")
        calendarDone = nil
    }
}
