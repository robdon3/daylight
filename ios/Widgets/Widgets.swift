import SwiftUI
import WidgetKit

/// Daylight on the Home Screen, the Lock Screen and StandBy. The widgets read the copy of the day the app keeps (Shared/Day.swift)
/// and work out the sun themselves, so they fetch nothing and stay right between visits to the app.

@main
struct DaylightWidgets: WidgetBundle {
    var body: some Widget {
        LightWidget()
        TodayWidget()
    }
}

// MARK: When the widgets change

struct Moment: TimelineEntry {
    let date: Date
    let day: Day?
}

/// The moments the words change: sunrise, sunset, midnight, the start and end of each of today's events, and every half hour besides.
struct Moments: TimelineProvider {
    func placeholder(in context: Context) -> Moment { Moment(date: Date(), day: Day.read()) }

    func getSnapshot(in context: Context, completion: @escaping @Sendable (Moment) -> Void) {
        completion(Moment(date: Date(), day: Day.read()))
    }

    func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<Moment>) -> Void) {
        let day = Day.read(), now = Date(), until = now.addingTimeInterval(8 * 3600)
        var dates: [Date] = stride(from: 1800.0, to: 8 * 3600, by: 1800).map { now.addingTimeInterval($0) }
        if let day {
            for ahead in [0.0, 86400] {
                if let sun = Sun.times(lat: day.place.lat, lon: day.place.lon, on: now.addingTimeInterval(ahead)) { dates += [sun.rise, sun.set] }
            }
            dates.append(Calendar.current.startOfDay(for: now).addingTimeInterval(86400))
            for event in day.today(now) { dates += [event.start, event.end] }
        }
        let after = Set(dates.map { $0.addingTimeInterval(1) }).filter { $0 > now && $0 < until }.sorted().prefix(40)      // a second past each, so the new state is the true one
        completion(Timeline(entries: [Moment(date: now, day: day)] + after.map { Moment(date: $0, day: day) }, policy: .after(until)))
    }
}

// MARK: What the sun is doing

enum Sky {
    case rising(Date, set: Date)              // before sunrise
    case up(rise: Date, set: Date)
    case down(next: Date?)
    case never                                // no sunrise or no sunset today

    init(_ day: Day, at now: Date) {
        guard let sun = Sun.times(lat: day.place.lat, lon: day.place.lon, on: now) else { self = .never; return }
        if now < sun.rise { self = .rising(sun.rise, set: sun.set) }
        else if now < sun.set { self = .up(rise: sun.rise, set: sun.set) }
        else { self = .down(next: Sun.times(lat: day.place.lat, lon: day.place.lon, on: now.addingTimeInterval(86400))?.rise) }
    }

    var isDay: Bool { if case .up = self { true } else { false } }
}

private func clock(_ date: Date) -> String { date.formatted(date: .omitted, time: .shortened) }
/// "On now until 4:00 PM": a line that stands alone starts with a capital.
private func first(_ line: String) -> String { line.prefix(1).uppercased() + line.dropFirst() }

/// Light by day and dark after sunset, as the app is.
private struct Paper {
    let day: Bool
    var back: Color { day ? Color(red: 0.96, green: 0.94, blue: 0.89) : Color(red: 0.055, green: 0.07, blue: 0.125) }
    var ink: Color { day ? Color(red: 0.12, green: 0.11, blue: 0.09) : Color(red: 0.94, green: 0.93, blue: 0.9) }
    var quiet: Color { ink.opacity(0.62) }
    var sun: Color { day ? Color(red: 0.54, green: 0.35, blue: 0) : Color(red: 1, green: 0.79, blue: 0.29) }
}

