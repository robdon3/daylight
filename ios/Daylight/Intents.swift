import AppIntents
import Foundation
import SwiftUI

/// What the rest of the iPhone can ask Daylight to do: Siri, Apple Intelligence, the Shortcuts app, Spotlight and the Action button all come through here.
/// Every answer is made from the copy of the day the page last handed the app (Day), so none of them needs the page or the network.

// MARK: The things Daylight knows about

/// An event from the local calendars, or one of your own plans.
struct EventEntity: AppEntity {
    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Event")
    static let defaultQuery = EventQuery()

    let id: String
    @Property(title: "Title") var title: String
    @Property(title: "Starts") var starts: Date
    @Property(title: "Ends") var ends: Date
    @Property(title: "Where") var venue: String
    @Property(title: "All Day") var allDay: Bool
    @Property(title: "My Plan") var mine: Bool

    init(_ e: Day.Event) {
        id = e.id
        title = e.t; starts = e.start; ends = e.end; venue = e.v ?? ""; allDay = e.ad == true; mine = e.mine == true
    }

    var displayRepresentation: DisplayRepresentation {
        let day = starts.formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day())
        let time = allDay ? "all day" : starts.formatted(date: .omitted, time: .shortened)
        return DisplayRepresentation(title: "\(title)", subtitle: "\([day, time, venue].filter { !$0.isEmpty }.joined(separator: " · "))", image: .init(systemName: mine ? "person.2" : "calendar"))
    }
}

struct EventQuery: EntityStringQuery {
    func entities(for identifiers: [String]) async throws -> [EventEntity] {
        let wanted = Set(identifiers)
        return (Day.read()?.events ?? []).filter { wanted.contains($0.id) }.map(EventEntity.init)
    }

    func entities(matching string: String) async throws -> [EventEntity] {
        (Day.read()?.events ?? []).filter { $0.t.localizedCaseInsensitiveContains(string) || ($0.v ?? "").localizedCaseInsensitiveContains(string) }.prefix(30).map(EventEntity.init)
    }

    func suggestedEntities() async throws -> [EventEntity] {
        guard let day = Day.read() else { return [] }
        return day.events(from: Date(), to: .distantFuture).prefix(20).map(EventEntity.init)
    }
}

/// A place you saved, or one you opened lately.
struct PlaceEntity: AppEntity {
    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Place")
    static let defaultQuery = PlaceQuery()

    let id: String
    @Property(title: "Name") var name: String
    @Property(title: "Kind") var kind: String
    @Property(title: "Address") var address: String
    @Property(title: "Latitude") var latitude: Double
    @Property(title: "Longitude") var longitude: Double

    init(_ p: Day.Spot) {
        id = p.id
        name = p.name; kind = p.kind ?? ""; address = p.addr ?? ""; latitude = p.lat; longitude = p.lon
    }

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(name)", subtitle: "\([kind, address].filter { !$0.isEmpty }.joined(separator: " · "))", image: .init(systemName: "mappin.and.ellipse"))
    }
}

struct PlaceQuery: EntityStringQuery {
    /// Saved places first, then the ones opened lately that are not saved.
    private static func all() -> [Day.Spot] {
        let saved = Day.read()?.saved ?? [], have = Set(saved.map(\.id))
        return saved + Day.seen().filter { !have.contains($0.id) }
    }

    func entities(for identifiers: [String]) async throws -> [PlaceEntity] {
        let wanted = Set(identifiers)
        return Self.all().filter { wanted.contains($0.id) }.map(PlaceEntity.init)
    }

    func entities(matching string: String) async throws -> [PlaceEntity] {
        Self.all().filter { $0.name.localizedCaseInsensitiveContains(string) }.prefix(30).map(PlaceEntity.init)
    }

    func suggestedEntities() async throws -> [PlaceEntity] {
        (Day.read()?.saved ?? []).prefix(30).map(PlaceEntity.init)
    }
}

/// A story in today's paper. Its address on the newsroom's site is what identifies it.
struct StoryEntity: AppEntity {
    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Story")
    static let defaultQuery = StoryQuery()

    let id: String
    @Property(title: "Headline") var headline: String
    @Property(title: "Newsroom") var newsroom: String
    @Property(title: "Summary") var summary: String
    @Property(title: "Link") var link: URL?
    @Property(title: "Published") var published: Date?

    init(_ s: Day.Story) {
        id = s.u
        headline = s.t; newsroom = s.src ?? ""; summary = s.x ?? ""; link = URL(string: s.u)
        published = s.at.map { Date(timeIntervalSince1970: $0 / 1000) }
    }

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(headline)", subtitle: "\(newsroom)", image: .init(systemName: "newspaper"))
    }
}

