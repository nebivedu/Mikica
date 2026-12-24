import AppKit

/// Colors of the panel: none but black and white, as on Apple's glass, and green for what is on.
enum Paint {
    static func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> NSColor { NSColor(srgbRed: r / 255, green: g / 255, blue: b / 255, alpha: 1) }
    static let ink = rgb(29, 31, 34), soft = rgb(75, 79, 85), low = rgb(168, 50, 44), on = rgb(52, 199, 89)
    /// Lies on the glass, so that words stay readable over any wallpaper.
    static let veil = NSColor(white: 1, alpha: 0.55)
}

/// Counts from the top, like the script and like reading does.
class TopView: NSView {
    override var isFlipped: Bool { true }
}

/// Five hearts that show how full a need is.
final class HeartsView: TopView {
    var hearts: [CGImage] = [] { didSet { needsDisplay = true } }
    var dot: CGFloat = 1.5
    override func draw(_ dirtyRect: NSRect) {
        var x: CGFloat = 0
        for heart in hearts {
            Tile.draw(heart, dot: dot, around: NSPoint(x: x + CGFloat(heart.width) * dot / 2, y: bounds.midY))
            x += CGFloat(heart.width) * dot
        }
    }
}

/// One of her pictures on a piece of glass, with room around it for its shadow.
final class PlateView: TopView {
    var picture: CGImage? { didSet { needsDisplay = true } }
    private let corner: CGFloat

    init(_ box: NSRect, corner: CGFloat) {
        self.corner = corner
        super.init(frame: box.insetBy(dx: -GlassView.room, dy: -GlassView.room))
    }

    required init?(coder: NSCoder) { nil }

    override func draw(_ dirtyRect: NSRect) {
        let box = bounds.insetBy(dx: GlassView.room, dy: GlassView.room)
        Shine.draw(box, corner: corner, look: Shine.tile)
        if let picture { Tile.draw(picture, in: box.insetBy(dx: 5, dy: 4)) }
    }
}

/// A name in the list on the left. Glass slides below the one that is open.
final class LineButton: HoverButton {
    var chosen = false
    var picture: CGImage?
    var dot: CGFloat = 1.5
    private var words: NSAttributedString {
        NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 13, weight: chosen ? .semibold : .regular), .foregroundColor: Paint.ink])
    }
    private static let wordsAt: CGFloat = 38
    /// Whether the name fits next to its picture.
    var isCut: Bool { LineButton.wordsAt + words.size().width > bounds.width - 4 }
    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: 18, yRadius: 18) }

    override func draw(_ dirtyRect: NSRect) {
        if !chosen, isUnder || isHighlighted {
            NSColor(white: 1, alpha: isHighlighted ? 0.5 : 0.32).setFill()
            shape.fill()
        }
        if let picture { Tile.draw(picture, dot: dot, around: NSPoint(x: 21, y: bounds.midY)) }
        words.draw(at: NSPoint(x: LineButton.wordsAt, y: ((bounds.height - words.size().height) / 2).rounded()))
    }
}

/// A picture that is clicked to choose it, or pulled out of the panel to put it somewhere.
final class Tile: HoverButton {
    var item: Care.Item?
    var picture: CGImage?
    var onPull: ((Tile) -> Void)?
    var onDrop: (() -> Void)?
    private var start: NSPoint?
    private var pulled = false

    /// Without the room around it for its shadow.
    private var box: NSRect { bounds.insetBy(dx: GlassView.room, dy: GlassView.room) }
    override var gives: CGFloat { 0.95 }
    override var shape: NSBezierPath { NSBezierPath(roundedRect: box, xRadius: 20, yRadius: 20) }

    override func draw(_ dirtyRect: NSRect) {
        let isOut = item?.checked == true || (item?.count ?? 0) > 0
        Shine.draw(box, corner: 20, look: isOut ? Shine.full : isUnder || isHighlighted ? Shine.touched : Shine.tile)
        if let picture { Tile.draw(picture, in: NSRect(x: box.minX + 8, y: box.minY + 7, width: box.width - 16, height: 51)) }
        let style = NSMutableParagraphStyle()
        style.alignment = .center
        style.lineBreakMode = .byTruncatingTail
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: Paint.ink, .paragraphStyle: style])
        words.draw(in: NSRect(x: box.minX + 3, y: box.maxY - 21, width: box.width - 6, height: 17))
        if let count = item?.count, count > 1 { draw(count: count) }
    }

    /// How many are out, in the corner.
    private func draw(count: Int) {
        let words = NSAttributedString(string: "×\(count)", attributes: [.font: NSFont.systemFont(ofSize: 12, weight: .semibold), .foregroundColor: Paint.ink])
        words.draw(at: NSPoint(x: box.maxX - ceil(words.size().width) - 10, y: box.minY + 5))
    }

    /// In the middle of a box, as large as whole or half steps allow, with sharp dots.
    static func draw(_ picture: CGImage, in box: NSRect) {
        let (w, h) = (CGFloat(picture.width), CGFloat(picture.height))
        let scale = [3, 2.5, 2, 1.5, 1].first { w * $0 <= box.width && h * $0 <= box.height } ?? min(box.width / w, box.height / h)
        draw(picture, dot: scale, around: NSPoint(x: box.midX, y: box.midY))
    }

    /// Draws a picture with so many points for each of its dots. Where a dot is not a whole number of the screen's pixels, the picture is
    /// drawn large and then scaled down, because its dots would be of different widths.
    static func draw(_ picture: CGImage, dot: CGFloat, around middle: NSPoint) {
        let size = NSSize(width: CGFloat(picture.width) * dot, height: CGFloat(picture.height) * dot)
        let place = NSRect(x: (middle.x - size.width / 2).rounded(), y: (middle.y - size.height / 2).rounded(), width: size.width, height: size.height)
        let pixels = abs(NSGraphicsContext.current?.cgContext.convertToDeviceSpace(CGSize(width: dot, height: 0)).width ?? dot * 2)
        let isExact = pixels >= 1 && abs(pixels - pixels.rounded()) < 0.01
        let image = isExact ? picture : enlarged(picture, by: Int(pixels.rounded(.up)) * 2) ?? picture
        NSImage(cgImage: image, size: size).draw(in: place, from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true,
                                                 hints: [.interpolation: NSNumber(value: (isExact ? NSImageInterpolation.none : .high).rawValue)])
    }

    private static func enlarged(_ picture: CGImage, by times: Int) -> CGImage? {
        let (w, h) = (picture.width * times, picture.height * times)
        guard let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        context.interpolationQuality = .none
        context.draw(picture, in: CGRect(x: 0, y: 0, width: w, height: h))
        return context.makeImage()
    }

    override func mouseDown(with event: NSEvent) {
        start = event.locationInWindow
        pulled = false
        isHighlighted = true
        Motion.press(self, to: gives)
    }

    override func mouseDragged(with event: NSEvent) {
        guard !pulled, let start, item?.pulls == true else { return }
        let now = event.locationInWindow
        guard hypot(now.x - start.x, now.y - start.y) > 6 else { return }
        pulled = true
        isHighlighted = false
        Motion.press(self, to: 1)
        onPull?(self)
    }

    override func mouseUp(with event: NSEvent) {
        defer { start = nil }
        isHighlighted = false
        if !pulled { Motion.press(self, to: 1) }
        if pulled {
            pulled = false
            onDrop?()
        } else if start != nil, bounds.contains(convert(event.locationInWindow, from: nil)) {
            sendAction(action, to: target)
        }
    }
}
