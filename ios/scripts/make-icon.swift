// Draws the Daylight app icon at any size from the same geometry as icons/icon-512.png (a 512-unit grid).
// Usage: swift ios/scripts/make-icon.swift 1024 ios/Daylight/Assets.xcassets/AppIcon.appiconset/icon-1024.png
import AppKit
import ImageIO
import UniformTypeIdentifiers

let size = Int(CommandLine.arguments[1])!
let out = URL(fileURLWithPath: CommandLine.arguments[2])
let space = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
let k = CGFloat(size) / 512
ctx.translateBy(x: 0, y: CGFloat(size)); ctx.scaleBy(x: k, y: -k)      // 512 units, origin at the top left

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: space, components: [CGFloat((hex >> 16) & 255) / 255, CGFloat((hex >> 8) & 255) / 255, CGFloat(hex & 255) / 255, a])!
}
func fade(_ hex: UInt32, peak: CGFloat, power: CGFloat, steps: Int = 24) -> CGGradient {      // peak at the start, falling to clear
    let stops = (0...steps).map { CGFloat($0) / CGFloat(steps) }
    return CGGradient(colorsSpace: space, colors: stops.map { rgb(hex, peak * pow(1 - $0, power)) } as CFArray, locations: stops)!
}
let horizon: CGFloat = 359.5, sun = CGPoint(x: 256, y: horizon)

// sky
ctx.saveGState(); ctx.clip(to: CGRect(x: 0, y: 0, width: 512, height: horizon))
let sky = CGGradient(colorsSpace: space, colors: [rgb(0x0b1026), rgb(0x27356b), rgb(0xc8607a), rgb(0xf09c6b)] as CFArray, locations: [0, 0.54, 0.85, 1])!
ctx.drawLinearGradient(sky, start: .zero, end: CGPoint(x: 0, y: horizon), options: [])
// the glow around the sun
ctx.drawRadialGradient(fade(0xffd776, peak: 0.25, power: 1.9), startCenter: sun, startRadius: 120, endCenter: sun, endRadius: 250, options: [])
// rays
ctx.setFillColor(rgb(0xffecaa))
for i in 0..<9 {
    let a = CGFloat(10 + 20 * i) * .pi / 180
    ctx.saveGState(); ctx.translateBy(x: sun.x + 180 * cos(a), y: sun.y - 180 * sin(a)); ctx.rotate(by: .pi / 2 - a)
    ctx.fill(CGRect(x: -6, y: -26, width: 12, height: 52)); ctx.restoreGState()
}
// the sun
ctx.setFillColor(rgb(0xfff3c4)); ctx.fillEllipse(in: CGRect(x: sun.x - 120.5, y: sun.y - 120.5, width: 241, height: 241))
ctx.restoreGState()

// ground, with the light on it
ctx.saveGState(); ctx.clip(to: CGRect(x: 0, y: horizon, width: 512, height: 512 - horizon))
ctx.setFillColor(rgb(0x0e1220)); ctx.fill(CGRect(x: 0, y: horizon, width: 512, height: 512 - horizon))
ctx.translateBy(x: sun.x, y: sun.y); ctx.scaleBy(x: 152.0 / 46, y: 1)
ctx.drawRadialGradient(fade(0xffbe6b, peak: 0.335, power: 1), startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: 46, options: [])
ctx.restoreGState()

let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
guard CGImageDestinationFinalize(dest) else { fatalError("could not write \(out.path)") }
