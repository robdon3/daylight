import CoreLocation

/// Where the phone is, for the page. The page asks through `navigator.geolocation` as it does in a browser (bridge.js);
/// here that becomes one iPhone permission prompt in Daylight's own name.
final class Location: NSObject, CLLocationManagerDelegate {
    /// The page's error numbers: 1 not allowed, 2 no position, 3 timed out.
    struct Failure: Error { let code: Int }
    struct Fix { let lat: Double, lon: Double, acc: Double, at: Double
        init(_ l: CLLocation) { lat = l.coordinate.latitude; lon = l.coordinate.longitude; acc = max(0, l.horizontalAccuracy); at = l.timestamp.timeIntervalSince1970 * 1000 }
        var json: [String: Any] { ["lat": lat, "lon": lon, "acc": acc, "at": at] }
    }

    private let manager = CLLocationManager()
    private var asking: [CheckedContinuation<Void, Never>] = []
    private var waiting: [UUID: CheckedContinuation<Fix, any Error>] = [:]
    private var watching = false
    /// Called with every new position while the page is following the phone.
    var onMove: ((Fix) -> Void)?

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    private var allowed: Bool { manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways }

    private func permission() async -> Bool {
        if manager.authorizationStatus == .notDetermined {
            await withCheckedContinuation { asking.append($0); if asking.count == 1 { manager.requestWhenInUseAuthorization() } }
        }
        return allowed
    }

    /// One position: a recent one if the page accepts it, otherwise a fresh one.
    func current(precise: Bool, timeout: Double, maxAge: Double) async throws -> Fix {
        guard await permission() else { throw Failure(code: 1) }
        if let last = manager.location, last.horizontalAccuracy >= 0, -last.timestamp.timeIntervalSinceNow * 1000 <= maxAge { return Fix(last) }
        manager.desiredAccuracy = precise || watchPrecise ? kCLLocationAccuracyBest : kCLLocationAccuracyHundredMeters
        let id = UUID()
        if timeout > 0 {
            Task { try? await Task.sleep(for: .milliseconds(Int(timeout))); waiting.removeValue(forKey: id)?.resume(throwing: Failure(code: 3)) }
        }
        return try await withCheckedThrowingContinuation { waiting[id] = $0; if !watching { manager.requestLocation() } }
    }

    private var watchPrecise = false
    /// Follow the phone (or stop). Precise costs battery: the page asks for it only while the map is showing.
    func watch(_ on: Bool, precise: Bool) async {
        guard on else { watching = false; watchPrecise = false; manager.stopUpdatingLocation(); return }
        guard await permission() else { return }
        watching = true; watchPrecise = precise
        manager.desiredAccuracy = precise ? kCLLocationAccuracyBest : kCLLocationAccuracyHundredMeters
        manager.distanceFilter = precise ? 5 : 50
        manager.startUpdatingLocation()
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard manager.authorizationStatus != .notDetermined else { return }
        asking.forEach { $0.resume() }; asking = []
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let last = locations.last else { return }
        let fix = Fix(last)
        waiting.values.forEach { $0.resume(returning: fix) }; waiting = [:]
        if watching { onMove?(fix) }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: any Error) {
        if (error as? CLError)?.code == .locationUnknown, watching { return }      // still looking: the next update will come
        let code = (error as? CLError)?.code == .denied ? 1 : 2
        waiting.values.forEach { $0.resume(throwing: Failure(code: code)) }; waiting = [:]
    }
}
