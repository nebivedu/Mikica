import AppKit

/// The look of everything that lies over the desktop: Apple's Liquid Glass on macOS 26, frosted glass before that.
/// The words for Liquid Glass are only known to the tools for macOS 26, so older tools leave it out.
@MainActor
enum Glass {
    /// A plate of glass with something on it.
    static func plate(_ content: NSView, corner: CGFloat) -> NSView {
        #if compiler(>=6.2)
        if #available(macOS 26, *) {
            let glass = NSGlassEffectView(frame: content.frame)
            glass.cornerRadius = corner
            glass.tintColor = Paint.towelSoft.withAlphaComponent(0.35)
            glass.contentView = content
            return glass
        }
        #endif
        let frost = NSVisualEffectView(frame: content.frame)
        frost.material = .popover
        frost.blendingMode = .behindWindow
        frost.state = .active
        frost.maskImage = mask(corner)
        content.autoresizingMask = [.width, .height]
        frost.addSubview(content)
        return frost
    }

    /// Whether this Mac shows Liquid Glass.
    static var isLiquid: Bool {
        #if compiler(>=6.2)
        if #available(macOS 26, *) { return true }
        #endif
        return false
    }

    /// Round corners for frosted glass; the middle stretches.
    private static func mask(_ corner: CGFloat) -> NSImage {
        let side = corner * 2 + 1
        let image = NSImage(size: NSSize(width: side, height: side), flipped: false) { box in
            NSColor.black.setFill()
            NSBezierPath(roundedRect: box, xRadius: corner, yRadius: corner).fill()
            return true
        }
        image.capInsets = NSEdgeInsets(top: corner, left: corner, bottom: corner, right: corner)
        image.resizingMode = .stretch
        return image
    }

    /// A window that is nothing but a plate of glass.
    static func window(_ content: NSView, corner: CGFloat) -> CareWindow {
        let window = CareWindow(contentRect: content.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = !isLiquid // the shadow of a window is square behind Liquid Glass, which has a rim of its own
        window.level = .statusBar
        window.hidesOnDeactivate = false
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.appearance = NSAppearance(named: .aqua) // she is black and could not be seen on dark glass
        window.title = "Mikica"
        window.contentView = plate(content, corner: corner)
        return window
    }

    static func symbol(_ name: String, size: CGFloat, color: NSColor) -> NSImage? {
        let look = NSImage.SymbolConfiguration(pointSize: size, weight: .medium).applying(.init(paletteColors: [color]))
        return NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(look)
    }
}

/// A window without a frame that may still be used with the keyboard.
final class CareWindow: NSPanel {
    var onCancel: (() -> Void)?
    override var canBecomeKey: Bool { true }
    override func cancelOperation(_ sender: Any?) { onCancel?() }
}

/// A button that knows whether the cursor is on it.
class HoverButton: NSButton {
    private(set) var isUnder = false { didSet { needsDisplay = true } }
    override var isFlipped: Bool { true }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func updateTrackingAreas() {
        trackingAreas.forEach { removeTrackingArea($0) }
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
        super.updateTrackingAreas()
    }
    /// The panel is often drawn again under a cursor that does not move.
    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        if let window, window.isVisible { isUnder = bounds.contains(convert(window.mouseLocationOutsideOfEventStream, from: nil)) }
    }
    override func mouseEntered(with event: NSEvent) { isUnder = true }
    override func mouseExited(with event: NSEvent) { isUnder = false }
    /// What the keyboard is on gets a ring in this shape.
    var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: 12, yRadius: 12) }
    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { shape.fill() }
}

/// A pill of clear glass with a word, a symbol or one of her pictures on it.
final class GlassButton: HoverButton {
    static let height: CGFloat = 32 // with room for its shadow
    var picture: CGImage?
    var symbol: String?
    var isMain = false

    private var words: NSAttributedString {
        NSAttributedString(string: picture == nil ? title : "", attributes: [.font: NSFont.systemFont(ofSize: 12, weight: .medium), .foregroundColor: isMain ? NSColor.white : Paint.ink])
    }
    /// As wide as its word needs.
    var room: CGFloat { picture != nil ? GlassButton.height : ceil(words.size().width) + 28 + (symbol == nil ? 0 : 19) }
    override var shape: NSBezierPath { let box = bounds.insetBy(dx: 2, dy: 2); return NSBezierPath(roundedRect: box, xRadius: box.height / 2, yRadius: box.height / 2) }

