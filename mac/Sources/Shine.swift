import AppKit

/// Clear glass for what lies on a panel. Liquid Glass cannot show other glass below it, so these pieces are painted, and look the same on every Mac.
@MainActor
enum Shine {
    /// Its colors from top to bottom, how bright the light along its rim is, and how much light gathers at its bottom.
    struct Look {
        let body: [NSColor]
        let rim: CGFloat
        let glow: CGFloat
    }

    static let group = clear(0.5, 0.36, 0.26), tile = clear(0.56, 0.22, 0.42), touched = clear(0.8, 0.46, 0.64), full = clear(0.98, 0.72, 0.9)
    static let lens = clear(0.85, 0.42, 0.72), button = clear(0.84, 0.38, 0.6), knob = clear(1, 0.9, 1)
    static let dark = Look(body: [Paint.rgb(84, 88, 94), Paint.rgb(35, 38, 42), Paint.rgb(58, 62, 67)], rim: 0.45, glow: 0.08)
    static let darkTouched = Look(body: [Paint.rgb(102, 106, 113), Paint.rgb(50, 54, 59), Paint.rgb(74, 79, 85)], rim: 0.5, glow: 0.1)
    /// The small round one that puts something away, as on an iPhone.
    static let pebble = Look(body: [Paint.rgb(252, 252, 253), Paint.rgb(214, 218, 223), Paint.rgb(236, 238, 241)], rim: 1, glow: 0.3)

    private static func clear(_ top: CGFloat, _ middle: CGFloat, _ bottom: CGFloat) -> Look {
        Look(body: [white(top), white(middle), white(bottom)], rim: 0.95, glow: 0.4)
    }
    private static func white(_ alpha: CGFloat) -> NSColor { NSColor(white: 1, alpha: alpha) }
    private static func path(_ box: NSRect, _ corner: CGFloat) -> NSBezierPath {
        let round = min(corner, box.width / 2, box.height / 2)
        return NSBezierPath(roundedRect: box, xRadius: round, yRadius: round)
    }

    /// For views that count from the top. shade is how far its shadow reaches.
    static func draw(_ box: NSRect, corner: CGFloat, look: Look, shade: CGFloat = 4) {
        let shape = path(box, corner)
        drawShadow(of: shape, box, shade)
        NSGradient(colors: look.body)?.draw(in: shape, angle: 90)
        NSGraphicsContext.saveGraphicsState()
        shape.addClip()
        let low = NSRect(x: box.minX, y: box.maxY - box.height * 0.4, width: box.width, height: box.height * 0.4)
        NSGradient(starting: white(0), ending: white(look.glow))?.draw(in: low, angle: 90)
        NSGraphicsContext.restoreGraphicsState()
        let ring = path(box, corner)
        ring.append(path(box.insetBy(dx: 1, dy: 1), max(0, corner - 1)))
        ring.windingRule = .evenOdd
        NSGradient(colors: [white(look.rim), white(look.rim * 0.5), white(look.rim * 0.9)])?.draw(in: ring, angle: 90)
    }

    /// Only around the shape, because it would be seen through the glass.
    private static func drawShadow(of shape: NSBezierPath, _ box: NSRect, _ shade: CGFloat) {
        NSGraphicsContext.saveGraphicsState()
        defer { NSGraphicsContext.restoreGraphicsState() }
        let outside = NSBezierPath(rect: box.insetBy(dx: -30, dy: -30))
        outside.append(shape)
        outside.windingRule = .evenOdd
        outside.addClip()
        let shadow = NSShadow()
        shadow.shadowColor = Paint.ink.withAlphaComponent(0.26)
        shadow.shadowBlurRadius = shade
        shadow.shadowOffset = NSSize(width: 0, height: -shade * 0.3)
        shadow.set()
        NSColor.white.setFill()
        shape.fill()
    }
}

/// A piece of glass below something else, which may slide. Around it is room for its shadow.
final class GlassView: TopView {
    static let room: CGFloat = 4
    private let look: Shine.Look
    private let corner: CGFloat

    init(_ box: NSRect, corner: CGFloat, look: Shine.Look) {
        self.look = look
        self.corner = corner
        super.init(frame: box.insetBy(dx: -GlassView.room, dy: -GlassView.room))
    }

    required init?(coder: NSCoder) { nil }

    override func hitTest(_ point: NSPoint) -> NSView? { nil } // a click is for what lies on it
    override func draw(_ dirtyRect: NSRect) { Shine.draw(bounds.insetBy(dx: GlassView.room, dy: GlassView.room), corner: corner, look: look) }
}
