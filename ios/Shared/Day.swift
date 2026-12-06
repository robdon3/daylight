import Foundation

/// The day as Daylight last had it on screen: where it is set, the weather, what is on, the headlines, your saved places.
/// The page hands the app a copy whenever it changes. Siri, Shortcuts, the widgets and the on-device model answer from this copy,
/// so none of them needs the page or the network. It is kept on the phone, in the folder the app shares with its widgets.
nonisolated struct Day: Codable, Sendable {
    struct Place: Codable, Sendable {
        var name: String
        var county: String?
        var st: String?
        var fips: String?
        var lat: Double
        var lon: Double
    }
    struct Weather: Codable, Sendable {
        var temp: Double?
        var text: String?
        var hi: Double?
        var lo: Double?
        var rain: Double?
        var forecast: String?
    }
    struct Alert: Codable, Sendable {
        var event: String
        var headline: String?
    }
    struct Event: Codable, Sendable {
        var id: String
        var t: String
        var s: Double
        var e: Double
        var ad: Bool?
        var v: String?
        var mine: Bool?
        var g: String?
        var start: Date { Date(timeIntervalSince1970: s / 1000) }
        var end: Date { Date(timeIntervalSince1970: e / 1000) }
        /// "10:30 AM", or "all day".
        var time: String { ad == true ? "all day" : start.formatted(date: .omitted, time: .shortened) }
        /// Where it is, unless the title already says so ("Storytime at Central Library").
        var place: String {
            guard let v, !v.isEmpty, !t.localizedCaseInsensitiveContains(v) else { return "" }
            if let first = v.split(separator: " ").first, t.localizedCaseInsensitiveContains(" at \(first)") { return "" }      // "… at Courthouse", at Courthouse Library
            return v
        }
        /// "Storytime at Central Library".
        var said: String { place.isEmpty ? t : "\(t) at \(place)" }
        /// "10:30 AM", "all day", or "on now until 4:00 PM" for one that has begun.
        func timing(_ now: Date) -> String {
            ad == true || start > now ? time : "on now until \(end.formatted(date: .omitted, time: .shortened))"
        }
    }
    struct Story: Codable, Sendable {
        var t: String
        var x: String?
        var u: String
        var src: String?
        var at: Double?
    }
    struct Spot: Codable, Sendable {
        var id: String
        var name: String
        var kind: String?
        var addr: String?
        var lat: Double
        var lon: Double
    }
    struct Company: Codable, Sendable {
        var t: String
        var n: String
    }

    var at: Double
    var place: Place
    var wx: Weather?
    var alerts: [Alert]?
    var events: [Event]?
    var stories: [Story]?
    var saved: [Spot]?
    var companies: [Company]?

    var taken: Date { Date(timeIntervalSince1970: at / 1000) }

    // MARK: Where it is kept

    static let group = "group.io.github.robdon3.daylight"

    /// The folder the app and its widgets both read. Without the shared folder (a build signed with no app group) the app's own folder is used, and the widgets say to open Daylight.
    static var folder: URL {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
            ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    }
    private static var file: URL { folder.appendingPathComponent("day.json") }

    static func read() -> Day? {
        (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(Day.self, from: $0) }
    }

    /// Keeps what the page sent, if it reads as a day. Returns whether it did.
    @discardableResult static func keep(_ json: Data) -> Bool {
        guard (try? JSONDecoder().decode(Day.self, from: json)) != nil else { return false }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return (try? json.write(to: file, options: .atomic)) != nil
    }

    // MARK: Places opened lately

    private static var seenFile: URL { folder.appendingPathComponent("seen.json") }

    /// The places whose sheets were opened lately, newest first. Siri can be asked about "this place" while one is open, and for a while after.
    static func seen() -> [Spot] {
        (try? Data(contentsOf: seenFile)).flatMap { try? JSONDecoder().decode([Spot].self, from: $0) } ?? []
    }

    static func see(_ spot: Spot) {
        let list = [spot] + seen().filter { $0.id != spot.id }.prefix(29)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? JSONEncoder().encode(list).write(to: seenFile, options: .atomic)
    }

    // MARK: What it says

    /// Events that are still to come or under way within a span of time, soonest first.
    func events(from: Date, to: Date) -> [Event] {
        (events ?? []).filter { $0.end > from && $0.start < to }.sorted { $0.s < $1.s }
    }

    func today(_ now: Date = Date()) -> [Event] {
        events(from: now, to: Calendar.current.startOfDay(for: now).addingTimeInterval(86400))
    }

    /// "2 hours 5 minutes of daylight left. The sun sets at 4:46 PM." Worked out on the phone for the place Daylight is set to.
    func light(_ now: Date = Date()) -> String {
        let clock = { (date: Date) in date.formatted(date: .omitted, time: .shortened) }
        guard let sun = Sun.times(lat: place.lat, lon: place.lon, on: now) else { return "The sun does not rise or set today." }
        if now < sun.rise { return "The sun rises at \(clock(sun.rise)) and sets at \(clock(sun.set))." }
        if now < sun.set { return "\(Self.span(sun.set.timeIntervalSince(now))) of daylight left. The sun sets at \(clock(sun.set))." }
        let next = Sun.times(lat: place.lat, lon: place.lon, on: now.addingTimeInterval(86400))
        return "The sun is down." + (next.map { " It rises at \(clock($0.rise))." } ?? "")
    }

    /// "2 hours 5 minutes", "41 minutes".
    static func span(_ seconds: TimeInterval) -> String {
        let minutes = max(0, Int(seconds / 60)), hours = minutes / 60, rest = minutes % 60
        let m = "\(rest) minute\(rest == 1 ? "" : "s")"
        return hours > 0 ? "\(hours) hour\(hours == 1 ? "" : "s") \(m)" : m
    }

    /// "52° and partly cloudy. High 58, low 41."
    var weather: String? {
        guard let wx, let temp = wx.temp else { return nil }
        var line = "\(Int(temp.rounded()))°" + (wx.text.map { " and \($0)" } ?? "") + "."
        if let hi = wx.hi, let lo = wx.lo { line += " High \(Int(hi.rounded())), low \(Int(lo.rounded()))." }
        return line
    }

    /// How old this copy is, when that matters: "As of 9:14 AM." or "As of Tuesday."; nothing if it is under an hour old.
    func age(_ now: Date = Date()) -> String? {
        let old = now.timeIntervalSince(taken)
        if old < 3600 { return nil }
        if Calendar.current.isDate(taken, inSameDayAs: now) { return "As of \(taken.formatted(date: .omitted, time: .shortened))." }
        return "As of \(taken.formatted(.dateTime.weekday(.wide)))."
    }
}
