import AppKit

/// Several words of which one is chosen, on a common track. Glass slides below the one that is.
final class ChoiceRow: TopView {
    static let height: CGFloat = 26
    private(set) var thumb: GlassView?

    init(_ items: [Care.Item], name: String, wide: CGFloat, target: AnyObject, action: Selector) {
        super.init(frame: NSRect(x: 0, y: 0, width: wide, height: ChoiceRow.height))
        setAccessibilityElement(true)
        setAccessibilityRole(.radioGroup)
        setAccessibilityLabel(name)
        let each = (wide - 4) / CGFloat(max(1, items.count))
        let boxes = items.indices.map { NSRect(x: 2 + CGFloat($0) * each, y: 2, width: each, height: ChoiceRow.height - 4) }
        if let chosen = items.firstIndex(where: { $0.checked }) {
            let glass = GlassView(boxes[chosen], corner: 11, look: Shine.full)
            addSubview(glass)
            thumb = glass
        }
        for (item, box) in zip(items, boxes) {
            let button = ChoiceButton(title: item.title, target: target, action: action)
            button.identifier = NSUserInterfaceItemIdentifier(item.id)
            button.isChosen = item.checked
            button.setAccessibilityRole(.radioButton)
            button.setAccessibilityValue(item.checked ? 1 : 0)
            button.frame = box
            addSubview(button)
        }
    }

    required init?(coder: NSCoder) { nil }

    override func draw(_ dirtyRect: NSRect) {
        Paint.ink.withAlphaComponent(0.09).setFill()
        NSBezierPath(roundedRect: bounds, xRadius: 13, yRadius: 13).fill()
    }
}

final class ChoiceButton: HoverButton {
    var isChosen = false
    override var gives: CGFloat { 0.93 }
    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: 11, yRadius: 11) }

    override func draw(_ dirtyRect: NSRect) {
        if !isChosen, isUnder || isHighlighted {
            NSColor(white: 1, alpha: isHighlighted ? 0.5 : 0.35).setFill()
            shape.fill()
        }
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12, weight: isChosen ? .semibold : .regular), .foregroundColor: Paint.ink])
        let size = words.size()
        words.draw(at: NSPoint(x: ((bounds.width - size.width) / 2).rounded(), y: ((bounds.height - size.height) / 2).rounded()))
    }
}

/// On or off, like Apple's: green when it is on.
final class Lever: HoverButton {
    static let size = NSSize(width: 38, height: 22)
    static let travel: CGFloat = 12 // how far its knob goes
    let knob = GlassView(NSRect(x: 2, y: 2, width: 22, height: 18), corner: 9, look: Shine.knob)
    var isOn = false {
        didSet {
            knob.setFrameOrigin(NSPoint(x: 2 - GlassView.room + (isOn ? Lever.travel : 0), y: 2 - GlassView.room))
            if knob.superview == nil { addSubview(knob) }
            needsDisplay = true
        }
    }
    override var shape: NSBezierPath { NSBezierPath(roundedRect: bounds, xRadius: bounds.height / 2, yRadius: bounds.height / 2) }

    override func draw(_ dirtyRect: NSRect) {
        (isOn ? Paint.on : Paint.ink.withAlphaComponent(isUnder ? 0.28 : 0.2)).setFill()
        shape.fill()
    }
}
