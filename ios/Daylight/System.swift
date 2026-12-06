import AppIntents
import CoreSpotlight
import Foundation
import UIKit

/// The ways into Daylight from outside it: iPhone search (Spotlight), Siri and the Shortcuts app, and the Home Screen menu on its icon.

/// Sends something that happened outside the page to the page, once there is one.
@MainActor
enum Router {
    static weak var web: WebViewController? { didSet { if let web { waiting.forEach(web.deliver); waiting = [] } } }
    private static var waiting: [[String: Any]] = []

    static func send(_ what: [String: Any]) {
        if let web { web.deliver(what) } else { waiting.append(what) }
    }
}

/// A few facts the app keeps for itself, in a small file in its own folder: where Daylight was last set (for Siri's answer) and what it has put in iPhone search.
enum Kept {
    private static let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("daylight-app.json")

    static func read() -> [String: Any] {
        (try? Data(contentsOf: file)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } ?? [:]
    }

    static func write(_ key: String, _ value: Any) {
        var all = read()
        all[key] = value
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONSerialization.data(withJSONObject: all).write(to: file, options: .atomic)
    }
}

/// Your saved places and your plans, findable from iPhone search. The index is on the phone and nowhere else.
enum Spotlight {
    /// `items` are what to show now; `keep` is everything that should stay findable (saved places in counties that are not loaded stay as they were).
    static func index(_ ask: [String: Any]) {
        let keep = Set(ask["keep"] as? [String] ?? []), known = Set(Kept.read()["search"] as? [String] ?? [])
        let entries = (ask["items"] as? [[String: Any]] ?? []).compactMap { item -> CSSearchableItem? in
            guard let id = item["id"] as? String, keep.contains(id), let title = item["title"] as? String else { return nil }
            let about = CSSearchableItemAttributeSet(contentType: .content)
            about.title = title
            about.contentDescription = item["text"] as? String
            if let lat = item["lat"] as? Double, let lon = item["lon"] as? Double {
                about.latitude = NSNumber(value: lat)
                about.longitude = NSNumber(value: lon)
            }
            return CSSearchableItem(uniqueIdentifier: id, domainIdentifier: "daylight", attributeSet: about)
        }
        let index = CSSearchableIndex.default(), gone = known.subtracting(keep)
        if !gone.isEmpty { index.deleteSearchableItems(withIdentifiers: Array(gone)) { _ in } }
        if !entries.isEmpty { index.indexSearchableItems(entries) { _ in } }
        Kept.write("search", Array(known.intersection(keep).union(entries.map(\.uniqueIdentifier))))
    }

    #if DEBUG
    /// The titles in Daylight's part of iPhone search that match, to check the index while testing.
    static func found(_ words: String) async -> [String] {
        let context = CSSearchQueryContext()
        context.fetchAttributes = ["title"]
        let query = CSSearchQuery(queryString: "title == \"*\(words)*\"c", queryContext: context)
        var titles: [String] = []
        do { for try await hit in query.results { titles.append(hit.item.attributeSet.title ?? hit.item.uniqueIdentifier) } } catch { titles.append("error: \(error)") }
        return titles
    }
    #endif

    /// The saved place or plan a search result stands for ("p:…" or "e:…"), if the activity is a tap on one of ours.
    static func tapped(_ activity: NSUserActivity) -> String? {
        activity.activityType == CSSearchableItemActionType ? activity.userInfo?[CSSearchableItemActivityIdentifier] as? String : nil
    }
}

// MARK: Siri and Shortcuts

enum Section: String, AppEnum {
    case guide, map, paper, events, mine

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Section"
    static let caseDisplayRepresentations: [Section: DisplayRepresentation] = [
        .guide: "Guide", .map: "Explore", .paper: "Paper", .events: "Happening", .mine: "Mine",
    ]
}

struct OpenSection: AppIntent {
    static let title: LocalizedStringResource = "Open Daylight"
    static let description = IntentDescription("Opens Daylight at the section you choose.")
    static let openAppWhenRun = true

    @Parameter(title: "Section", default: .guide)
    var section: Section

    func perform() async throws -> some IntentResult {
        let tab = section.rawValue
        await MainActor.run { Router.send(["tab": tab, "stay": true]) }
        return .result()
    }
}

struct LightLeft: AppIntent {
    static let title: LocalizedStringResource = "Daylight Left"
    static let description = IntentDescription("Says how much daylight is left today in the place Daylight is set to, and when the sun sets.")

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<String> {
        let words = await MainActor.run { Self.answer(at: Date()) }
        return .result(value: words, dialog: IntentDialog(stringLiteral: words))
    }

    /// Worked out on the phone from where Daylight was last set. Nothing is fetched.
    @MainActor static func answer(at now: Date) -> String {
        guard let here = Kept.read()["here"] as? [String: Any], let lat = here["lat"] as? Double, let lon = here["lon"] as? Double else {
            return "Open Daylight and choose where you are first."
        }
        let place = (here["name"] as? String).map { " in \($0)" } ?? ""
        let clock = { (date: Date) in date.formatted(date: .omitted, time: .shortened) }
        guard let today = Sun.times(lat: lat, lon: lon, on: now) else { return "The sun does not rise or set\(place) today." }
        if now < today.rise { return "The sun is not up yet\(place). It rises at \(clock(today.rise)) and sets at \(clock(today.set))." }
        if now < today.set {
            let minutes = Int(today.set.timeIntervalSince(now) / 60), hours = minutes / 60, rest = minutes % 60
            let left = hours > 0 ? "\(hours) hour\(hours == 1 ? "" : "s") \(rest) minute\(rest == 1 ? "" : "s")" : "\(rest) minute\(rest == 1 ? "" : "s")"
            return "\(left) of daylight left\(place). The sun sets at \(clock(today.set))."
        }
        let tomorrow = Sun.times(lat: lat, lon: lon, on: now.addingTimeInterval(86400))
        return "The sun is down\(place)." + (tomorrow.map { " It rises at \(clock($0.rise))." } ?? "")
    }
}

struct DaylightShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LightLeft(), phrases: ["How much \(.applicationName) is left", "\(.applicationName) left today"], shortTitle: "Daylight Left", systemImageName: "sun.horizon")
        AppShortcut(intent: OpenSection(), phrases: ["Open \(\.$section) in \(.applicationName)"], shortTitle: "Open a Section", systemImageName: "square.grid.2x2")
    }
}
