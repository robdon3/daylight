import CoreLocation
import MapKit
import UIKit

/// Apple's map, behind the page. The page is see-through where its map goes; web/map.js stands in for the web map library and tells this
/// where to look and what to show. Touches over the map come here; touches on the page's own parts (search, filters, cards) stay with the page.
@MainActor
final class MapLayer: NSObject {
    let view = MKMapView()
    /// The map moved: where its middle is, how far in it is (the web map's zoom levels), and whether it has come to rest.
    var moved: ((CLLocationCoordinate2D, Double, Bool) -> Void)?
    var tapped: ((String) -> Void)?
    var pressed: ((String) -> Void)?

    private weak var host: UIView?
    private weak var page: UIView?
    private var covers: [CGRect] = [], blocked = false
    private var pins: [String: Pin] = [:], borders: [String: [MKPolyline]] = [:], styles: [String: BorderStyle] = [:]
    private var want: (CLLocationCoordinate2D, Double)?, last: (CLLocationCoordinate2D, Double)?
    private var told = Date.distantPast
    private var buttons: [String: UIButton] = [:]
    private var compass: CLLocationManager?
    private let wedge = CAShapeLayer()

    func install(in host: UIView, under page: UIView) {
        self.host = host
        self.page = page
        let look = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .default)
        look.pointOfInterestFilter = .excludingAll      // Daylight's own places are the points of interest; Apple's would sit on top of them
        view.tintColor = .systemBlue      // where you are is the blue dot people know from Maps, not the app's amber
        view.preferredConfiguration = look
        view.isPitchEnabled = false                      // the page works out what is on screen from a flat, north-up map
        view.isRotateEnabled = false
        view.showsCompass = false
        view.delegate = self
        view.isHidden = true
        view.register(DotView.self, forAnnotationViewWithReuseIdentifier: "dot")
        view.register(ChosenView.self, forAnnotationViewWithReuseIdentifier: "chosen")
        view.register(MKMarkerAnnotationView.self, forAnnotationViewWithReuseIdentifier: "event")
        host.insertSubview(view, belowSubview: page)

