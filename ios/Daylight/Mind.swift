import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// The language model that is part of Apple Intelligence, running on the iPhone. Daylight uses it for two things:
/// a few sentences at the top of the paper, and answers to questions about the day (from Siri and Shortcuts).
/// It is given the day's facts as Daylight has them and told to use nothing else. Nothing leaves the phone.
/// Where there is no model (before iOS 26, an iPhone that cannot run it, Apple Intelligence turned off) Daylight does without.
nonisolated enum Mind {
    /// Why there is no answer from the model.
    struct Off: Error {
        var state: String
        var reason: String
    }

    /// "ready", or why not: "old" (before iOS 26), "device" (this iPhone cannot run it), "off" (Apple Intelligence is turned off), "loading" (the model is still downloading).
    static var state: String {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available: return "ready"
            case .unavailable(.deviceNotEligible): return "device"
            case .unavailable(.appleIntelligenceNotEnabled): return "off"
            case .unavailable(.modelNotReady): return "loading"
            case .unavailable: return "device"
            }
        }
        #endif
        return "old"
    }

    private static func off(_ state: String) -> Off {
        switch state {
        case "off": Off(state: state, reason: "Apple Intelligence is turned off on this iPhone.")
        case "loading": Off(state: state, reason: "Apple Intelligence is still getting ready on this iPhone.")
        case "refused": Off(state: state, reason: "Apple Intelligence did not answer that.")
        default: Off(state: state, reason: "This iPhone does not have Apple Intelligence.")
        }
    }

    /// The parts of the day's facts. A question is answered from the parts it is about,
    /// so that the small model on the phone does not answer a question about events with the forecast.
    enum Part: String, CaseIterable, Sendable { case weather, daylight, events, news, companies }

    /// The day's facts, one to a line, as the model is given them.
    static func facts(_ day: Day, now: Date = Date(), parts: Set<Part> = Set(Part.allCases), periods: Int = 3) -> String {
        var lines = ["Place: \(day.place.name)\(day.place.st.map { ", \($0)" } ?? "")", "Now: \(now.formatted(.dateTime.weekday(.wide).month(.wide).day().hour().minute()))"]
        let tomorrow = Calendar.current.startOfDay(for: now).addingTimeInterval(86400)
        let next = tomorrow.formatted(.dateTime.weekday(.wide))      // "Monday"
        if parts.contains(.weather) {
            for alert in day.alerts ?? [] { lines.append("Weather warning in effect: \(alert.event)") }
            if let weather = day.weather { lines.append("Weather now: \(weather)") }
            if let rain = day.wx?.rain { lines.append("Chance of rain today: \(Int(rain.rounded())) percent") }
            // "This Afternoon: …", "Tonight: …", "Monday: …"
            for period in (day.wx?.forecast ?? "").split(whereSeparator: \.isNewline).prefix(periods) {
                lines.append("Forecast for \(period.hasPrefix(next) ? "tomorrow, " : "")\(period)")
            }
        }
        if parts.contains(.daylight) { lines.append("Daylight: \(day.light(now))") }
        if parts.contains(.events) {
            let today = day.today(now)
            lines.append(today.isEmpty ? "Events for the rest of today: none listed" : "Events for the rest of today:")
            for e in today.prefix(10) { lines.append("- \(e.ad != true && e.start > now ? "starts at " : "")\(e.timing(now)): \(e.said)\(e.mine == true ? " (the person's own plan)" : "")") }
            let later = day.events(from: tomorrow, to: tomorrow.addingTimeInterval(2 * 86400))
            if !later.isEmpty { lines.append("Events in the two days after:") }
            for e in later.prefix(12) {
                let weekday = e.start.formatted(.dateTime.weekday(.wide))
                lines.append("- \(weekday == next ? "tomorrow, " : "")\(weekday) \(e.time): \(e.said)")
            }
        }
        if parts.contains(.news) {
            let stories = day.stories ?? []
            lines.append(stories.isEmpty ? "Headlines in the local paper: none" : "Headlines in the local paper, newest first:")
            for s in stories.prefix(8) { lines.append("- \(s.t)\((s.src ?? "").isEmpty ? "" : " (\(s.src ?? ""))")\((s.x ?? "").isEmpty ? "" : ": \(String((s.x ?? "").prefix(160)))")") }
        }
        if parts.contains(.companies) {
            let companies = day.companies ?? []
            if !companies.isEmpty { lines.append("Stock-exchange-listed companies with headquarters here: \(companies.prefix(15).map { "\($0.n) (\($0.t))" }.joined(separator: ", "))") }
        }
        return lines.joined(separator: "\n")
    }

    private static let rules = """
        You write for Daylight, an app about one county. You are given facts about the day there. Use only those facts. \
        Do not add advice, opinions, greetings or questions. Do not invent names, times, numbers or places. \
        Write one short paragraph of plain sentences, with no lists, no line breaks, no headings, no emoji and no exclamation marks.
        """

    /// Three sentences on the day, for the top of the paper: the weather, what is on, the main story.
    static func brief(_ day: Day) async throws -> String {
        let state = state
        guard state == "ready" else { throw off(state) }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            do {
                let session = LanguageModelSession(instructions: rules)
                let parts = try await session.respond(to: "Here are the facts.\n\(facts(day, periods: 1))\n\nWrite the three sentences.", generating: InBrief.self, options: GenerationOptions(temperature: 0.2)).content
                let words = [parts.weather, parts.events, parts.story].map(tidy).filter { !$0.isEmpty }.joined(separator: " ")
                guard !words.isEmpty else { throw off("refused") }
                return words
            } catch let off as Off { throw off } catch { throw off("refused") }
        }
        #endif
        throw off("old")
    }

    /// An answer to a question about the day. The model is first asked what the question is about, then given only those facts.
    static func answer(_ question: String, about day: Day) async throws -> String {
        let asked = String(question.prefix(400))
        let parts = await parts(of: asked)
        return try await say("Here are the facts.\n\(facts(day, parts: parts))\n\nAnswer this question from the facts only, in as few short sentences as it takes and at most three. Leave out every fact that does not answer the question. If the facts do not hold the answer, reply with exactly: Daylight does not have that.\nQuestion: \(asked)")
    }

    /// Which parts of the facts a question is about. All of them if the model does not say.
    static func parts(of question: String) async -> Set<Part> {
        let all = Set(Part.allCases)
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *), state == "ready" {
            let session = LanguageModelSession(instructions: "You sort questions about a day in one county by subject. Reply with the subjects only.")
            guard let about = try? await session.respond(to: "Question: \(question)", generating: About.self, options: GenerationOptions(temperature: 0)).content else { return all }
            let parts = Set(about.subjects.compactMap { Part(rawValue: "\($0)") })
            return parts.isEmpty ? all : parts
        }
        #endif
        return all
    }

    /// One line, no stray spaces, at most 320 characters ending on a whole sentence where there is one.
    private static func tidy(_ text: String) -> String {
        let flat = flatten(text)
        guard flat.count > 320 else { return flat }
        let cut = String(flat.prefix(320))
        return cut.lastIndex(of: ".").map { String(cut[...$0]) } ?? cut
    }

    /// The model's lines as one run of sentences: list marks dropped, a full stop where a line ended without one.
    static func flatten(_ text: String) -> String {
        text.split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: CharacterSet.whitespaces.union(CharacterSet(charactersIn: "-•*"))) }
            .filter { !$0.isEmpty }
            .map { ".!?:".contains($0.last ?? ".") ? $0 : $0 + "." }
            .joined(separator: " ")
    }

    private static func say(_ prompt: String) async throws -> String {
        let state = state
        guard state == "ready" else { throw off(state) }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            do {
                let session = LanguageModelSession(instructions: rules)
                let reply = try await session.respond(to: prompt, options: GenerationOptions(temperature: 0.2, maximumResponseTokens: 220))
                let words = tidy(reply.content)
                guard !words.isEmpty else { throw off("refused") }
                let none = "Daylight does not have that."      // said alone when the facts do not hold the answer; dropped when it trails a real one
                let rest = words.replacingOccurrences(of: none, with: "").trimmingCharacters(in: .whitespaces)
                return rest.isEmpty ? none : rest
            } catch let off as Off { throw off } catch { throw off("refused") }
        }
        #endif
        throw off("old")
    }
}

#if canImport(FoundationModels)
/// The shape the brief is asked for in, so that it is always three sentences and never a list.
@available(iOS 26.0, *)
@Generable
nonisolated struct InBrief {
    @Guide(description: "One sentence on today's weather. If a weather warning is in effect, name it first. Under 25 words.")
    var weather: String
    @Guide(description: "One sentence naming one or two of the events for the rest of today, with their times. If none are listed, say that nothing is listed for the rest of today. Under 30 words.")
    var events: String
    @Guide(description: "One sentence saying what the newest headline in the local paper reports, and which newsroom it is from. Empty if there are no headlines. Under 30 words.")
    var story: String
}

/// What a question is about, so that it can be answered from those facts alone.
@available(iOS 26.0, *)
@Generable
nonisolated struct About {
    @Generable
    enum Subject { case weather, daylight, events, news, companies }

    @Guide(description: "The one or two subjects the question is about. weather: rain, umbrella, temperature, wind, the forecast, what to wear. daylight: sunrise, sunset, how long it stays light. events: what is on, things to do, when and where something happens, the person's own plans. news: headlines, what the local paper reports. companies: businesses with headquarters here, stocks.", .maximumCount(2))
    var subjects: [Subject]
}
#endif
