import AppKit

/// What the script says should be on the panel: how she is, pictures to choose from, and the settings.
struct Care: Equatable {
    struct Item: Equatable {
        let id: String
        let title: String
        let other: String?
        let art: String
        let checked: Bool
        let pulls: Bool
        let hand: Bool // ends up in the hand, so the panel would only be in the way
    }
    struct Need: Equatable {
        let title: String
        let hearts: [String]
        let low: Bool
        let spoken: String
    }
    struct Group: Equatable {
        let id: String
        let title: String
        let hint: String
        let items: [Item]
    }
    let name: String
    let mood: String
    let face: String
    let needs: [Need]
    let mute: Item
    let tabs: [Group]
    let settings: String
    let rows: [Group]
    let switches: [Item]
    let actions: [Item]

    init?(_ raw: [String: Any]) {
        guard let name = raw["name"] as? String, let mood = raw["mood"] as? String, let face = raw["face"] as? String,
              let mute = raw["mute"] as? [String: Any], let settings = raw["settings"] as? [String: Any] else { return nil }
        self.mute = Care.item(mute)
        self.name = name
        self.mood = mood
        self.face = face
        needs = Care.list(raw["needs"]).map { need in
            Need(title: need["title"] as? String ?? "", hearts: need["hearts"] as? [String] ?? [], low: need["low"] as? Bool ?? false, spoken: need["text"] as? String ?? "")
        }
        tabs = Care.list(raw["tabs"]).map(Care.group)
        self.settings = settings["title"] as? String ?? ""
        rows = Care.list(settings["rows"]).map(Care.group)
        switches = Care.list(settings["switches"]).map(Care.item)
        actions = Care.list(settings["actions"]).map(Care.item)
    }

    private static func list(_ raw: Any?) -> [[String: Any]] { raw as? [[String: Any]] ?? [] }
    private static func item(_ raw: [String: Any]) -> Item {
        Item(id: raw["id"] as? String ?? "", title: raw["title"] as? String ?? "", other: raw["other"] as? String,
             art: raw["art"] as? String ?? "", checked: raw["checked"] as? Bool ?? false, pulls: raw["drag"] as? Bool ?? false, hand: raw["hand"] as? Bool ?? false)
    }
    private static func group(_ raw: [String: Any]) -> Group {
        Group(id: raw["id"] as? String ?? "", title: raw["title"] as? String ?? "", hint: raw["hint"] as? String ?? "", items: list(raw["items"]).map(item))
    }
}

/// Colors of the panel: her pink towel and warm paper.
enum Paint {
    static func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> NSColor { NSColor(srgbRed: r / 255, green: g / 255, blue: b / 255, alpha: 1) }
    static let paper = rgb(255, 250, 245), ink = rgb(43, 37, 48), soft = rgb(105, 95, 112)
    static let towel = rgb(162, 90, 131), towelSoft = rgb(241, 220, 231), tile = rgb(246, 237, 233)
    static let low = rgb(168, 50, 44)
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

/// A small button that is only a picture, such as the loudspeaker.
final class PictureButton: NSButton {
    var picture: CGImage?
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        if isHighlighted {
            Paint.paper.setFill()
            NSBezierPath(roundedRect: bounds, xRadius: 8, yRadius: 8).fill()
        }
        if let picture { Tile.draw(picture, in: bounds.insetBy(dx: 6, dy: 6)) }
    }
    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { NSBezierPath(roundedRect: bounds, xRadius: 8, yRadius: 8).fill() }
}

/// A name in the list on the left, or a plain line in the settings.
final class LineButton: NSButton {
    var chosen = false { didSet { needsDisplay = true } }
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        if chosen || isHighlighted {
            (chosen ? Paint.towel : Paint.towelSoft).setFill()
            NSBezierPath(roundedRect: bounds, xRadius: 7, yRadius: 7).fill()
        }
        let font = NSFont.systemFont(ofSize: 13, weight: chosen ? .semibold : .regular)
        let words = NSAttributedString(string: title, attributes: [.font: font, .foregroundColor: chosen ? NSColor.white : Paint.ink])
        words.draw(at: NSPoint(x: 9, y: (bounds.height - words.size().height) / 2))
    }
    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { NSBezierPath(roundedRect: bounds, xRadius: 7, yRadius: 7).fill() }
}

/// A picture that is clicked to choose it, or pulled out of the panel to put it somewhere.
final class Tile: NSButton {
    var item: Care.Item?
    var picture: CGImage?
    var onPull: ((Tile) -> Void)?
    var onDrop: (() -> Void)?
    private var start: NSPoint?
    private var pulled = false