    override func draw(_ dirtyRect: NSRect) {
        let light: CGFloat = isHighlighted ? 0.3 : isUnder ? 0.95 : 0.78
        NSGraphicsContext.saveGraphicsState()
        let shade = NSShadow()
        shade.shadowColor = Paint.ink.withAlphaComponent(0.22)
        shade.shadowBlurRadius = 2.5
        shade.shadowOffset = NSSize(width: 0, height: -1)
        shade.set()
        (isMain ? Paint.towel : NSColor(white: 1, alpha: 0.5)).setFill()
        shape.fill()
        NSGraphicsContext.restoreGraphicsState()
        let sheen = isMain ? NSGradient(starting: Paint.rgb(192, 119, 161), ending: isHighlighted ? Paint.rgb(140, 74, 112) : Paint.towel)
            : NSGradient(starting: NSColor(white: 1, alpha: light), ending: NSColor(white: 1, alpha: light * 0.5))
        sheen?.draw(in: shape, angle: 90)
        NSColor(white: 1, alpha: isMain ? 0.5 : 0.9).setStroke()
        shape.stroke()
        if let picture { return Tile.draw(picture, in: bounds.insetBy(dx: 6, dy: 9)) }
        let size = words.size()
        var x = ((bounds.width - size.width - (symbol == nil ? 0 : 19)) / 2).rounded()
        if let symbol, let image = Glass.symbol(symbol, size: 12, color: isMain ? .white : Paint.ink) {
            image.draw(in: NSRect(x: x - 1, y: ((bounds.height - image.size.height) / 2).rounded(), width: image.size.width, height: image.size.height), from: .zero, operation: .sourceOver, fraction: 0.85, respectFlipped: true, hints: nil)
            x += 19
        }
        words.draw(at: NSPoint(x: x, y: ((bounds.height - size.height) / 2).rounded()))
    }
}

/// The bead that takes one thing away. It sits on the corner of a picture, like on the home screen of a phone.
final class MinusButton: HoverButton {
    static let side: CGFloat = 32 // easier to hit than it looks
    private let bead: CGFloat = 22
    override var shape: NSBezierPath {
        let size = isUnder ? bead + 2 : bead
        return NSBezierPath(ovalIn: NSRect(x: bounds.midX - size / 2, y: bounds.midY - size / 2, width: size, height: size))
    }

    /// Comes up out of its middle, for somebody who does not mind movement.
    func popUp() {
        guard !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
        wantsLayer = true
        let middle = MinusButton.side / 2, small = CATransform3DTranslate(CATransform3DScale(CATransform3DMakeTranslation(middle, middle, 0), 0.4, 0.4, 1), -middle, -middle, 0)
        let grow = CASpringAnimation(keyPath: "transform")
        grow.fromValue = NSValue(caTransform3D: small)
        grow.toValue = NSValue(caTransform3D: CATransform3DIdentity)
        grow.damping = 14
        grow.stiffness = 420
        grow.duration = 0.35
        layer?.add(grow, forKey: "popUp")
    }

    override func draw(_ dirtyRect: NSRect) {
        NSGraphicsContext.saveGraphicsState()
        let shade = NSShadow()
        shade.shadowColor = Paint.rgb(74, 28, 56).withAlphaComponent(0.45)
        shade.shadowBlurRadius = 4
        shade.shadowOffset = NSSize(width: 0, height: -1.5)
        shade.set()
        NSColor.white.setFill()
        shape.fill()
        NSGraphicsContext.restoreGraphicsState()
        let glass = NSBezierPath(ovalIn: shape.bounds.insetBy(dx: 1.5, dy: 1.5)), box = glass.bounds
        let (top, bottom) = isHighlighted ? (Paint.rgb(171, 101, 144), Paint.rgb(118, 56, 92)) : isUnder ? (Paint.rgb(220, 145, 191), Paint.rgb(160, 84, 130)) : (Paint.rgb(204, 132, 175), Paint.rgb(143, 74, 115))
        NSGradient(starting: top, ending: bottom)?.draw(in: glass, angle: 90)
        let light = NSBezierPath(roundedRect: NSRect(x: box.minX + 2.5, y: box.minY + 0.5, width: box.width - 5, height: 8), xRadius: 4, yRadius: 4) // from above, like on a glass bead
        NSGradient(starting: NSColor(white: 1, alpha: 0.75), ending: NSColor(white: 1, alpha: 0.05))?.draw(in: light, angle: 90)
        NSColor.white.setFill()
        NSBezierPath(roundedRect: NSRect(x: bounds.midX - 5, y: bounds.midY - 1.25, width: 10, height: 2.5), xRadius: 1.25, yRadius: 1.25).fill()
    }
}
