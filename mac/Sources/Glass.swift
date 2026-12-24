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

    /// What lies directly on the plate: a thin veil, so that words stay readable over any wallpaper, and light along its rim.
    static func sheet(_ size: NSSize, corner: CGFloat) -> TopView {
        let sheet = TopView(frame: NSRect(origin: .zero, size: size))
        sheet.wantsLayer = true
        sheet.layer?.backgroundColor = Paint.veil.cgColor
        sheet.layer?.cornerRadius = corner
        if !isLiquid { // which has a rim of its own
            sheet.layer?.borderColor = NSColor(white: 1, alpha: 0.6).cgColor
            sheet.layer?.borderWidth = 1
        }
        return sheet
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

    /// A window that is nothing but a plate of glass. Around Liquid Glass it has room for the shadow, which would otherwise be cut off
    /// in a straight line. Above there is only a little, so that the window never lies over the menu bar.
    static func window(_ content: NSView, corner: CGFloat) -> CareWindow {
        let around = isLiquid ? NSEdgeInsets(top: 6, left: 32, bottom: 36, right: 32) : NSEdgeInsets()
        let room = RoomView(frame: NSRect(x: 0, y: 0, width: content.frame.width + around.left + around.right, height: content.frame.height + around.top + around.bottom))
        let window = CareWindow(contentRect: room.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.around = around
        window.hasShadow = !isLiquid // the shadow of a window is square behind Liquid Glass, which has one of its own
        window.level = .statusBar
        window.hidesOnDeactivate = false
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.appearance = NSAppearance(named: .aqua) // she is black and could not be seen on dark glass
        window.title = "Mikica"
        let glass = plate(content, corner: corner)
        glass.setFrameOrigin(NSPoint(x: around.left, y: around.bottom))
        room.addSubview(glass)
        window.contentView = room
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
    var onBeside: (() -> Void)? // after a click in the room around the glass
    var around = NSEdgeInsets()
    /// Where its glass is on the screen, without the room around it.
    var glass: NSRect {
        get { NSRect(x: frame.minX + around.left, y: frame.minY + around.bottom, width: frame.width - around.left - around.right, height: frame.height - around.top - around.bottom) }
        set { setFrame(NSRect(x: newValue.minX - around.left, y: newValue.minY - around.bottom, width: newValue.width + around.left + around.right, height: newValue.height + around.top + around.bottom), display: true) }
    }
    override var canBecomeKey: Bool { true }
    override func cancelOperation(_ sender: Any?) { onCancel?() }
}

/// The empty room around the glass. A click there is a click next to the panel. Clicks on the glass that nothing on it took come up
/// to here as well, and they do nothing.
final class RoomView: NSView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) { tell(event) }
    override func rightMouseDown(with event: NSEvent) { tell(event) }
    private func tell(_ event: NSEvent) {
        let place = convert(event.locationInWindow, from: nil)
        guard !subviews.contains(where: { $0.frame.contains(place) }) else { return }
        (window as? CareWindow)?.onBeside?()
    }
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
    /// How small it gets while it is pressed.
    var gives: CGFloat { 1 }
    override func mouseDown(with event: NSEvent) {
        if gives < 1 { Motion.press(self, to: gives) }
        super.mouseDown(with: event) // until it is let go
        if gives < 1 { Motion.press(self, to: 1) }
    }
    override func mouseEntered(with event: NSEvent) { isUnder = true }
    override func mouseExited(with event: NSEvent) { isUnder = false }
    /// What the keyboard is on gets a ring in this shape.
    var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: 12, yRadius: 12) }
    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { shape.fill() }
}

/// A pill of clear glass with a word on it, perhaps after a symbol.
final class GlassButton: HoverButton {
    static let height: CGFloat = 32 // with room for its shadow
    var symbol: String?
    var isMain = false
    var look = Shine.button
    override var gives: CGFloat { 0.93 }

    private var words: NSAttributedString {
        NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12, weight: .medium), .foregroundColor: isMain ? NSColor.white : Paint.ink])
    }
    /// As wide as its word needs.
    var room: CGFloat { ceil(words.size().width) + 28 + (symbol == nil ? 0 : 19) }
    override var shape: NSBezierPath { let box = bounds.insetBy(dx: 2, dy: 2); return NSBezierPath(roundedRect: box, xRadius: box.height / 2, yRadius: box.height / 2) }

    override func draw(_ dirtyRect: NSRect) {
        let isTouched = isUnder || isHighlighted
        Shine.draw(bounds.insetBy(dx: 2, dy: 2), corner: bounds.height, look: isMain ? (isTouched ? Shine.darkTouched : Shine.dark) : (isTouched ? Shine.full : look), shade: 2.5)
        let size = words.size()
        var x = ((bounds.width - size.width - (symbol == nil ? 0 : 19)) / 2).rounded()
        if let symbol, let image = Glass.symbol(symbol, size: 12, color: isMain ? .white : Paint.ink) {
            image.draw(in: NSRect(x: x - 1, y: ((bounds.height - image.size.height) / 2).rounded(), width: image.size.width, height: image.size.height), from: .zero, operation: .sourceOver, fraction: 0.85, respectFlipped: true, hints: nil)
            x += 19
        }
        words.draw(at: NSPoint(x: x, y: ((bounds.height - size.height) / 2).rounded()))
    }
}

/// Takes one thing away. It sits on the corner of a picture, round and light with a dark line, like on an iPhone when its apps are put away.
final class MinusButton: HoverButton {
    static let side: CGFloat = 32 // easier to hit than it looks
    override var gives: CGFloat { 0.88 }
    override var shape: NSBezierPath { NSBezierPath(ovalIn: bounds.insetBy(dx: 5, dy: 5)) }

    /// Grows a little under the cursor.
    override func draw(_ dirtyRect: NSRect) {
        let edge: CGFloat = isUnder || isHighlighted ? 4 : 5, box = bounds.insetBy(dx: edge, dy: edge)
        Shine.draw(box, corner: box.height / 2, look: Shine.pebble, shade: 3)
        Paint.ink.setFill()
        NSBezierPath(roundedRect: NSRect(x: bounds.midX - 5, y: bounds.midY - 1, width: 10, height: 2), xRadius: 1, yRadius: 1).fill()
    }
}