    override var isFlipped: Bool { true }

    override func draw(_ dirtyRect: NSRect) {
        let shape = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 9, yRadius: 9)
        let chosen = item?.checked == true
        (chosen || isHighlighted ? Paint.towelSoft : Paint.tile).setFill()
        shape.fill()
        if chosen {
            Paint.towel.setStroke()
            shape.stroke()
        }
        if let picture { Tile.draw(picture, in: NSRect(x: 6, y: 6, width: bounds.width - 12, height: 54)) }
        let style = NSMutableParagraphStyle()
        style.alignment = .center
        style.lineBreakMode = .byTruncatingTail
        let words = NSAttributedString(string: title, attributes: [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: Paint.ink, .paragraphStyle: style])
        words.draw(in: NSRect(x: 2, y: bounds.height - 21, width: bounds.width - 4, height: 17))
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

    override var focusRingMaskBounds: NSRect { bounds }
    override func drawFocusRingMask() { NSBezierPath(roundedRect: bounds, xRadius: 9, yRadius: 9).fill() }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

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

/// A window without a frame that may still be used with the keyboard.
final class CareWindow: NSPanel {
    var onCancel: (() -> Void)?
    override var canBecomeKey: Bool { true }
    override func cancelOperation(_ sender: Any?) { onCancel?() }
}

/// Mikica's panel, opened from the menu bar or with a right click on her.
@MainActor
final class CarePanel: NSObject {
    /// Things only the app knows and does.
    struct Links {
        let care: () -> Care?
        let picture: (String) -> CGImage?
        let choose: (String) -> Void
        let pull: (String) -> Void
        let drop: () -> Void
        let isOn: (Care.Item) -> Bool
        let isHidden: () -> Bool
    }

    private let window: CareWindow
    private let page = TopView()
    private let links: Links
    private var shown: Care?
    private var chosen = "feed"
    private var built = ""
    private var pulling = false
    private var monitor: Any?
    private var pictures: [String: CGImage] = [:]
    private var checkedAt = 0.0
    private var scrolled = (page: "", y: CGFloat(0))

    private static let size = NSSize(width: 424, height: 376)

    var isOpen: Bool { window.isVisible }
    var frame: NSRect { window.frame }

    init(_ links: Links) {
        self.links = links
        window = CareWindow(contentRect: NSRect(origin: .zero, size: CarePanel.size), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        super.init()
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = true
        window.level = .statusBar
        window.hidesOnDeactivate = false
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.appearance = NSAppearance(named: .aqua)
        window.title = "Mikica"
        window.contentView = page
        page.wantsLayer = true
        page.layer?.backgroundColor = Paint.paper.cgColor
        page.layer?.cornerRadius = 14
        page.layer?.masksToBounds = true
        window.onCancel = { [weak self] in self?.close() }
    }

    /// corner is where its top right corner should be, in screen coordinates; it always stays on the screen.
    func open(corner: NSPoint, on screen: NSRect) {
        shown = nil
        refresh(now: true)
        let size = CarePanel.size
        let x = min(max(corner.x - size.width, screen.minX + 6), screen.maxX - size.width - 6)
        let y = min(max(corner.y - size.height, screen.minY + 6), screen.maxY - size.height - 6)
        window.setFrame(NSRect(x: x, y: y, width: size.width, height: size.height), display: true)
        window.alphaValue = 1
        window.makeKeyAndOrderFront(nil)
        guard monitor == nil else { return }
        monitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            MainActor.assumeIsolated { self?.close() }
        }
    }

    func close() {
        guard isOpen else { return }
        if pulling { drop() }
        window.orderOut(nil)
        if let monitor { NSEvent.removeMonitor(monitor) }
        monitor = nil
    }

    /// Draws again only what the script says has changed; asks at most twice a second.
    func refresh(now: Bool = false) {
        let time = ProcessInfo.processInfo.systemUptime
        guard now || (isOpen && !pulling && time - checkedAt > 0.5) else { return }
        checkedAt = time
        guard let care = links.care(), care != shown else { return }
        shown = care
        build(care)
    }

    /// Lets go when the button came up where nobody could tell the panel.
    func settle() {
        if pulling, NSEvent.pressedMouseButtons & 1 == 0 { drop() }
    }

    private func drop() {
        pulling = false
        window.animator().alphaValue = 1
        links.drop()
    }

    private func pull(_ tile: Tile) {
        guard let item = tile.item else { return }
        pulling = true
        window.animator().alphaValue = 0.15 // so she can see where it goes
        links.pull(item.id)
    }

