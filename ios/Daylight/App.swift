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
        let tab = options.shortcutItem.flatMap(Self.tab)
        let web = WebViewController(start: options.urlContexts.first.flatMap { App.page(for: $0.url) } ?? tab.flatMap { URL(string: "?tab=\($0)", relativeTo: App.home)?.absoluteURL })
        Reminders.shared.onOpen = { [weak web] id in web?.deliver(["event": id]) }
        window.backgroundColor = UIColor(named: "NightSky")
        window.tintColor = UIColor(named: "AccentColor")
        window.rootViewController = web
        window.makeKeyAndVisible()
        self.window = window
        Router.web = web
        if let found = options.userActivities.compactMap(Spotlight.tapped).first { Router.send(["open": found]) }      // opened from iPhone search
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
        guard let page = URLContexts.first.flatMap({ App.page(for: $0.url) }) else { return }
        (window?.rootViewController as? WebViewController)?.open(page)
    }
}
