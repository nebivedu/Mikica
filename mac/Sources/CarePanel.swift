import AppKit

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
        let isOn: (Care.Choice) -> Bool
        let isHidden: () -> Bool
    }

    private let window: CareWindow
    private let page = TopView(frame: NSRect(origin: .zero, size: CarePanel.size))
    private let links: Links
    private var shown: Care?
    private var chosen = "feed"
    private var pulling = false
    private var monitor: Any?
    private var pictures: [String: CGImage] = [:]
    private var checkedAt = 0.0
    private var out = Set<String>() // beads that were already there and need not pop up again

    static let size = NSSize(width: 488, height: 440)
    static let corner: CGFloat = 26
    /// Where the pages are, below her portrait and right of their names.
    private static let body = NSRect(x: 148, y: 106, width: 328, height: 322)
    private static let foot: CGFloat = 278 // from the top of a page
    private static let reach: CGFloat = 11 // how far a bead lies over the corner of its picture
    private static let symbols = ["feed": "fork.knife", "play": "tennisball.fill", "place": "bed.double.fill", "climb": "macwindow",
                                  "decor": "leaf.fill", "ask": "bubble.left.fill", "settings": "slider.horizontal.3"]

    var isOpen: Bool { window.isVisible }
    var frame: NSRect { window.frame }

    init(_ links: Links) {
        self.links = links
        page.wantsLayer = true
        page.layer?.backgroundColor = Paint.veil.cgColor
        page.layer?.cornerRadius = CarePanel.corner
        window = Glass.window(page, corner: CarePanel.corner)
        super.init()
        window.onCancel = { [weak self] in self?.close() }
    }

    /// corner is where its top right corner should be, in screen coordinates; it always stays on the screen.
    func open(corner: NSPoint, on screen: NSRect) {
        shown = nil
        refresh(now: true)
        let size = CarePanel.size
        let x = min(max(corner.x - size.width, screen.minX + 8), screen.maxX - size.width - 8)
        let y = min(max(corner.y - size.height, screen.minY + 8), screen.maxY - size.height - 6)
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
        let focused = (window.firstResponder as? NSView)?.identifier // the keyboard stays where it was
        page.subviews.forEach { $0.removeFromSuperview() }
        page.addSubview(head(care))
        let groups = care.tabs.map { ($0.id, $0.title) } + [("settings", care.settings)]
        for (n, group) in groups.enumerated() {
            let line = LineButton(title: group.1, target: self, action: #selector(turn(_:)))
            line.identifier = NSUserInterfaceItemIdentifier(group.0)
            line.chosen = group.0 == chosen
            line.symbol = CarePanel.symbols[group.0] ?? "pawprint.fill"
            line.setAccessibilityRole(.radioButton)
            line.setAccessibilityValue(line.chosen ? 1 : 0)
            line.frame = NSRect(x: 12, y: CarePanel.body.minY + CGFloat(n) * 39, width: 124, height: 36)
            page.addSubview(line)
        }
        let reach = CarePanel.reach, full = CarePanel.body // the page is larger than its pictures, because nothing outside of it could be clicked
        let body = TopView(frame: NSRect(x: full.minX - reach, y: full.minY - reach, width: full.width + reach, height: full.height + reach))
        body.setBoundsOrigin(NSPoint(x: -reach, y: -reach))
        if let group = care.tabs.first(where: { $0.id == chosen }) { fill(body, with: group, undo: care.undo) } else { fillSettings(body, care) }
        page.addSubview(body)
        out = Set(care.tabs.flatMap { $0.items.compactMap { $0.away?.id } })
        if let focused, let same = find(focused, in: page) { window.makeFirstResponder(same) }
    }

    private func find(_ id: NSUserInterfaceItemIdentifier, in view: NSView) -> NSView? {
        view.identifier == id ? view : view.subviews.lazy.compactMap { self.find(id, in: $0) }.first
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

    private func glass(_ choice: Care.Choice, title: String? = nil) -> GlassButton {
        let button = GlassButton(title: title ?? choice.title, target: self, action: #selector(pick(_:)))
        button.identifier = NSUserInterfaceItemIdentifier(choice.id)
        button.setFrameSize(NSSize(width: button.room, height: GlassButton.height))
        return button
    }

    private func head(_ care: Care) -> NSView {
        let head = TopView(frame: NSRect(x: 0, y: 0, width: CarePanel.size.width, height: 104))
        let face = PlateView(frame: NSRect(x: 12, y: 12, width: 96, height: 82))
        face.picture = image(care.face)
        head.addSubview(face)
        let mute = glass(care.mute), hide = glass(care.hide, title: links.isHidden() ? care.hide.other : nil)
        mute.picture = image(care.mute.art)
        mute.toolTip = care.mute.title
        mute.setFrameSize(NSSize(width: mute.room, height: GlassButton.height))
        mute.setFrameOrigin(NSPoint(x: CarePanel.size.width - 10 - mute.frame.width, y: 10))
        hide.isMain = links.isHidden()
        hide.symbol = links.isHidden() ? "eye" : "eye.slash"
        hide.setFrameSize(NSSize(width: hide.room, height: GlassButton.height))
        hide.setFrameOrigin(NSPoint(x: mute.frame.minX - 2 - hide.frame.width, y: 10))
        let name = label(care.name, 18, Paint.ink, .semibold), mood = label(care.mood, 13, Paint.soft)
        name.sizeToFit()
        name.setFrameOrigin(NSPoint(x: 122, y: 13))
        mood.lineBreakMode = .byTruncatingTail
        mood.frame = NSRect(x: 126 + name.frame.width, y: 18, width: max(0, hide.frame.minX - 130 - name.frame.width), height: 18)
        [name, mood, hide, mute].forEach { head.addSubview($0) }
        for (n, need) in care.needs.enumerated() {
            let (x, y) = (124 + CGFloat(n % 2) * 164, 52 + CGFloat(n / 2) * 22)
            let title = label(need.title, 12, need.low ? Paint.low : Paint.soft, need.low ? .semibold : .regular)
            let row = HeartsView(frame: NSRect(x: x + 62, y: y + 1, width: 75, height: 14))
            title.frame = NSRect(x: x - 2, y: y, width: 62, height: 16)
            row.hearts = need.hearts.compactMap { image($0) }
            row.setAccessibilityElement(true)
            row.setAccessibilityRole(.staticText)
            row.setAccessibilityLabel(need.spoken)
            [title, row].forEach { head.addSubview($0) }
        }
        return head
    }

    /// Up to nine pictures, and a line below them.
    private func fill(_ view: NSView, with group: Care.Group, undo: Care.Choice?) {
        for (n, item) in group.items.enumerated() {
            let tile = Tile(title: item.title, target: self, action: #selector(pick(_:)))
            tile.item = item
            tile.picture = image(item.art)
            tile.identifier = NSUserInterfaceItemIdentifier(item.id)
            tile.frame = NSRect(x: CGFloat(n % 3) * 112.5, y: CGFloat(n / 3) * 93, width: 103, height: 84)
            tile.onPull = { [weak self] in self?.pull($0) }
            tile.onDrop = { [weak self] in self?.drop() }
            view.addSubview(tile)
        }
        for (tile, item) in zip(view.subviews, group.items) { // above all tiles, because they reach over the corners
            guard let away = item.away else { continue }
            let less = MinusButton(title: away.title, target: self, action: #selector(pick(_:)))
            less.identifier = NSUserInterfaceItemIdentifier(away.id)
            less.toolTip = away.title
            less.frame = NSRect(x: tile.frame.minX - CarePanel.reach, y: tile.frame.minY - CarePanel.reach, width: MinusButton.side, height: MinusButton.side)
            view.addSubview(less)
            if !out.contains(away.id) { less.popUp() }
        }
        var right = CarePanel.body.width + 2
        if let clear = group.clear {
            let button = glass(clear)
            right -= button.frame.width
            button.setFrameOrigin(NSPoint(x: right, y: CarePanel.foot + 6))
            view.addSubview(button)
        }
        if let undo {
            view.addSubview(toast(undo, at: NSPoint(x: 0, y: CarePanel.foot + 4), room: right - 4))
        } else if !group.hint.isEmpty {
            let hint = NSTextField(wrappingLabelWithString: group.hint)
            hint.font = .systemFont(ofSize: 12)
            hint.textColor = Paint.soft
            hint.isSelectable = false
            hint.frame = NSRect(x: 0, y: CarePanel.foot + 6, width: right - 10, height: 34)
            view.addSubview(hint)
        }
    }

    /// What was just put away, and how to get it back.
    private func toast(_ undo: Care.Choice, at place: NSPoint = .zero, room: CGFloat = CarePanel.body.width) -> NSView {
        let words = label(undo.text, 12, .white), button = glass(undo)
        words.sizeToFit()
        let wide = min(ceil(words.frame.width), room - button.frame.width - 24)
        let toast = TopView(frame: NSRect(x: place.x, y: place.y, width: wide + button.frame.width + 24, height: 36))
        toast.wantsLayer = true
        toast.layer?.backgroundColor = Paint.ink.withAlphaComponent(0.84).cgColor
        toast.layer?.cornerRadius = 18
        words.lineBreakMode = .byTruncatingTail
        words.frame = NSRect(x: 13, y: 10, width: wide, height: 16)
        button.setFrameOrigin(NSPoint(x: toast.frame.width - button.frame.width - 2, y: 2))
        [words, button].forEach { toast.addSubview($0) }
        return toast
    }

    private func fillSettings(_ view: NSView, _ care: Care) {
        let wide = CarePanel.body.width
        var y: CGFloat = 0
        for row in care.rows {
            let title = label(row.title, 12, Paint.soft)
            title.frame = NSRect(x: 0, y: y, width: wide, height: 16)
            let choice = ChoiceRow(row.items, name: row.title, wide: wide, target: self, action: #selector(pick(_:)))
            choice.setFrameOrigin(NSPoint(x: 0, y: y + 17))
            [title, choice].forEach { view.addSubview($0) }
            y += 48
        }
        y += 2
        for item in care.switches {
            let title = label(item.title, 13, Paint.ink), lever = Lever(title: item.title, target: self, action: #selector(pick(_:)))
            lever.identifier = NSUserInterfaceItemIdentifier(item.id)
            lever.isOn = links.isOn(item)
            lever.setAccessibilityRole(.checkBox)
            lever.setAccessibilitySubrole(.switch)
            lever.setAccessibilityValue(lever.isOn ? 1 : 0)
            lever.setFrameSize(Lever.size)
            title.frame = NSRect(x: 0, y: y + 4, width: wide - 50, height: 18)
            lever.setFrameOrigin(NSPoint(x: wide - lever.frame.width, y: y + ((26 - lever.frame.height) / 2).rounded()))
            [title, lever].forEach { view.addSubview($0) }
            y += 28
        }
        flow(care.actions.map { $0.text.isEmpty ? glass($0) : toast($0) }, in: view, from: y + 6)
    }

    /// One after the other, and in a new line when there is no more room.
    private func flow(_ pieces: [NSView], in view: NSView, from top: CGFloat) {
        var place = NSPoint(x: -2, y: top)
        for piece in pieces {
            if place.x > 0, place.x + piece.frame.width > CarePanel.body.width + 2 { place = NSPoint(x: -2, y: place.y + 36) }
            piece.setFrameOrigin(place)
            view.addSubview(piece)
            place.x += piece.frame.width + 3
        }
    }

    // MARK: Choosing

    @objc private func turn(_ line: NSButton) {
        chosen = line.identifier?.rawValue ?? chosen
        if let shown { build(shown) }
    }

    @objc private func pick(_ control: NSControl) {
        guard let id = control.identifier?.rawValue else { return }
        links.choose(id)
        if (control as? Tile)?.item?.hand == true { close() } else { again() }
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

    // MARK: Testing

    func turn(to id: String) {
        chosen = id
        shown = nil
        refresh(now: true)
    }

    /// Turns to a page and says what is wrong with it: a picture that is missing, or something that does not fit.
    func test(page id: String) -> [String] {
        turn(to: id)
        guard let body = page.subviews.last, !body.subviews.isEmpty else { return ["\(id) is empty"] }
        var wrong: [String] = []
        for view in body.subviews {
            let name = view.identifier?.rawValue ?? String(describing: type(of: view)), box = page.convert(view.bounds, from: view)
            if !page.bounds.contains(box) { wrong.append("\(name) reaches out of the panel") }
            if let tile = view as? Tile, tile.picture == nil { wrong.append("\(name) has no picture") }
            if let bead = view as? MinusButton, !canBeHit(bead) { wrong.append("\(name) cannot be clicked everywhere") }
        }
        for view in all(in: page) {
            if let words = view as? NSTextField, isCut(words) { wrong.append("\(words.stringValue) is cut off on \(id)") }
        }
        return wrong
    }

    private func all(in view: NSView) -> [NSView] { view.subviews.flatMap { [$0] + all(in: $0) } }

    /// Whether a click on every edge of the bead arrives at it.
    private func canBeHit(_ bead: MinusButton) -> Bool {
        guard let above = page.superview else { return false }
        let around: [NSPoint] = [NSPoint(x: 0, y: 0), NSPoint(x: -10, y: 0), NSPoint(x: 10, y: 0), NSPoint(x: 0, y: -10), NSPoint(x: 0, y: 10), NSPoint(x: -7, y: -7), NSPoint(x: 7, y: 7)]
        return around.allSatisfy { page.hitTest(bead.convert(NSPoint(x: bead.bounds.midX + $0.x, y: bead.bounds.midY + $0.y), to: above)) === bead }
    }

    private func isCut(_ words: NSTextField) -> Bool {
        let room = words.sizeThatFits(NSSize(width: words.cell?.wraps == true ? words.frame.width : 10_000, height: 10_000))
        return room.width > words.frame.width + 1 || room.height > words.frame.height + 1
    }
}