    // MARK: Drawing

    private func build(_ care: Care) {
        let before = page.subviews.compactMap { $0 as? NSScrollView }.first
        scrolled = (built, before?.documentVisibleRect.minY ?? 0)
        built = chosen
        page.subviews.forEach { $0.removeFromSuperview() }
        page.addSubview(head(care))
        let groups = care.tabs.map { ($0.id, $0.title) } + [("settings", care.settings)]
        for (n, group) in groups.enumerated() {
            let line = LineButton(title: group.1, target: self, action: #selector(turn(_:)))
            line.identifier = NSUserInterfaceItemIdentifier(group.0)
            line.chosen = group.0 == chosen
            line.frame = NSRect(x: 8, y: 106 + CGFloat(n) * 34, width: 102, height: 32)
            page.addSubview(line)
        }
        let rule = TopView(frame: NSRect(x: 116, y: 94, width: 1, height: CarePanel.size.height - 94))
        rule.wantsLayer = true
        rule.layer?.backgroundColor = Paint.towelSoft.cgColor
        page.addSubview(rule)
        let box = NSRect(x: 117, y: 94, width: CarePanel.size.width - 117, height: CarePanel.size.height - 94)
        page.addSubview(care.tabs.first { $0.id == chosen }.map { tiles($0, in: box) } ?? settings(care, in: box))
    }

    private func label(_ text: String, _ size: CGFloat, _ color: NSColor, _ weight: NSFont.Weight = .regular) -> NSTextField {
        let label = NSTextField(labelWithString: text)
        label.font = .systemFont(ofSize: size, weight: weight)
        label.textColor = color
        return label
    }

    private func image(_ art: String) -> CGImage? {
        if let known = pictures[art] { return known }
        let made = links.picture(art)
        pictures[art] = made
        return made
    }

    private func head(_ care: Care) -> NSView {
        let head = TopView(frame: NSRect(x: 0, y: 0, width: CarePanel.size.width, height: 94))
        head.wantsLayer = true
        head.layer?.backgroundColor = Paint.towelSoft.cgColor
        let face = FaceView(frame: NSRect(x: 14, y: 12, width: 84, height: 70))
        face.picture = image(care.face)
        head.addSubview(face)
        let name = label(care.name, 17, Paint.ink, .semibold), mood = label(care.mood, 13, Paint.soft)
        name.sizeToFit()
        name.setFrameOrigin(NSPoint(x: 110, y: 9))
        mood.frame = NSRect(x: 116 + name.frame.width, y: 13, width: 260 - name.frame.width, height: 18)
        head.addSubview(name)
        head.addSubview(mood)
        for (n, need) in care.needs.enumerated() {
            let (x, y) = (112 + CGFloat(n % 2) * 154, 39 + CGFloat(n / 2) * 24)
            let title = label(need.title, 12, need.low ? Paint.low : Paint.soft, need.low ? .semibold : .regular)
            let row = HeartsView(frame: NSRect(x: x + 66, y: y + 1, width: 75, height: 14))
            title.frame = NSRect(x: x - 2, y: y, width: 68, height: 16)
            row.hearts = need.hearts.compactMap { image($0) }
            row.setAccessibilityElement(true)
            row.setAccessibilityRole(.staticText)
            row.setAccessibilityLabel(need.spoken)
            head.addSubview(title)
            head.addSubview(row)
        }
        let mute = PictureButton(title: care.mute.title, target: self, action: #selector(pick(_:)))
        mute.identifier = NSUserInterfaceItemIdentifier(care.mute.id)
        mute.picture = image(care.mute.art)
        mute.toolTip = care.mute.title
        mute.frame = NSRect(x: CarePanel.size.width - 42, y: 6, width: 34, height: 28)
        head.addSubview(mute)
        return head
    }

    private func tiles(_ group: Care.Group, in box: NSRect) -> NSView {
        let view = TopView(frame: box), bottom = CGFloat((group.items.count + 2) / 3) * 88 + 14
        for (n, item) in group.items.enumerated() {
            let tile = Tile(title: item.title, target: self, action: #selector(pick(_:)))
            tile.item = item
            tile.picture = image(item.art)
            tile.identifier = NSUserInterfaceItemIdentifier(item.id)
            tile.frame = NSRect(x: 10 + CGFloat(n % 3) * 96, y: 10 + CGFloat(n / 3) * 88, width: 90, height: 82)
            tile.onPull = { [weak self] in self?.pull($0) }
            tile.onDrop = { [weak self] in self?.drop() }
            view.addSubview(tile)
        }
        if !group.hint.isEmpty, group.items.count <= 6 {
            let hint = NSTextField(wrappingLabelWithString: group.hint)
            hint.font = .systemFont(ofSize: 12)
            hint.textColor = Paint.soft
            hint.isSelectable = false
            hint.frame = NSRect(x: 11, y: box.height - 42, width: box.width - 22, height: 34)
            view.addSubview(hint)
        }
        guard bottom > box.height else { return view }
        view.frame = NSRect(x: 0, y: 0, width: box.width, height: bottom)
        return scrolling(view, in: box)
    }

    /// A page that is longer than the panel; it stays where it was when it is drawn again.
    private func scrolling(_ list: NSView, in box: NSRect) -> NSView {
        let scroll = NSScrollView(frame: box)
        scroll.drawsBackground = false
        scroll.hasVerticalScroller = true
        scroll.scrollerStyle = .overlay
        scroll.documentView = list
        if scrolled.page == chosen { list.scroll(NSPoint(x: 0, y: scrolled.y)) }
        return scroll
    }

    private func settings(_ care: Care, in box: NSRect) -> NSView {
        let list = TopView()
        let wide = box.width - 34
        var y: CGFloat = 10
        for row in care.rows {
            let title = label(row.title, 12, Paint.soft)
            title.frame = NSRect(x: 10, y: y, width: wide, height: 16)
            let choice = NSSegmentedControl(labels: row.items.map(\.title), trackingMode: .selectOne, target: self, action: #selector(set(_:)))
            choice.identifier = NSUserInterfaceItemIdentifier(row.items.map(\.id).joined(separator: " "))
            choice.segmentDistribution = .fillEqually
            choice.controlSize = .small
            choice.font = .systemFont(ofSize: 11)
            choice.selectedSegment = row.items.firstIndex { $0.checked } ?? -1
            choice.setAccessibilityLabel(row.title)
            choice.frame = NSRect(x: 8, y: y + 18, width: wide, height: 22)
            list.addSubview(title)
            list.addSubview(choice)
            y += 50
        }
        for item in care.switches {
            let box = NSButton(checkboxWithTitle: item.title, target: self, action: #selector(pick(_:)))
            box.identifier = NSUserInterfaceItemIdentifier(item.id)
            box.state = links.isOn(item) ? .on : .off
            box.frame = NSRect(x: 10, y: y, width: wide, height: 20)
            list.addSubview(box)
            y += 26
        }
        y += 4
        for item in care.actions {
            let line = LineButton(title: item.id == "app.hide" && links.isHidden() ? item.other ?? item.title : item.title, target: self, action: #selector(pick(_:)))
            line.identifier = NSUserInterfaceItemIdentifier(item.id)
            line.frame = NSRect(x: 3, y: y, width: wide, height: 26)
            list.addSubview(line)
            y += 27
        }
        list.frame = NSRect(x: 0, y: 0, width: box.width - 16, height: y + 8)
        return scrolling(list, in: box)
    }

    // MARK: Choosing

    @objc private func turn(_ line: NSButton) {
        chosen = line.identifier?.rawValue ?? chosen
        if let shown { build(shown) }
    }

    @objc private func pick(_ button: NSButton) {
        guard let id = button.identifier?.rawValue else { return }
        links.choose(id)
        if (button as? Tile)?.item?.hand == true { close() } else { again() }
    }

    @objc private func set(_ choice: NSSegmentedControl) {
        let ids = (choice.identifier?.rawValue ?? "").split(separator: " ")
        guard ids.indices.contains(choice.selectedSegment) else { return }
        links.choose(String(ids[choice.selectedSegment]))
        again()
    }

    /// The script answers at its next step.
    private func again() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in
            MainActor.assumeIsolated {
                guard let self, self.isOpen else { return }
                self.shown = nil
                self.refresh(now: true)
            }
        }
    }

    /// For testing: turns to a page and says whether every picture on it is there.
    func test(page id: String) -> Bool {
        chosen = id
        shown = nil
        refresh(now: true)
        let all = page.subviews.flatMap { ($0 as? NSScrollView)?.documentView?.subviews ?? $0.subviews }.compactMap { $0 as? Tile }
        return !all.isEmpty && all.allSatisfy { $0.picture != nil }
    }
}

/// Her portrait next to her name.
final class FaceView: TopView {
    var picture: CGImage? { didSet { needsDisplay = true } }
    override func draw(_ dirtyRect: NSRect) {
        if let picture { Tile.draw(picture, in: bounds) }
    }
}
