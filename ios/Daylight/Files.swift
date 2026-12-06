import CryptoKit
import Foundation
import WebKit

/// Serves the web app to the page from inside Daylight.app, so it opens with no network.
///
/// Everything comes from the `web` folder the build copies in (ios/scripts/copy-web.sh), except county data:
/// that is asked of the website first, so it is as current as the website's, with the last good copy and then
/// the bundled copy to fall back on.
final class Files: NSObject, WKURLSchemeHandler {
    private let bundled = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)
    private let saved = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("data", isDirectory: true)
    private var running: [ObjectIdentifier: Task<Void, Never>] = [:]

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        running[id] = Task { [weak self] in
            guard let self, let url = task.request.url else { return }
            let answer = await self.answer(url)
            guard self.running.removeValue(forKey: id) != nil else { return }      // the page stopped waiting: a stopped task must not be answered
            if answer.status != 200, task.request.mainDocumentURL == url {      // a page the app does not have: fail, so the page that was open stays, rather than a blank screen with no way back
                task.didFailWithError(URLError(.fileDoesNotExist)); return
            }
            var headers = ["Content-Type": answer.type, "Content-Length": String(answer.body.count), "Cache-Control": "no-cache"]
            if answer.type.hasPrefix("text/html") { headers["Content-Security-Policy"] = Self.policy(for: answer.body) }
            task.didReceive(HTTPURLResponse(url: url, statusCode: answer.status, httpVersion: "HTTP/1.1", headerFields: headers)!)
            task.didReceive(answer.body)
            task.didFinish()
        }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        running.removeValue(forKey: ObjectIdentifier(task))?.cancel()
    }

    private struct Answer { var status = 200; var body = Data(); var type = "text/plain; charset=utf-8" }

    private func answer(_ url: URL) async -> Answer {
        guard let path = Self.path(of: url) else { return Answer(status: 400) }
        let type = Self.type(of: path)
        if path.hasPrefix("data/"), path != "data/us-counties.json" { return await county(path, type) }      // the county list only changes with the census
        guard let body = try? Data(contentsOf: bundled.appendingPathComponent(path)) else { return Answer(status: 404) }
        return Answer(body: body, type: type)
    }

    /// County data: the website's copy, else the last one saved, else the one in the app.
    private func county(_ path: String, _ type: String) async -> Answer {
        let keep = saved.appendingPathComponent(String(path.dropFirst(5)))
        var request = URLRequest(url: App.site.appendingPathComponent(path))
        request.timeoutInterval = 8
        if let (body, response) = try? await Net.session.data(for: request), let code = (response as? HTTPURLResponse)?.statusCode {
            if code == 200 {
                try? FileManager.default.createDirectory(at: keep.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? body.write(to: keep, options: .atomic)
                return Answer(body: body, type: type)
            }
            if code == 404 {      // the website has nothing by that name: for a county that is the answer; a file this build brought along and the website does not have yet is served from the app
                if let body = try? Data(contentsOf: bundled.appendingPathComponent(path)) { return Answer(body: body, type: type) }
                return Answer(status: 404)
            }
        }
        if let body = (try? Data(contentsOf: keep)) ?? (try? Data(contentsOf: bundled.appendingPathComponent(path))) { return Answer(body: body, type: type) }
        return Answer(status: 504)
    }

    /// "daylight-app://local/game/" is "game/index.html". Nothing outside the web folder can be named.
    private static func path(of url: URL) -> String? {
        var parts = url.path.split(separator: "/", omittingEmptySubsequences: true).map(String.init)
        guard !parts.contains(where: { $0 == ".." || $0 == "." || $0.contains("\\") }) else { return nil }
        if parts.isEmpty || url.hasDirectoryPath { parts.append("index.html") }      // a folder (game/) means its index page; url.path drops the last slash, so it cannot be asked
        return parts.joined(separator: "/")
    }

    private static func type(of path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html": "text/html; charset=utf-8"
        case "js": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "json", "webmanifest": "application/json; charset=utf-8"
        case "png": "image/png"
        case "svg": "image/svg+xml"
        case "jpg", "jpeg": "image/jpeg"
        default: "text/plain; charset=utf-8"
        }
    }

    /// What the page may load and run: its own files, pictures from the web (map tiles), and nothing else.
    /// The scripts written into the page itself are allowed by their checksums, so text arriving from a feed can never run as a script.
    /// The page makes no connections of its own: everything from other sites goes through `Net`.
    private static func policy(for page: Data) -> String {
        let html = String(decoding: page, as: UTF8.self)
        let inline = html.matches(of: /<script>([\s\S]*?)<\/script>/).map { "'sha256-" + Data(SHA256.hash(data: Data($0.1.utf8))).base64EncodedString() + "'" }
        return ["default-src 'self'", "script-src 'self' " + inline.joined(separator: " "), "style-src 'self' 'unsafe-inline'",
                "img-src 'self' data: blob: https:", "font-src 'self' data:", "connect-src 'self'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'"].joined(separator: "; ")
    }
}

/// Everything the app asks of other sites: weather, places, news and events. The page hands its requests here, so they are not
/// subject to the browser rule that only lets a page read from sites that have named it.
enum Net {
    static let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.waitsForConnectivity = false
        config.timeoutIntervalForRequest = 30
        config.httpAdditionalHeaders = ["User-Agent": "Daylight/\(App.version) (iPhone app)"]
        config.urlCache = URLCache(memoryCapacity: 8 << 20, diskCapacity: 64 << 20)
        #if DEBUG
        if ProcessInfo.processInfo.environment["DAYLIGHT_OFFLINE"] != nil {      // for testing what the app does with no network: every request it makes fails
            config.connectionProxyDictionary = ["HTTPSEnable": 1, "HTTPSProxy": "127.0.0.1", "HTTPSPort": 9, "HTTPEnable": 1, "HTTPProxy": "127.0.0.1", "HTTPPort": 9]
            config.urlCache = nil
        }
        #endif
        return URLSession(configuration: config)
    }()

    private static let passed: Set<String> = ["accept", "content-type"]

    static func fetch(_ ask: [String: Any]) async throws -> [String: Any] {
        guard let address = ask["url"] as? String, let url = URL(string: address), url.scheme == "https", url.host != nil else { throw BridgeError("Only https addresses can be read") }
        let method = (ask["method"] as? String ?? "GET").uppercased()
        guard method == "GET" || method == "POST" else { throw BridgeError("Only GET and POST") }
        var request = URLRequest(url: url)
        request.httpMethod = method
        if let ms = ask["timeout"] as? Double, ms > 0 { request.timeoutInterval = ms / 1000 }
        if let body = ask["body"] as? String { request.httpBody = Data(body.utf8) }
        if ask["cache"] as? String == "no-store" { request.cachePolicy = .reloadIgnoringLocalCacheData }
        for (name, value) in ask["headers"] as? [String: String] ?? [:] where passed.contains(name.lowercased()) { request.setValue(value, forHTTPHeaderField: name) }
        let (body, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw BridgeError("No answer") }
        return ["status": http.statusCode, "type": http.value(forHTTPHeaderField: "Content-Type") ?? "", "body": String(decoding: body, as: UTF8.self)]
    }
}