        let cone = UIBezierPath()                        // which way the phone faces, on the blue dot
        cone.move(to: .zero)
        cone.addArc(withCenter: .zero, radius: 38, startAngle: -.pi / 2 - 0.5, endAngle: -.pi / 2 + 0.5, clockwise: true)
        cone.close()
        wedge.path = cone.cgPath
        wedge.fillColor = UIColor.systemBlue.withAlphaComponent(0.32).cgColor
        wedge.isHidden = true
    }

    /// Is this touch for the map? Yes where the map shows and the page has nothing of its own on top.
    func takes(_ point: CGPoint) -> Bool {
        !view.isHidden && !blocked && view.frame.contains(point) && !covers.contains { $0.contains(point) }
    }

    /// The page is being replaced: nothing of the old one stays up.
    func reset() {
        view.isHidden = true
        view.removeAnnotations(Array(pins.values)); pins = [:]
        view.removeOverlays(borders.values.flatMap { $0 }); borders = [:]; styles = [:]
        view.showsUserLocation = false
        buttons.values.forEach { $0.isHidden = true }
        covers = []; blocked = false; want = nil; last = nil
        turn(false)
    }

    func handle(_ ask: [String: Any]) -> Any? {
        let n = { (key: String) in CGFloat(ask[key] as? Double ?? 0) }
        switch ask["what"] as? String {
        case "frame":
            let shown = ask["shown"] as? Bool ?? false, rect = CGRect(x: n("x"), y: n("y"), width: n("w"), height: n("h"))
            let boxes = { (list: Any?) in (list as? [[Double]] ?? []).filter { $0.count == 4 }.map { CGRect(x: $0[0], y: $0[1], width: $0[2], height: $0[3]) } }
            covers = boxes(ask["covers"])
            blocked = ask["blocked"] as? Bool ?? false
            view.layoutMargins = UIEdgeInsets(top: n("top") + 6, left: 10, bottom: n("bottom") + 6, right: 10)      // keeps Apple's mark and the Legal link clear of the cards
            let resized = shown && view.frame.size != rect.size
            if shown { view.frame = rect }
            view.isHidden = !shown
            if shown, let next = want ?? (resized ? last : nil) { look(next.0, next.1, animated: false) }
            show(controls: shown ? ask["controls"] as? [[String: Any]] ?? [] : [])
        case "view":
            look(CLLocationCoordinate2D(latitude: ask["lat"] as? Double ?? 0, longitude: ask["lon"] as? Double ?? 0), ask["zoom"] as? Double ?? 12, animated: ask["animate"] as? Bool ?? false)
        case "pins":
            show(pins: ask["pins"] as? [[String: Any]] ?? [])
        case "lines":
            show(lines: ask["lines"] as? [[String: Any]] ?? [])
        case "heading":
            turn(ask["on"] as? Bool ?? false)
        #if DEBUG && targetEnvironment(simulator)
        case "check":      // for testing: where Apple's map puts a place on the screen, to compare with the page's own arithmetic
            let p = view.convert(CLLocationCoordinate2D(latitude: ask["lat"] as? Double ?? 0, longitude: ask["lon"] as? Double ?? 0), toPointTo: view)
            return ["x": p.x, "y": p.y, "w": view.bounds.width, "h": view.bounds.height, "hidden": view.isHidden, "pins": view.annotations.count, "lines": view.overlays.count,
                    "user": view.showsUserLocation, "buttons": buttons.filter { !$0.value.isHidden }.map { "\($0.key) \($0.value.frame)" }]
        #endif
        default:
            break
        }
        return nil
    }

    // MARK: Where it looks

    /// The web map's zoom levels: at zoom z the whole world is 256 x 2^z points wide. Apple's map uses the same projection, on a world 2^28 wide.
    private func look(_ middle: CLLocationCoordinate2D, _ zoom: Double, animated: Bool) {
        let size = view.bounds.size
        guard !view.isHidden, size.width > 1, size.height > 1, CLLocationCoordinate2DIsValid(middle) else { want = (middle, zoom); return }
        want = nil
        let scale = pow(2, 20 - zoom), at = MKMapPoint(middle)
        // Apple's map fits what it is asked to show inside its margins (which keep its mark and the Legal link clear of the cards), not the whole view.
        // So it is asked for the part of the picture that belongs inside the margins, and the whole picture then fills the whole view.
        let inner = view.bounds.inset(by: view.layoutMargins)
        view.setVisibleMapRect(MKMapRect(x: at.x + (inner.minX - size.width / 2) * scale, y: at.y + (inner.minY - size.height / 2) * scale, width: inner.width * scale, height: inner.height * scale), animated: animated)
    }

    private func tell(_ done: Bool) {
        let size = view.bounds.size
        guard !view.isHidden, want == nil, size.width > 1, size.height > 1 else { return }
        let corner = MKMapPoint(view.convert(CGPoint.zero, toCoordinateFrom: view)), far = MKMapPoint(view.convert(CGPoint(x: size.width, y: size.height), toCoordinateFrom: view))
        guard far.x > corner.x else { return }
        let middle = MKMapPoint(x: (corner.x + far.x) / 2, y: (corner.y + far.y) / 2).coordinate, zoom = 20 - log2((far.x - corner.x) / size.width)
        last = (middle, zoom)
        moved?(middle, zoom, done)
    }

    // MARK: What is on it

    private func show(pins list: [[String: Any]]) {
        var next: [String: Pin] = [:], me = false
        for spec in list {
            guard let id = spec["i"] as? String, let kind = spec["k"] as? String, let lat = spec["a"] as? Double, let lon = spec["o"] as? Double else { continue }
            if kind == "me" { me = true; continue }      // where you are is Apple's own blue dot
            next[id] = pins[id] ?? Pin(id: id, kind: kind, at: CLLocationCoordinate2D(latitude: lat, longitude: lon), spec: spec)
        }
        view.removeAnnotations(pins.filter { next[$0.key] == nil }.map(\.value))
        view.addAnnotations(next.filter { pins[$0.key] == nil }.map(\.value))
        pins = next
        if view.showsUserLocation != me { view.showsUserLocation = me; buttons["locate"]?.configuration?.image = arrow }
    }

    private func show(lines list: [[String: Any]]) {
        var next: [String: [MKPolyline]] = [:]
        for spec in list {
            guard let id = spec["i"] as? String else { continue }
            if let have = borders[id] { next[id] = have; continue }
            styles[id] = BorderStyle(color: UIColor(hex: spec["c"] as? String ?? "").withAlphaComponent(spec["p"] as? Double ?? 1), width: spec["w"] as? Double ?? 2,
                                     dash: (spec["d"] as? [Double] ?? []).map { NSNumber(value: $0) })
            next[id] = (spec["r"] as? [[Double]] ?? []).filter { $0.count >= 4 }.map { ring in
                let points = stride(from: 0, to: ring.count - 1, by: 2).map { CLLocationCoordinate2D(latitude: ring[$0], longitude: ring[$0 + 1]) }
                let line = MKPolyline(coordinates: points, count: points.count)
                line.title = id
                return line
            }
        }
        view.removeOverlays(borders.filter { next[$0.key] == nil }.flatMap(\.value))
        view.addOverlays(next.filter { borders[$0.key] == nil }.flatMap(\.value), level: .aboveRoads)
        borders = next
        styles = styles.filter { next[$0.key] != nil }
    }

    /// The two buttons that float over the map are the system's glass buttons, put where the page has its own (which it hides).
    private func show(controls list: [[String: Any]]) {
        guard let host, let page else { return }
        var up = Set<String>()
        for spec in list {
            guard let id = spec["id"] as? String, let box = spec["box"] as? [Double], box.count == 4 else { continue }
            let rect = CGRect(x: box[0], y: box[1], width: box[2], height: box[3]), title = spec["title"] as? String ?? ""
            let button = buttons[id] ?? {
                var look: UIButton.Configuration
                if #available(iOS 26.0, *) { look = .glass() } else {
                    look = .filled()
                    look.baseBackgroundColor = .secondarySystemGroupedBackground
                    look.baseForegroundColor = .label
                }
                look.cornerStyle = .capsule
                let made = UIButton(configuration: look, primaryAction: UIAction { [weak self] _ in self?.pressed?(id) })
                if #unavailable(iOS 26.0) { made.layer.shadowOpacity = 0.2; made.layer.shadowRadius = 5; made.layer.shadowOffset = CGSize(width: 0, height: 2) }
                host.insertSubview(made, aboveSubview: page)
                buttons[id] = made
                return made
            }()
            if id == "locate" {
                button.configuration?.image = arrow
                button.accessibilityLabel = title
                button.frame = rect
            } else {
                var words = AttributedString(title)
                words.font = .preferredFont(forTextStyle: .subheadline).bold
                button.configuration?.attributedTitle = words
                let fit = button.sizeThatFits(CGSize(width: host.bounds.width - 32, height: 60))
                button.frame = CGRect(x: rect.midX - fit.width / 2, y: rect.midY - fit.height / 2, width: fit.width, height: fit.height)
            }
            button.isHidden = false
            up.insert(id)
        }
        for (id, button) in buttons where !up.contains(id) { button.isHidden = true }
    }

    /// The locate button's arrow: filled while the map is showing where you are, as in Maps.
    private var arrow: UIImage? { UIImage(systemName: view.showsUserLocation ? "location.fill" : "location") }

    // MARK: Which way you face

    private func turn(_ on: Bool) {
        guard on else { compass?.stopUpdatingHeading(); compass = nil; wedge.isHidden = true; return }
        guard compass == nil, CLLocationManager.headingAvailable() else { return }
        let manager = CLLocationManager()
        manager.delegate = self
        manager.headingFilter = 2
        manager.startUpdatingHeading()
        compass = manager
    }
}

