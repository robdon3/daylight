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
        let web = WebViewController(start: options.urlContexts.first.flatMap { App.page(for: $0.url) })
        Reminders.shared.onOpen = { [weak web] id in web?.deliver(["event": id]) }
        window.backgroundColor = UIColor(named: "NightSky")
        window.tintColor = UIColor(named: "AccentColor")
        window.rootViewController = web
        window.makeKeyAndVisible()
        self.window = window
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let page = URLContexts.first.flatMap({ App.page(for: $0.url) }) else { return }
        (window?.rootViewController as? WebViewController)?.open(page)
    }
}
