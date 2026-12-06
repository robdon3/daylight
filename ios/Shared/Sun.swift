import Foundation

/// When the sun rises and sets at a place, for the answers Daylight gives outside the app (Siri and Shortcuts).
/// The same arithmetic as sunTimes() in app.js (the NOAA equations), so that the two give the same minute.
nonisolated enum Sun {
    /// Sunrise and sunset on the day of `day` at this place; nil where the sun does not rise or does not set that day.
    static func times(lat: Double, lon: Double, on day: Date) -> (rise: Date, set: Date)? {
        let calendar = Calendar.current, parts = calendar.dateComponents([.year, .month, .day], from: day)
        guard let dayOfYear = calendar.ordinality(of: .day, in: .year, for: day) else { return nil }
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(identifier: "UTC") ?? .gmt
        guard let base = utc.date(from: parts) else { return nil }      // midnight UTC of the local calendar day, as the page has it
        let g = 2 * Double.pi / 365 * Double(dayOfYear - 1)
        let eq = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
        let decl = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g)
        let la = lat * .pi / 180
        let x = cos(90.833 * .pi / 180) / (cos(la) * cos(decl)) - tan(la) * tan(decl)
        guard x >= -1, x <= 1 else { return nil }
        let ha = acos(x) * 180 / .pi
        return (base.addingTimeInterval((720 - 4 * (lon + ha) - eq) * 60), base.addingTimeInterval((720 - 4 * (lon - ha) - eq) * 60))
    }
}