struct StoryQuery: EntityStringQuery {
    func entities(for identifiers: [String]) async throws -> [StoryEntity] {
        let wanted = Set(identifiers)
        return (Day.read()?.stories ?? []).filter { wanted.contains($0.u) }.map(StoryEntity.init)
    }

    func entities(matching string: String) async throws -> [StoryEntity] {
        (Day.read()?.stories ?? []).filter { $0.t.localizedCaseInsensitiveContains(string) }.map(StoryEntity.init)
    }

    func suggestedEntities() async throws -> [StoryEntity] {
        (Day.read()?.stories ?? []).map(StoryEntity.init)
    }
}

/// The spans of time the Happening section has. The raw values are kept in people's saved shortcuts: add to them, never rename.
nonisolated enum Span: String, AppEnum {
    case today, tomorrow, weekend, week

    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Time Span")
    static let caseDisplayRepresentations: [Span: DisplayRepresentation] = [
        .today: "today", .tomorrow: "tomorrow", .weekend: "this weekend", .week: "this week",
    ]

    /// The same spans as the page's rangeOf().
    func range(_ now: Date = Date()) -> (from: Date, to: Date) {
        let calendar = Calendar.current, start = calendar.startOfDay(for: now), day = { (n: Int) in calendar.date(byAdding: .day, value: n, to: start) ?? start }
        switch self {
        case .today: return (now, day(1))
        case .tomorrow: return (day(1), day(2))
        case .week: return (now, day(8))
        case .weekend:
            let weekday = calendar.component(.weekday, from: now)      // 1 is Sunday, 7 is Saturday
            let saturday = weekday == 1 ? day(-1) : day(7 - weekday)
            return (weekday == 1 || weekday == 7 ? now : saturday, calendar.date(byAdding: .day, value: 2, to: saturday) ?? saturday)
        }
    }

    var words: String { Self.caseDisplayRepresentations[self].map { String(localized: $0.title) } ?? rawValue }
}

/// Said when Daylight has not been set to a place yet, so there is no day to answer from.
nonisolated enum Missing: Error, CustomLocalizedStringResourceConvertible {
    case day
    var localizedStringResource: LocalizedStringResource { "Open Daylight and choose where you are first." }
}

nonisolated private func theDay() throws -> Day {
    guard let day = Day.read() else { throw Missing.day }
    return day
}

// MARK: Answers

struct TodayBrief: AppIntent {
    static let title: LocalizedStringResource = "Today in Daylight"
    static let description = IntentDescription("The day where Daylight is set: weather warnings, the weather, the daylight left, what is on and the top story.")

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<String> & ShowsSnippetView {
        let day = try theDay(), lines = Brief.lines(day)
        let words = lines.map(\.text).joined(separator: " ")
        // spoken in full; where the card is on screen the card says it, under one line
        return .result(value: words, dialog: IntentDialog(full: "\(words)", supporting: "Today in \(day.place.name)."), view: Card(title: day.place.name, rows: lines.map { Card.Row(symbol: $0.symbol, text: $0.text) }))
    }
}

struct WhatsOn: AppIntent {
    static let title: LocalizedStringResource = "What’s Happening"
    static let description = IntentDescription("Lists what is on where Daylight is set: the local calendars and your own plans.")

    @Parameter(title: "When", default: .today)
    var when: Span

    static var parameterSummary: some ParameterSummary { Summary("What’s happening \(\.$when)") }

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<[EventEntity]> & ShowsSnippetView {
        let day = try theDay(), range = when.range(), found = day.events(from: range.from, to: range.to)
        let now = Date()
        let stamp = { (e: Day.Event) in when == .today ? e.timing(now) : when == .tomorrow ? e.time : "\(e.start.formatted(.dateTime.weekday(.wide))) \(e.time)" }
        let head = found.isEmpty ? "Nothing is listed \(when.words) in \(day.place.name)." : "\(found.count) listed \(when.words) in \(day.place.name)."
        var words = head
        for e in found.prefix(3) { words += " \(stamp(e)): \(e.said)." }
        if found.count > 3 { words += " And \(found.count - 3) more." }
        if let age = day.age() { words += " \(age)" }
        let rows = found.prefix(6).map { Card.Row(symbol: $0.mine == true ? "person.2" : "calendar", text: $0.t, detail: [stamp($0), $0.place].filter { !$0.isEmpty }.joined(separator: " · ")) }
        return .result(value: found.map(EventEntity.init), dialog: IntentDialog(full: "\(words)", supporting: "\(head)"), view: Card(title: "Happening \(when.words)", rows: rows, more: found.count > 6 ? "\(found.count - 6) more in Daylight" : nil))
    }
}