/// The light left, in words that keep themselves current: the system redraws the count as the minutes pass.
private struct LightLines: View {
    let sky: Sky
    let now: Date
    let paper: Paper
    var big: Font = .title2.weight(.semibold)

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            switch sky {
            case let .up(rise, set):
                Text(set, style: .relative).font(big).foregroundStyle(paper.ink).minimumScaleFactor(0.6).lineLimit(1)
                Text("of daylight left").font(.caption).foregroundStyle(paper.quiet)
                ProgressView(timerInterval: rise...set, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                    .progressViewStyle(.linear).tint(paper.sun).padding(.vertical, 2)
                Text("Sunset \(clock(set))").font(.caption.weight(.medium)).foregroundStyle(paper.ink)
            case let .rising(rise, set):
                Text(clock(rise)).font(big).foregroundStyle(paper.ink).minimumScaleFactor(0.6).lineLimit(1)
                Text("sunrise, in \(Text(rise, style: .relative))").font(.caption).foregroundStyle(paper.quiet).lineLimit(2)
                Text("Sunset \(clock(set))").font(.caption.weight(.medium)).foregroundStyle(paper.ink)
            case let .down(next):
                Text("Sun is down").font(big).foregroundStyle(paper.ink).minimumScaleFactor(0.6).lineLimit(1)
                if let next { Text("Sunrise \(clock(next))").font(.caption.weight(.medium)).foregroundStyle(paper.ink) }
            case .never:
                Text("No sunrise or sunset today").font(.headline).foregroundStyle(paper.ink)
            }
        }
    }
}

private struct Unset: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: "sun.horizon").font(.title2)
            Text("Open Daylight and choose where you are.").font(.caption)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

// MARK: Daylight left

struct LightWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "light", provider: Moments()) { LightView(moment: $0) }
            .configurationDisplayName("Daylight Left")
            .description("How much daylight is left where Daylight is set, and when the sun sets.")
            .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline, .accessoryCircular])
    }
}

struct LightView: View {
    @Environment(\.widgetFamily) private var family
    let moment: Moment

