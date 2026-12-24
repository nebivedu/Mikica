import AppKit

/// Colors of the panel: her pink towel and warm paper.
enum Paint {
    static func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> NSColor { NSColor(srgbRed: r / 255, green: g / 255, blue: b / 255, alpha: 1) }
    static let ink = rgb(43, 37, 48), soft = rgb(74, 63, 81), paper = rgb(255, 250, 252)
    static let towel = rgb(162, 90, 131), towelSoft = rgb(241, 220, 231), towelLight = rgb(255, 233, 244)
    static let low = rgb(168, 50, 44)
    /// Lies on the glass, so that words stay readable over any wallpaper.
    static let veil = paper.withAlphaComponent(0.5)
}

/// Counts from the top, like the script and like reading does.
class TopView: NSView {
    override var isFlipped: Bool { true }
}

/// Five hearts that show how full a need is.
final class HeartsView: TopView {
    var hearts: [CGImage] = [] { didSet { needsDisplay = true } }
    override func draw(_ dirtyRect: NSRect) {
        for (n, heart) in hearts.enumerated() { Tile.draw(heart, in: NSRect(x: CGFloat(n) * 15, y: 0, width: 14, height: 14)) }
    }
}

/// One of her pictures on a light plate.
final class PlateView: TopView {
    var picture: CGImage? { didSet { needsDisplay = true } }
    var corner: CGFloat = 18
    override func draw(_ dirtyRect: NSRect) {
        let shape = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: corner, yRadius: corner)
        NSColor(white: 1, alpha: 0.45).setFill()
        shape.fill()
        NSColor(white: 1, alpha: 0.6).setStroke()
        shape.stroke()
        if let picture { Tile.draw(picture, in: bounds.insetBy(dx: 5, dy: 4)) }
    }
}

/// A name in the list on the left.
final class LineButton: HoverButton {
    var chosen = false
    var symbol = ""
    override func draw(_ dirtyRect: NSRect) {
        if chosen {
            NSGradient(starting: Paint.rgb(184, 107, 152), ending: Paint.towel)?.draw(in: shape, angle: 90)
        } else if isUnder || isHighlighted {
            NSColor(white: 1, alpha: isHighlighted ? 0.75 : 0.5).setFill()
            shape.fill()
        }
        let color = chosen ? NSColor.white : Paint.ink
        if let image = Glass.symbol(symbol, size: 13, color: color.withAlphaComponent(chosen ? 1 : 0.72)) {
            let size = image.size
            image.draw(in: NSRect(x: (20 - size.width / 2).rounded(), y: ((bounds.height - size.height) / 2).rounded(), width: size.width, height: size.height), from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true, hints: nil)
        }
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 13, weight: chosen ? .semibold : .regular), .foregroundColor: color])
        words.draw(at: NSPoint(x: 36, y: ((bounds.height - words.size().height) / 2).rounded()))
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

    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 15, yRadius: 15) }

    override func draw(_ dirtyRect: NSRect) {
        let isOut = item?.checked == true || (item?.count ?? 0) > 0
        (isOut ? Paint.towelLight.withAlphaComponent(isUnder ? 0.95 : 0.8) : NSColor(white: 1, alpha: isHighlighted ? 0.9 : isUnder ? 0.75 : 0.42)).setFill()
        shape.fill()
        (isOut ? Paint.towel.withAlphaComponent(0.45) : NSColor(white: 1, alpha: 0.6)).setStroke()
        shape.stroke()
        if let picture { Tile.draw(picture, in: NSRect(x: 8, y: 7, width: bounds.width - 16, height: 51)) }
        let style = NSMutableParagraphStyle()
        style.alignment = .center
        style.lineBreakMode = .byTruncatingTail
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: Paint.ink, .paragraphStyle: style])
        words.draw(in: NSRect(x: 3, y: bounds.height - 21, width: bounds.width - 6, height: 17))
        if let count = item?.count, count > 1 { draw(count: count) }
    }

    /// How many are out, in the corner.
    private func draw(count: Int) {
        let words = NSAttributedString(string: "×\(count)", attributes: [.font: NSFont.systemFont(ofSize: 11, weight: .semibold), .foregroundColor: NSColor.white])
        let wide = ceil(words.size().width) + 10, badge = NSRect(x: bounds.width - wide - 6, y: 6, width: wide, height: 16)
        Paint.towel.setFill()
        NSBezierPath(roundedRect: badge, xRadius: 8, yRadius: 8).fill()
        words.draw(at: NSPoint(x: badge.minX + 5, y: badge.minY + ((16 - words.size().height) / 2).rounded()))
    }

    /// In the middle of a box, as large as whole or half steps allow, with sharp dots.
    static func draw(_ picture: CGImage, in box: NSRect) {
        let (w, h) = (CGFloat(picture.width), CGFloat(picture.height))
        let scale = [3, 2.5, 2, 1.5, 1].first { w * $0 <= box.width && h * $0 <= box.height } ?? min(box.width / w, box.height / h)
        let size = NSSize(width: w * scale, height: h * scale)
        let place = NSRect(x: (box.midX - size.width / 2).rounded(), y: (box.midY - size.height / 2).rounded(), width: size.width, height: size.height)
        NSImage(cgImage: picture, size: size).draw(in: place, from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true,
                                                   hints: [.interpolation: NSNumber(value: (scale < 1 ? NSImageInterpolation.high : .none).rawValue)])
    }

    override func mouseDown(with event: NSEvent) {
        start = event.locationInWindow
        pulled = false
        isHighlighted = true
    }

    override func mouseDragged(with event: NSEvent) {
        guard !pulled, let start, item?.pulls == true else { return }
        let now = event.locationInWindow
        guard hypot(now.x - start.x, now.y - start.y) > 6 else { return }
        pulled = true
        isHighlighted = false
        onPull?(self)
    }

    override func mouseUp(with event: NSEvent) {
        defer { start = nil }
        isHighlighted = false
        if pulled {
            pulled = false
            onDrop?()
        } else if start != nil, bounds.contains(convert(event.locationInWindow, from: nil)) {
            sendAction(action, to: target)
        }
    }
}
