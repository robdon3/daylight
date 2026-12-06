import MetalKit
import UIKit

/// The sky behind the page, drawn with Metal (Sky.shader). The page's header is see-through in the app, so this is what shows there.
/// It draws only when something changes: the page tells it the time of day about once a minute.
final class SkyView: MTKView {
    private struct State {
        var band: Float = 0, up: Float = 0, toRise: Float = 1e6, toSet: Float = 1e6, grey: Float = 0
    }

    private var state = State()
    private var bandPoints: CGFloat = 0
    private let queue: MTLCommandQueue
    private let pipeline: MTLRenderPipelineState

    /// Nil where there is no GPU to draw with or the shader is missing; the page then keeps the website's own gradients.
    init?(in frame: CGRect) {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue(),
              let file = Bundle.main.url(forResource: "Sky", withExtension: "shader"), let source = try? String(contentsOf: file, encoding: .utf8),
              let library = Self.compile(source, on: device),
              let vertex = library.makeFunction(name: "sky_vertex"), let fragment = library.makeFunction(name: "sky_fragment") else { return nil }
        let recipe = MTLRenderPipelineDescriptor()
        recipe.vertexFunction = vertex
        recipe.fragmentFunction = fragment
        recipe.colorAttachments[0].pixelFormat = .bgra8Unorm      // the colors are the website's, written as it writes them
        guard let pipeline = try? device.makeRenderPipelineState(descriptor: recipe) else { return nil }
        self.queue = queue
        self.pipeline = pipeline
        super.init(frame: frame, device: device)
        colorPixelFormat = .bgra8Unorm
        isPaused = true                    // no frame loop: it draws when asked, so it costs nothing while the sky stands still
        enableSetNeedsDisplay = true
        isOpaque = true
        isUserInteractionEnabled = false
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
    }

    @available(*, unavailable)
    required init(coder: NSCoder) { fatalError("not used") }

    private static func compile(_ source: String, on device: MTLDevice) -> MTLLibrary? {
        do { return try device.makeLibrary(source: source, options: nil) } catch {
            #if DEBUG
            print("Sky.shader did not compile: \(error)")
            try? "\(error)".write(to: FileManager.default.temporaryDirectory.appendingPathComponent("sky.err"), atomically: true, encoding: .utf8)
            #endif
            return nil
        }
    }

    /// From the page: how tall its header is, whether the sun is up, how many minutes it is from sunrise and from sunset, and whether it is overcast.
    func show(_ ask: [String: Any]) {
        let number = { (key: String) in ask[key] as? Double }
        bandPoints = CGFloat(number("band") ?? 0)
        state.up = (ask["up"] as? Bool ?? false) ? 1 : 0
        state.grey = (ask["grey"] as? Bool ?? false) ? 1 : 0
        state.toRise = Float(number("toRise").map { abs($0) } ?? 1e6)
        state.toSet = Float(number("toSet").map { abs($0) } ?? 1e6)
        setNeedsDisplay()
    }

    override func draw(_ rect: CGRect) {
        guard let drawable = currentDrawable, let pass = currentRenderPassDescriptor, let commands = queue.makeCommandBuffer(),
              let encoder = commands.makeRenderCommandEncoder(descriptor: pass) else { return }
        var now = state
        now.band = Float((bandPoints > 0 ? bandPoints : bounds.height) * contentScaleFactor)      // before the page has spoken, the whole screen is sky
        encoder.setRenderPipelineState(pipeline)
        encoder.setFragmentBytes(&now, length: MemoryLayout<State>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        encoder.endEncoding()
        commands.present(drawable)
        commands.commit()
    }
}