    var body: some View {
        if let day = moment.day {
            let sky = Sky(day, at: moment.date), paper = Paper(day: sky.isDay)
            switch family {
            case .accessoryInline:
                switch sky {
                case let .up(_, set): Text("\(Image(systemName: "sun.max")) \(Text(set, style: .relative)) of light")
                case let .rising(rise, _): Text("\(Image(systemName: "sunrise")) Sunrise \(clock(rise))")
                case let .down(next): Text("\(Image(systemName: "moon")) \(next.map { "Sunrise \(clock($0))" } ?? "Sun is down")")
                case .never: Text("Daylight")
                }
            case .accessoryCircular:
                Group {
                    if case let .up(rise, set) = sky {
                        ProgressView(timerInterval: rise...set, countsDown: false) { EmptyView() } currentValueLabel: { Image(systemName: "sun.max.fill") }
                            .progressViewStyle(.circular)
                    } else {
                        ZStack { AccessoryWidgetBackground(); Image(systemName: "moon.stars").font(.title3) }
                    }
                }
                .containerBackground(for: .widget) { Color.clear }
                .widgetURL(URL(string: "daylight://tab/guide"))
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text(day.place.name).font(.caption2).textCase(.uppercase).lineLimit(1)
                    switch sky {
                    case let .up(_, set):
                        Text("\(Text(set, style: .relative)) of light").font(.headline).lineLimit(1).minimumScaleFactor(0.7)
                        Text("Sunset \(clock(set))").font(.caption)
                    case let .rising(rise, set):
                        Text("Sunrise \(clock(rise))").font(.headline)
                        Text("Sunset \(clock(set))").font(.caption)
                    case let .down(next):
                        Text("Sun is down").font(.headline)
                        if let next { Text("Sunrise \(clock(next))").font(.caption) }
                    case .never:
                        Text("No sunrise or sunset today").font(.caption)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .containerBackground(for: .widget) { Color.clear }
                .widgetURL(URL(string: "daylight://tab/guide"))
            default:
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 5) {
                        Image(systemName: sky.isDay ? "sun.max.fill" : "moon.stars.fill").foregroundStyle(paper.sun)
                        Text(day.place.name).font(.caption2.weight(.semibold)).textCase(.uppercase).foregroundStyle(paper.quiet).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    Spacer(minLength: 0)
                    LightLines(sky: sky, now: moment.date, paper: paper)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                .containerBackground(for: .widget) { paper.back }
                .widgetURL(URL(string: "daylight://tab/guide"))
            }
        } else {
            Unset().containerBackground(for: .widget) { Color(red: 0.055, green: 0.07, blue: 0.125) }.foregroundStyle(.white)
        }
    }
}

// MARK: Today

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "today", provider: Moments()) { TodayView(moment: $0) }
            .configurationDisplayName("Today")
            .description("The daylight left, the weather, what is on next and the top story, as Daylight last had them.")
            .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct TodayView: View {
    @Environment(\.widgetFamily) private var family
    let moment: Moment

    var body: some View {
        if let day = moment.day {
            let sky = Sky(day, at: moment.date), paper = Paper(day: sky.isDay), large = family == .systemLarge
            let today = day.today(moment.date)
            let events = Array((today.filter { $0.start > moment.date } + today.filter { $0.start <= moment.date }).prefix(large ? 5 : 2))      // what is next, then what is already on
            let stories = Array((day.stories ?? []).prefix(large ? 3 : 1))
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .top, spacing: 14) {
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(spacing: 5) {
                            Image(systemName: sky.isDay ? "sun.max.fill" : "moon.stars.fill").foregroundStyle(paper.sun)
                            Text(day.place.name).font(.caption2.weight(.semibold)).textCase(.uppercase).foregroundStyle(paper.quiet).lineLimit(1).minimumScaleFactor(0.7)
                        }
                        LightLines(sky: sky, now: moment.date, paper: paper, big: .title3.weight(.semibold))
                        if let weather = day.wx, let temp = weather.temp, moment.date.timeIntervalSince(day.taken) < 3 * 3600 {      // weather older than three hours is not shown as now
                            Text("\(Int(temp.rounded()))°\(weather.text.map { " \($0)" } ?? "")").font(.caption).foregroundStyle(paper.quiet).lineLimit(1)
                        }
                    }
                    .frame(maxWidth: 132, alignment: .leading)
                    VStack(alignment: .leading, spacing: 6) {
                        if events.isEmpty {
                            Text("Nothing more is listed today.").font(.caption).foregroundStyle(paper.quiet)
                        }
                        ForEach(events, id: \.id) { event in
                            Link(destination: URL(string: "daylight://event/\(event.id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "")") ?? URL(string: "daylight://tab/events")!) {
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(first(event.timing(moment.date))).font(.caption2.weight(.semibold)).foregroundStyle(paper.sun)
                                    Text(event.t).font(.caption).foregroundStyle(paper.ink).lineLimit(large ? 2 : 1)
                                }
                            }
                        }
                        if !large, let story = stories.first {
                            Divider().overlay(paper.quiet.opacity(0.4))
                            Link(destination: URL(string: "daylight://tab/paper")!) {
                                Text(story.t).font(.caption).foregroundStyle(paper.ink).lineLimit(2)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if large {
                    Divider().overlay(paper.quiet.opacity(0.4))
                    Text("The paper").font(.caption2.weight(.semibold)).textCase(.uppercase).foregroundStyle(paper.quiet)
                    ForEach(stories, id: \.u) { story in
                        Link(destination: URL(string: "daylight://tab/paper")!) {
                            VStack(alignment: .leading, spacing: 1) {
                                Text(story.t).font(.caption).foregroundStyle(paper.ink).lineLimit(2)
                                if let source = story.src, !source.isEmpty { Text(source).font(.caption2).foregroundStyle(paper.quiet) }
                            }
                        }
                    }
                    if stories.isEmpty { Text("Open the Paper section to fetch today's.").font(.caption).foregroundStyle(paper.quiet) }
                    Spacer(minLength: 0)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .containerBackground(for: .widget) { paper.back }
            .widgetURL(URL(string: "daylight://tab/guide"))
        } else {
            Unset().containerBackground(for: .widget) { Color(red: 0.055, green: 0.07, blue: 0.125) }.foregroundStyle(.white)
        }
    }
}