extension MapLayer: MKMapViewDelegate {
    func mapViewDidChangeVisibleRegion(_ mapView: MKMapView) {
        keepNames()
        guard Date().timeIntervalSince(told) > 0.1 else { return }
        told = Date()
        tell(false)
    }

    func mapView(_ mapView: MKMapView, regionDidChangeAnimated animated: Bool) { tell(true) }

    func mapView(_ mapView: MKMapView, viewFor annotation: any MKAnnotation) -> MKAnnotationView? {
        guard let pin = annotation as? Pin else { return nil }
        switch pin.kind {
        case "dot":
            let dot = mapView.dequeueReusableAnnotationView(withIdentifier: "dot", for: pin) as! DotView
            dot.show(pin)
            return dot
        case "chosen":
            let chosen = mapView.dequeueReusableAnnotationView(withIdentifier: "chosen", for: pin) as! ChosenView
            chosen.show(pin)
            return chosen
        default:      // something happening here: Apple's own marker, with the count, a calendar, or a star for a plan of yours
            let marker = mapView.dequeueReusableAnnotationView(withIdentifier: "event", for: pin) as! MKMarkerAnnotationView
            let mine = pin.flag("m"), text = pin.text("t")
            marker.markerTintColor = UIColor(hex: mine ? "#8a52d9" : "#ffc94a")
            marker.glyphTintColor = mine ? .white : UIColor(hex: "#2b1d00")
            marker.glyphText = text.isEmpty ? nil : text
            marker.glyphImage = text.isEmpty ? UIImage(systemName: mine ? "star.fill" : "calendar") : nil
            marker.titleVisibility = .hidden
            marker.subtitleVisibility = .hidden
            marker.displayPriority = .required
            marker.zPriority = MKAnnotationViewZPriority(rawValue: 600)
            marker.animatesWhenAdded = false
            marker.accessibilityLabel = pin.text("n").isEmpty ? "Event" : pin.text("n")
            return marker
        }
    }

