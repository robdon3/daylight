import UIKit
import UserNotifications

/// Addresses the app is built around.
enum App {
    /// The page inside the app has this address. It is private to the app: nothing outside can open it.
    static let scheme = "daylight-app"
    static let home = URL(string: "daylight-app://local/")!
    /// The website. Links people share point here, and county data is refreshed from here.
    static let site = URL(string: "https://robdon3.github.io/daylight/")!
    /// Links that open the app: daylight://open?c=51013&tab=paper
    static let linkScheme = "daylight"

    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"

    /// The page address for a daylight:// link, or nil if it is not one of ours.
    static func page(for link: URL) -> URL? {
        guard link.scheme == linkScheme, var parts = URLComponents(url: home, resolvingAgainstBaseURL: false),
              let given = URLComponents(url: link, resolvingAgainstBaseURL: false) else { return nil }
        parts.percentEncodedQuery = given.percentEncodedQuery
        parts.percentEncodedFragment = given.percentEncodedFragment
        return parts.url
    }

    /// What a widget's link asks for: daylight://tab/paper is a section, daylight://event/<id> is an event.
    /// These are handed to the page as it stands, so a tap on a widget does not reload it.
    static func ask(for link: URL) -> [String: Any]? {
        guard link.scheme == linkScheme, let what = link.host else { return nil }
        let rest = link.pathComponents.dropFirst().joined(separator: "/")
        switch what {
        case "tab" where !rest.isEmpty: return ["tab": rest, "stay": true]
        case "event" where !rest.isEmpty: return ["open": "e:\(rest)"]
        default: return nil
        }
    }
}

struct BridgeError: Error {
    let message: String
    init(_ message: String) { self.message = message }
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = Reminders.shared
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        // Opened from the Home Screen menu on the icon: start at that section.
        let link = options.urlContexts.first?.url, asked = link.flatMap(App.ask)      // opened from a widget
        let tab = options.shortcutItem.flatMap(Self.tab) ?? asked?["tab"] as? String
        let web = WebViewController(start: (asked == nil ? link.flatMap(App.page) : nil) ?? tab.flatMap { URL(string: "?tab=\($0)", relativeTo: App.home)?.absoluteURL })
        Reminders.shared.onOpen = { [weak web] id in web?.deliver(["event": id]) }
        window.backgroundColor = UIColor(named: "NightSky")
        window.tintColor = UIColor(named: "AccentColor")
        window.rootViewController = web
        window.makeKeyAndVisible()
        self.window = window
        Router.web = web
        if let found = options.userActivities.compactMap(Spotlight.tapped).first { Router.send(["open": found]) }      // opened from iPhone search
        if let asked, asked["open"] != nil { Router.send(asked) }
    }

    /// The Home Screen menu on the icon (Info.plist, UIApplicationShortcutItems): "tab.map" is the Explore section, and so on.
    private static func tab(_ item: UIApplicationShortcutItem) -> String? {
        item.type.hasPrefix("tab.") ? String(item.type.dropFirst(4)) : nil
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        let tab = Self.tab(shortcutItem)
        if let tab { Router.send(["tab": tab, "stay": true]) }
        completionHandler(tab != nil)
    }

    /// A saved place or a plan was tapped in iPhone search.
    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        if let found = Spotlight.tapped(userActivity) { Router.send(["open": found]) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let link = URLContexts.first?.url else { return }
        if let asked = App.ask(for: link) { Router.send(asked); return }
        guard let page = App.page(for: link) else { return }
        (window?.rootViewController as? WebViewController)?.open(page)
    }
}
