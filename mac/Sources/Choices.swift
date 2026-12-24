import AppKit

/// Several words of which one is chosen, on a common track like Apple's, but in the colors of the panel.
final class ChoiceRow: TopView {
    static let height: CGFloat = 26

    init(_ items: [Care.Choice], name: String, wide: CGFloat, target: AnyObject, action: Selector) {
        super.init(frame: NSRect(x: 0, y: 0, width: wide, height: ChoiceRow.height))
        setAccessibilityElement(true)
        setAccessibilityRole(.radioGroup)
        setAccessibilityLabel(name)
        let each = (wide - 4) / CGFloat(max(1, items.count))
        for (n, item) in items.enumerated() {
            let button = ChoiceButton(title: item.title, target: target, action: action)
            button.identifier = NSUserInterfaceItemIdentifier(item.id)
            button.isChosen = item.checked
            button.setAccessibilityRole(.radioButton)
            button.setAccessibilityValue(item.checked ? 1 : 0)
            button.frame = NSRect(x: 2 + CGFloat(n) * each, y: 2, width: each, height: ChoiceRow.height - 4)
            addSubview(button)
        }
    }

    required init?(coder: NSCoder) { nil }

    override func draw(_ dirtyRect: NSRect) {
        Paint.ink.withAlphaComponent(0.09).setFill()
        NSBezierPath(roundedRect: bounds, xRadius: 11, yRadius: 11).fill()
    }
}

final class ChoiceButton: HoverButton {
    var isChosen = false
    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: 9, yRadius: 9) }

    override func draw(_ dirtyRect: NSRect) {
        if isChosen {
            NSGraphicsContext.saveGraphicsState()
            let shade = NSShadow()
            shade.shadowColor = Paint.ink.withAlphaComponent(0.2)
            shade.shadowBlurRadius = 2
            shade.shadowOffset = NSSize(width: 0, height: -0.5)
            shade.set()
            NSColor(white: 1, alpha: 0.94).setFill()
            NSBezierPath(roundedRect: bounds.insetBy(dx: 1, dy: 1), xRadius: 8, yRadius: 8).fill()
            NSGraphicsContext.restoreGraphicsState()
        } else if isUnder || isHighlighted {
            NSColor(white: 1, alpha: isHighlighted ? 0.6 : 0.35).setFill()
            shape.fill()
        }
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12, weight: isChosen ? .semibold : .regular), .foregroundColor: Paint.ink])
        let size = words.size()
        words.draw(at: NSPoint(x: ((bounds.width - size.width) / 2).rounded(), y: ((bounds.height - size.height) / 2).rounded()))
    }
}

/// On or off.
final class Lever: HoverButton {
    static let size = NSSize(width: 38, height: 22)
    var isOn = false
    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: bounds.height / 2, yRadius: bounds.height / 2) }

    override func draw(_ dirtyRect: NSRect) {
        if isOn { NSGradient(starting: Paint.rgb(184, 107, 152), ending: Paint.towel)?.draw(in: shape, angle: 90) } else {
            Paint.ink.withAlphaComponent(isUnder ? 0.3 : 0.24).setFill()
            shape.fill()
        }
        let side = bounds.height - 4, knob = NSRect(x: isOn ? bounds.width - side - 2 : 2, y: 2, width: side, height: side)
        let shade = NSShadow()
        shade.shadowColor = Paint.ink.withAlphaComponent(0.35)
        shade.shadowBlurRadius = 2
        shade.shadowOffset = NSSize(width: 0, height: -0.5)
        shade.set()
        NSColor.white.setFill()
        NSBezierPath(ovalIn: knob).fill()
    }
}