    func mapView(_ mapView: MKMapView, didSelect annotation: any MKAnnotation) {
        mapView.deselectAnnotation(annotation, animated: false)
        if let pin = annotation as? Pin { tapped?(pin.id) }
    }

    /// The name over the chosen place stays on the map when its pin is near an edge.
    private func keepNames() {
        for pin in view.annotations where (pin as? Pin)?.kind == "chosen" { (view.view(for: pin) as? ChosenView)?.keep(in: view) }
    }

    func mapView(_ mapView: MKMapView, didAdd views: [MKAnnotationView]) {
        keepNames()
        for added in views where added.annotation is MKUserLocation {
            wedge.removeFromSuperlayer()
            wedge.position = CGPoint(x: added.bounds.midX, y: added.bounds.midY)
            added.layer.insertSublayer(wedge, at: 0)
        }
    }

    func mapView(_ mapView: MKMapView, rendererFor overlay: any MKOverlay) -> MKOverlayRenderer {
        guard let border = overlay as? MKPolyline, let style = styles[border.title ?? ""] else { return MKOverlayRenderer(overlay: overlay) }
        let line = MKPolylineRenderer(polyline: border)
        line.strokeColor = style.color
        line.lineWidth = style.width
        line.lineDashPattern = style.dash.isEmpty ? nil : style.dash
        line.lineJoin = .round
        line.lineCap = .round
        return line
    }
}

extension MapLayer: CLLocationManagerDelegate {
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateHeading heading: CLHeading) {
        let degrees = heading.trueHeading >= 0 ? heading.trueHeading : heading.magneticHeading
        Task { @MainActor in
            guard compass != nil else { return }
            var turned = degrees
            switch view.window?.windowScene?.interfaceOrientation {      // held sideways, the top of the phone is not the way you face
            case .landscapeLeft: turned -= 90
            case .landscapeRight: turned += 90
            default: break
            }
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            wedge.isHidden = false
            wedge.setAffineTransform(CGAffineTransform(rotationAngle: turned * .pi / 180))
            CATransaction.commit()
        }
    }
}

/// One thing on the map: a place (a dot), something happening (a marker), or the one you have picked (ringed and named).
final class Pin: NSObject, MKAnnotation {
    let id: String, kind: String, spec: [String: Any]
    let coordinate: CLLocationCoordinate2D

    init(id: String, kind: String, at: CLLocationCoordinate2D, spec: [String: Any]) {
        self.id = id; self.kind = kind; self.coordinate = at; self.spec = spec
    }

    func text(_ key: String) -> String { spec[key] as? String ?? "" }
    func number(_ key: String) -> CGFloat { CGFloat(spec[key] as? Double ?? 0) }
    func flag(_ key: String) -> Bool { spec[key] as? Bool ?? false }
}

/// How a county's outline is drawn. The line itself carries only the name of its style.
struct BorderStyle {
    let color: UIColor, width: CGFloat, dash: [NSNumber]
}