struct Headlines: AppIntent {
    static let title: LocalizedStringResource = "Headlines"
    static let description = IntentDescription("The newest stories in Daylight’s paper, from the local newsrooms of the place it is set to.")

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<[StoryEntity]> & ShowsSnippetView {
        let day = try theDay(), stories = day.stories ?? []
        let head = stories.isEmpty ? "Daylight has no paper for \(day.place.name) yet. Open the Paper section to fetch it." : "From the paper in \(day.place.name)."
        var words = head
        for s in stories.prefix(3) { words += " \(s.t)\(s.t.last.map { ".!?".contains($0) } == true ? "" : ".")\((s.src ?? "").isEmpty ? "" : " \(s.src ?? "").")" }
        if !stories.isEmpty, let age = day.age() { words += " \(age)" }
        let rows = stories.prefix(5).map { Card.Row(symbol: "newspaper", text: $0.t, detail: $0.src ?? "") }
        return .result(value: stories.map(StoryEntity.init), dialog: IntentDialog(full: "\(words)", supporting: "\(head)"), view: Card(title: "The paper · \(day.place.name)", rows: rows, more: stories.count > 5 ? "\(stories.count - 5) more in Daylight" : nil))
    }
}

struct SunTimes: AppIntent {
    static let title: LocalizedStringResource = "Sunrise and Sunset"
    static let description = IntentDescription("When the sun rises and sets where Daylight is set, on any day. Worked out on the phone; gives the sunset to the next step of a shortcut.")

    @Parameter(title: "Day")
    var date: Date?

    static var parameterSummary: some ParameterSummary { Summary("Sunrise and sunset on \(\.$date)") }

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<Date?> & ShowsSnippetView {
        let day = try theDay(), on = date ?? Date()
        let which = Calendar.current.isDateInToday(on) ? "Today" : on.formatted(.dateTime.weekday(.wide).month(.wide).day())
        let head = "\(which) in \(day.place.name)"
        guard let sun = Sun.times(lat: day.place.lat, lon: day.place.lon, on: on) else {
            let words = "The sun does not rise or set in \(day.place.name) that day."
            return .result(value: nil, dialog: IntentDialog(full: "\(words)", supporting: "\(head)."), view: Card(title: head, rows: [Card.Row(symbol: "sun.horizon", text: words)]))
        }
        let clock = { (d: Date) in d.formatted(date: .omitted, time: .shortened) }
        let light = Day.span(sun.set.timeIntervalSince(sun.rise))
        let rows = [Card.Row(symbol: "sunrise", text: "Sunrise \(clock(sun.rise))"), Card.Row(symbol: "sunset", text: "Sunset \(clock(sun.set))"), Card.Row(symbol: "sun.max", text: "\(light) of daylight")]
        return .result(value: sun.set, dialog: IntentDialog(full: "\(head) the sun rises at \(clock(sun.rise)) and sets at \(clock(sun.set)): \(light) of daylight.", supporting: "\(head)."), view: Card(title: head, rows: rows))
    }
}

/// A question about the day, answered by the model that is part of Apple Intelligence, on the phone, from the day's facts and nothing else.
struct AskDaylight: AppIntent {
    static let title: LocalizedStringResource = "Ask About Today"
    static let description = IntentDescription("Answers a question about today where Daylight is set, using Apple Intelligence on this iPhone and only what Daylight has: the weather, the daylight, the events and the headlines.")

    @Parameter(title: "Question", requestValueDialog: "What do you want to know about today?")
    var question: String

    static var parameterSummary: some ParameterSummary { Summary("Ask Daylight \(\.$question)") }

    func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<String> & ShowsSnippetView {
        let day = try theDay()
        var words: String, note = "Written on this iPhone by Apple Intelligence from what Daylight has. It can be wrong.", symbol = "sparkles"
        do { words = try await Mind.answer(question, about: day) }
        catch let off as Mind.Off {
            words = "\(off.reason) Here is the day as Daylight has it. \(Brief.lines(day).map(\.text).joined(separator: " "))"
            note = ""; symbol = "sun.max"
        }
        return .result(value: words, dialog: IntentDialog(full: "\(words)", supporting: "\(day.place.name), today."), view: Card(title: question, rows: [Card.Row(symbol: symbol, text: words)], more: note.isEmpty ? nil : note))
    }
}

// MARK: Opening things

struct OpenPlace: OpenIntent {
    static let title: LocalizedStringResource = "Open Place"
    static let description = IntentDescription("Opens one of your saved places in Daylight.")

    @Parameter(title: "Place")
    var target: PlaceEntity

    func perform() async throws -> some IntentResult {
        let id = target.id
        await MainActor.run { Router.send(["open": "p:\(id)"]) }
        return .result()
    }
}

