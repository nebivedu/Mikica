import AppKit
import QuartzCore

/// A see-through panel over the whole screen that never takes clicks, with one layer per picture.
/// Core Animation keeps the pictures on the graphics chip, so a cat that does not move costs nothing.
@MainActor
final class Stage {
    private let panel = Stage.makePanel()
    private let root = CALayer()
    let view = NSView()
    private var layers: [String: CALayer] = [:]
    private var shown: [String: String] = [:]
    private var images: [String: CGImage] = [:]
    private var cardLayer: CALayer?
    private var card: Card?
    private var size = CGSize.zero
    private var scale: CGFloat = 2

    /// False while a full screen app or video covers the desktop.
    var isVisible: Bool { panel.occlusionState.contains(.visible) }

    static func makePanel() -> NSPanel {
        let panel = NSPanel(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .floating
        panel.hidesOnDeactivate = false
        panel.isReleasedWhenClosed = false
        panel.animationBehavior = .none
        panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        if CommandLine.arguments.contains("--trial-full") { panel.collectionBehavior.insert(.fullScreenNone) } // a trial: stay away from full screen apps
        return panel
    }

    init() {
        view.layer = root // set before wantsLayer: the view hosts this layer and draws nothing itself
        view.wantsLayer = true
        panel.contentView = view
        panel.ignoresMouseEvents = true
    }

    func fit(_ screen: NSScreen) {
        panel.setFrame(screen.frame, display: true)
        size = screen.frame.size
        scale = screen.backingScaleFactor
    }

    func show() { panel.orderFrontRegardless() }
    func hide() { panel.orderOut(nil) }

    func draw(_ sprites: [Sprite], card: Card?, image: (Sprite) -> CGImage?) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        for sprite in sprites {
            let layer = layers[sprite.id] ?? addLayer(sprite.id)
            if shown[sprite.id] != sprite.art, let made = picture(sprite, image) {
                layer.contents = made
                let dot = sprite.frame.width * scale / CGFloat(max(1, sprite.width)) // screen pixels for one of her dots
                layer.magnificationFilter = dot == dot.rounded() ? .nearest : .linear
                shown[sprite.id] = sprite.art
            }
            let frame = place(sprite.frame)
            if layer.frame != frame { layer.frame = frame }
            if layer.zPosition != sprite.z { layer.zPosition = sprite.z }
            if layer.opacity != sprite.opacity { layer.opacity = sprite.opacity }
        }
        let present = Set(sprites.map(\.id))
        for id in layers.keys.filter({ !present.contains($0) }) {
            layers.removeValue(forKey: id)?.removeFromSuperlayer()
            shown[id] = nil
        }
        draw(card)
    }

    /// Layers count from the bottom, Mikica from the top; edges are put on whole pixels so the dots stay sharp.
    private func place(_ frame: CGRect) -> CGRect {
        let x = (frame.minX * scale).rounded() / scale
        let y = ((size.height - frame.maxY) * scale).rounded() / scale
        return CGRect(x: x, y: y, width: frame.width, height: frame.height)
    }

    private func addLayer(_ id: String) -> CALayer {
        let layer = CALayer()
        layer.magnificationFilter = .nearest
        layer.minificationFilter = .nearest
        layer.contentsGravity = .resize
        root.addSublayer(layer)
        layers[id] = layer
        return layer
    }

    /// Food and toys are kept, Mikica is new every time.
    private func picture(_ sprite: Sprite, _ make: (Sprite) -> CGImage?) -> CGImage? {
        if sprite.id == "cat" { return make(sprite) }
        if let known = images[sprite.art] { return known }
        let picture = make(sprite)
        images[sprite.art] = picture
        return picture
    }

    private func draw(_ next: Card?) {
        guard next != card else { return }
        if next?.text != card?.text {
            cardLayer?.removeFromSuperlayer()
            cardLayer = next.map { Stage.cardLayer($0.text, scale: scale) }
            if let cardLayer { root.addSublayer(cardLayer) }
        }
        card = next
        guard let next, let cardLayer else { return }
        let box = cardLayer.bounds.size
        let x = min(max(next.x - box.width / 2, 12), size.width - box.width - 12)
        let top = max(next.y - box.height, 36)
        cardLayer.frame = CGRect(x: x.rounded(), y: (size.height - top - box.height).rounded(), width: box.width, height: box.height)
    }

