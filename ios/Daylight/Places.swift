import CoreLocation
import MapKit
import UIKit

/// What Apple Maps knows about a place the page is showing: how long it takes to get there, the way there, a street-level view (Look Around), and Apple's own page for it.
/// Asked only when a place's sheet is opened. The place's name and position go to Apple; so does where you are, if the page knows it, for the travel time.
@MainActor
final class Places: NSObject {
    private var key = ""
    private var scene: MKLookAroundScene?
    private var item: MKMapItem?

    func about(_ ask: [String: Any]) async -> [String: Any] {
        guard let name = ask["name"] as? String, let lat = ask["lat"] as? Double, let lon = ask["lon"] as? Double else { return [:] }
        let at = CLLocationCoordinate2D(latitude: lat, longitude: lon), asked = "\(name)|\(lat)|\(lon)"
        key = asked; scene = nil; item = nil
        var answer: [String: Any] = [:]

        if let from = ask["from"] as? [Double], from.count == 2 {
            let start = CLLocationCoordinate2D(latitude: from[0], longitude: from[1])
            let apart = CLLocation(latitude: from[0], longitude: from[1]).distance(from: CLLocation(latitude: lat, longitude: lon))
            if apart > 60, apart < 80_000 {
                let trip = MKDirections.Request()
                trip.source = MKMapItem(placemark: MKPlacemark(coordinate: start))
                trip.destination = MKMapItem(placemark: MKPlacemark(coordinate: at))
                trip.transportType = apart < 2_400 ? .walking : .automobile      // a walk up to about a mile and a half, a drive beyond
                if let time = try? await MKDirections(request: trip).calculateETA().expectedTravelTime, time > 0 {
                    answer["minutes"] = max(1, Int((time / 60).rounded()))
                    answer["by"] = apart < 2_400 ? "walk" : "drive"
                }
            }
        }

        let found = try? await MKLookAroundSceneRequest(coordinate: at).scene
        let match = await Self.find(name, near: at)
        guard key == asked else { return [:] }      // another place was asked about meanwhile
        scene = found
        item = match
        answer["look"] = found != nil
        if let match { answer["card"] = match.name ?? name }
        return answer
    }

    /// The way from one point to another, on foot or by car, from Apple Maps: how long, how far, the turns in words, and the line to draw.
    /// The page draws the line on the map itself. Spoken turn-by-turn stays with the Maps app.
    func route(_ ask: [String: Any]) async -> [String: Any] {
        guard let from = ask["from"] as? [Double], from.count == 2, let lat = ask["lat"] as? Double, let lon = ask["lon"] as? Double else { return ["error": "failed"] }
        let trip = MKDirections.Request()
        trip.source = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: from[0], longitude: from[1])))
        trip.destination = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: lat, longitude: lon)))
        trip.transportType = ask["by"] as? String == "drive" ? .automobile : .walking
        do {
            guard let way = try await MKDirections(request: trip).calculate().routes.first else { return ["error": "none"] }
            let count = way.polyline.pointCount
            var points = [CLLocationCoordinate2D](repeating: kCLLocationCoordinate2DInvalid, count: count)
            way.polyline.getCoordinates(&points, range: NSRange(location: 0, length: count))
            let near = { (n: Double) in (n * 100_000).rounded() / 100_000 }      // to about a meter: the line is sent to the page as text
            return ["minutes": max(1, Int((way.expectedTravelTime / 60).rounded())), "meters": way.distance.rounded(),
                    "line": points.flatMap { [near($0.latitude), near($0.longitude)] },
                    "steps": way.steps.filter { !$0.instructions.isEmpty }.map { ["text": $0.instructions, "meters": $0.distance.rounded()] as [String: Any] },
                    "notes": way.advisoryNotices]
        } catch let error as MKError where error.code == .directionsNotFound || (error.code == .serverFailure && error.userInfo["MKDirectionsErrorCode"] != nil) {
            return ["error": "none"]      // Apple answered, and there is no way: across water, or too far from a road. It says so as a server failure that carries a directions code.
        } catch {
            return ["error": "failed"]
        }
    }

    /// Apple's entry for this place, if it has one: the nearest point of interest within a short walk whose name shares a word with ours.
    private static func find(_ name: String, near at: CLLocationCoordinate2D) async -> MKMapItem? {
        let ask = MKLocalSearch.Request()
        ask.naturalLanguageQuery = name
        ask.region = MKCoordinateRegion(center: at, latitudinalMeters: 500, longitudinalMeters: 500)
        ask.resultTypes = .pointOfInterest
        ask.regionPriority = .required
        guard let results = try? await MKLocalSearch(request: ask).start().mapItems else { return nil }
        let here = CLLocation(latitude: at.latitude, longitude: at.longitude), ours = words(name)
        return results
            .map { ($0, $0.placemark.location?.distance(from: here) ?? .infinity) }
            .filter { $0.1 < 150 && !ours.isDisjoint(with: words($0.0.name ?? "")) }
            .min { $0.1 < $1.1 }?.0
    }

    /// The telling words of a name: lower case, no accents, three letters or more.
    private static func words(_ name: String) -> Set<String> {
        let plain = name.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).lowercased()
        return Set(plain.split { !$0.isLetter && !$0.isNumber }.map(String.init).filter { $0.count >= 3 && !["the", "and", "for"].contains($0) })
    }

    /// Opens Look Around, or Apple's page for the place, over whatever is in front.
    func show(_ what: String, over front: UIViewController) {
        if what == "look", let scene {
            let around = MKLookAroundViewController(scene: scene)
            around.modalPresentationStyle = .fullScreen
            front.present(around, animated: true)
        } else if what == "card", let item {
            let card = MKMapItemDetailViewController(mapItem: item)
            card.delegate = self
            if let sheet = card.sheetPresentationController {
                sheet.detents = [.medium(), .large()]
                sheet.prefersGrabberVisible = true
            }
            front.present(card, animated: true)
        }
    }
}

extension Places: MKMapItemDetailViewControllerDelegate {
    func mapItemDetailViewControllerDidFinish(_ detailViewController: MKMapItemDetailViewController) {
        detailViewController.dismiss(animated: true)
    }
}