struct OpenEvent: OpenIntent {
    static let title: LocalizedStringResource = "Open Event"
    static let description = IntentDescription("Opens an event or one of your plans in Daylight.")

    @Parameter(title: "Event")
    var target: EventEntity

    func perform() async throws -> some IntentResult {
        let id = target.id
        await MainActor.run { Router.send(["open": "e:\(id)"]) }
        return .result()
    }
}

struct OpenStory: OpenIntent {
    static let title: LocalizedStringResource = "Open Story"
    static let description = IntentDescription("Opens a story from Daylight’s paper on its newsroom’s site.")

    @Parameter(title: "Story")
    var target: StoryEntity

    func perform() async throws -> some IntentResult {
        let link = target.id
        await MainActor.run { Router.send(["tab": "paper", "stay": true, "link": link]) }
        return .result()
    }
}

struct DaylightShortcuts: AppShortcutsProvider {
    static let shortcutTileColor: ShortcutTileColor = .navy

    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LightLeft(), phrases: ["How much \(.applicationName) is left", "\(.applicationName) left today"], shortTitle: "Daylight Left", systemImageName: "sun.horizon")
        AppShortcut(intent: TodayBrief(), phrases: ["Today in \(.applicationName)", "Brief me in \(.applicationName)"], shortTitle: "Today", systemImageName: "sun.max")
        AppShortcut(intent: WhatsOn(), phrases: ["What’s happening in \(.applicationName)", "What’s happening \(\.$when) in \(.applicationName)"], shortTitle: "What’s Happening", systemImageName: "calendar")
        AppShortcut(intent: Headlines(), phrases: ["Headlines in \(.applicationName)", "Read the paper in \(.applicationName)"], shortTitle: "Headlines", systemImageName: "newspaper")
        AppShortcut(intent: AskDaylight(), phrases: ["Ask \(.applicationName)", "Ask \(.applicationName) about today"], shortTitle: "Ask About Today", systemImageName: "sparkles")
        AppShortcut(intent: SunTimes(), phrases: ["Sunset in \(.applicationName)", "Sunrise and sunset in \(.applicationName)"], shortTitle: "Sunrise and Sunset", systemImageName: "sunset")
        AppShortcut(intent: OpenPlace(), phrases: ["Show \(\.$target) in \(.applicationName)"], shortTitle: "Open a Saved Place", systemImageName: "mappin.and.ellipse")
        AppShortcut(intent: OpenSection(), phrases: ["Open \(\.$section) in \(.applicationName)"], shortTitle: "Open a Section", systemImageName: "square.grid.2x2")
    }
}

// MARK: How an answer looks

/// The day in a few plain lines. Siri says them; the card and the widgets show them.
nonisolated enum Brief {
    struct Line: Sendable { var symbol: String; var text: String }

    static func lines(_ day: Day, now: Date = Date()) -> [Line] {
        var lines: [Line] = []
        for alert in (day.alerts ?? []).prefix(2) { lines.append(Line(symbol: "exclamationmark.triangle", text: "Weather warning: \(alert.event).")) }
        if let weather = day.weather { lines.append(Line(symbol: "thermometer.medium", text: weather)) }
        lines.append(Line(symbol: "sun.horizon", text: day.light(now)))
        let today = day.today(now)
        if let next = today.first {
            let count = today.count == 1 ? "1 thing is listed today" : "\(today.count) things are listed today"
            lines.append(Line(symbol: "calendar", text: "\(count). \(next.start > now ? "Next" : "First"): \(next.said), \(next.timing(now))."))
        } else if day.events != nil {
            lines.append(Line(symbol: "calendar", text: "Nothing is listed for the rest of today."))
        }
        if let top = day.stories?.first { lines.append(Line(symbol: "newspaper", text: "In the paper: \(top.t)\(top.t.last.map { ".!?".contains($0) } == true ? "" : ".")\((top.src ?? "").isEmpty ? "" : " \(top.src ?? "").")")) }
        if let age = day.age(now) { lines.append(Line(symbol: "clock", text: age)) }
        return lines
    }
}

/// The card Siri, Spotlight and Shortcuts show under an answer.
struct Card: View {
    struct Row: Identifiable {
        let id = UUID()
        var symbol: String
        var text: String
        var detail = ""
    }

    var title: String
    var rows: [Row]
    var more: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.headline)
            ForEach(rows) { row in
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    Image(systemName: row.symbol).frame(width: 22).foregroundStyle(.secondary)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(row.text).font(.subheadline)
                        if !row.detail.isEmpty { Text(row.detail).font(.caption).foregroundStyle(.secondary) }
                    }
                }
            }
            if let more { Text(more).font(.caption).foregroundStyle(.secondary) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }
}