    private static func cardLayer(_ text: String, scale: CGFloat) -> CALayer {
        let style = NSMutableParagraphStyle()
        style.alignment = .center
        let words = NSAttributedString(string: text, attributes: [
            .font: NSFont.systemFont(ofSize: 15), .foregroundColor: NSColor(srgbRed: 0.14, green: 0.19, blue: 0.25, alpha: 1), .paragraphStyle: style,
        ])
        let room = words.boundingRect(with: NSSize(width: 236, height: 600), options: [.usesLineFragmentOrigin, .usesFontLeading])
        let label = CATextLayer()
        label.string = words
        label.isWrapped = true
        label.alignmentMode = .center
        label.contentsScale = scale
        label.frame = CGRect(x: 16, y: 11, width: ceil(room.width) + 4, height: ceil(room.height) + 2)
        let card = CALayer()
        card.bounds = CGRect(x: 0, y: 0, width: label.frame.width + 32, height: label.frame.height + 22)
        card.backgroundColor = CGColor(srgbRed: 1, green: 0.99, blue: 0.965, alpha: 1)
        card.cornerRadius = 12
        card.shadowOpacity = 0.28
        card.shadowRadius = 12
        card.shadowOffset = CGSize(width: 0, height: -5)
        card.zPosition = 30
        card.addSublayer(label)
        return card
    }
}

/// A small invisible panel that lies over whatever can be touched under the cursor, so all other clicks reach her apps.
final class TouchPanel: NSView {
    var onPress: (() -> Void)?
    var onRelease: (() -> Void)?
    var onMenu: (() -> Void)?
    var onMove: ((Double) -> Void)?
    private let panel = Stage.makePanel()
    private(set) var pressed = false

    var windowNumber: Int { panel.windowNumber }

    init() {
        super.init(frame: .zero)
        panel.contentView = self
        panel.ignoresMouseEvents = true
        panel.backgroundColor = NSColor(white: 0, alpha: 0.005) // cannot be seen, but clicks fall through a window with no color at all
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
    }

    required init?(coder: NSCoder) { return nil }

    /// box is in points from the top left corner of the screen; nil lets every click through.
    /// Nothing changes while the button is down, or a drag would end halfway.
    func cover(_ box: CGRect?, on screen: NSRect) {
        guard !pressed else { return }
        guard let box else {
            if !panel.ignoresMouseEvents {
                panel.ignoresMouseEvents = true
                panel.orderOut(nil)
            }
            return
        }
        let frame = NSRect(x: screen.minX + box.minX, y: screen.maxY - box.maxY, width: box.width, height: box.height)
        if panel.frame != frame { panel.setFrame(frame, display: false) }
        if panel.ignoresMouseEvents {
            panel.ignoresMouseEvents = false
            panel.orderFrontRegardless()
        }
    }

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func resetCursorRects() { addCursorRect(bounds, cursor: .openHand) }
    override func mouseMoved(with event: NSEvent) { onMove?(hypot(Double(event.deltaX), Double(event.deltaY))) }
    override func mouseExited(with event: NSEvent) { onMove?(0) }

    override func mouseDown(with event: NSEvent) {
        if event.modifierFlags.contains(.control) {
            onMenu?()
            return
        }
        pressed = true
        onPress?()
    }

    override func mouseUp(with event: NSEvent) {
        guard pressed else { return }
        pressed = false
        onRelease?()
    }

    override func rightMouseDown(with event: NSEvent) { onMenu?() }

    /// Lets go when the button came up somewhere else, for example behind the lock screen.
    func settle() {
        guard pressed, NSEvent.pressedMouseButtons & 1 == 0 else { return }
        pressed = false
        onRelease?()
    }
}