/// A place: a dot in its kind's color. A gold ring for somewhere you have been, a heavier white one for somewhere you saved.
final class DotView: MKAnnotationView {
    func show(_ pin: Pin) {
        let across = 2 * pin.number("r") + pin.number("w")
        bounds = CGRect(x: 0, y: 0, width: across, height: across)
        layer.cornerRadius = across / 2
        layer.backgroundColor = UIColor(hex: pin.text("f")).withAlphaComponent(0.92).cgColor
        layer.borderColor = UIColor(hex: pin.text("c")).cgColor
        layer.borderWidth = pin.number("w")
        displayPriority = .required
        collisionMode = .circle
        zPriority = MKAnnotationViewZPriority(rawValue: 300)
        canShowCallout = false
        isAccessibilityElement = !pin.text("n").isEmpty
        accessibilityLabel = pin.text("n")
        accessibilityTraits = .button
    }

    /// A dot is small; a finger is not.
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { bounds.insetBy(dx: -7, dy: -7).contains(point) }
}

/// The place or event whose card is in front: ringed, with its name beside it.
final class ChosenView: MKAnnotationView {
    private let ring = UIView(), name = UILabel()

    override init(annotation: (any MKAnnotation)?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        ring.isUserInteractionEnabled = false
        ring.layer.borderColor = UIColor.white.cgColor
        ring.layer.borderWidth = 3
        ring.layer.shadowOpacity = 0.35
        ring.layer.shadowRadius = 3
        ring.layer.shadowOffset = CGSize(width: 0, height: 1)
        name.font = .systemFont(ofSize: 13, weight: .bold)
        name.textColor = UIColor(hex: "#221e16")
        name.backgroundColor = UIColor(hex: "#fffaf0")
        name.layer.cornerRadius = 9
        name.layer.masksToBounds = true
        name.textAlignment = .center
        addSubview(ring)
        addSubview(name)
        layer.shadowOpacity = 0.25
        layer.shadowRadius = 4
        layer.shadowOffset = CGSize(width: 0, height: 1)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    func show(_ pin: Pin) {
        let event = pin.flag("e"), low = pin.flag("l")
        bounds = CGRect(x: 0, y: 0, width: 24, height: 24)
        ring.frame = bounds
        ring.layer.cornerRadius = 12
        ring.backgroundColor = UIColor(hex: pin.text("c"))
        ring.isHidden = event      // an event already has its marker; it only needs the name
        name.text = pin.text("n")
        let fit = name.sizeThatFits(CGSize(width: 222, height: 30)), wide = min(240, fit.width + 18), tall = fit.height + 8      // the text is centered, so the extra is its padding
        let gap: CGFloat = event ? (low ? 6 : 42) : 10
        name.frame = CGRect(x: 12 - wide / 2, y: low ? 24 + gap : -gap - tall, width: wide, height: tall)
        displayPriority = .required
        zPriority = .max
        canShowCallout = false
        isAccessibilityElement = true
        accessibilityLabel = pin.text("n")
        accessibilityTraits = [.button, .selected]
    }

    /// Slides the name sideways so that all of it is on the map, leaving the pin where it is.
    func keep(in map: UIView) {
        let wide = name.frame.width, at = convert(CGPoint(x: 12, y: 12), to: map).x
        let from = map.safeAreaInsets.left + 8, to = map.bounds.width - map.safeAreaInsets.right - 8
        guard to - from > wide else { return }
        let left = min(max(at - wide / 2, from), to - wide)
        name.frame.origin.x = 12 + left - at
    }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        (!ring.isHidden && bounds.insetBy(dx: -8, dy: -8).contains(point)) || name.frame.contains(point)
    }
}

extension UIColor {
    /// "#rrggbb" or "#rgb", as the page writes its colors.
    convenience init(hex: String) {
        var digits = hex.trimmingCharacters(in: .whitespaces).dropFirst(hex.hasPrefix("#") ? 1 : 0).lowercased()
        if digits.count == 3 { digits = digits.map { "\($0)\($0)" }.joined() }
        let value = UInt32(digits, radix: 16) ?? 0x888888
        self.init(red: CGFloat((value >> 16) & 0xff) / 255, green: CGFloat((value >> 8) & 0xff) / 255, blue: CGFloat(value & 0xff) / 255, alpha: 1)
    }
}

extension UIFont {
    var bold: UIFont { UIFont(descriptor: fontDescriptor.withSymbolicTraits(.traitBold) ?? fontDescriptor, size: 0) }
}
