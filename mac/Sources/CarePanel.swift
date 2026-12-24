import AppKit
import QuartzCore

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
    private let page = Glass.sheet(CarePanel.size, corner: CarePanel.corner)
    private let links: Links
    private var shown: Care?
    private var chosen = "feed"
    private var pulling = false
    private var monitor: Any?
    private var pictures: [String: CGImage] = [:]
    private var checkedAt = 0.0
    private var out = Set<String>() // where there was already a minus, it need not pop up again
    private var glides: [String: Motion.Glide] = [:] // what slides, by its name
    private var isNew = false // a page that was just opened comes in piece by piece

    static let size = NSSize(width: 488, height: 440)
    static let corner: CGFloat = 26
    /// Where the pages are, below her portrait and right of their names.
    private static let body = NSRect(x: 148, y: 106, width: 328, height: 322)
    private static let foot: CGFloat = 278 // from the top of a page
    private static let reach: CGFloat = 12 // how far a minus and the room around it lie over the corner of a picture

    var isOpen: Bool { window.isVisible }
    var frame: NSRect { window.glass }

    init(_ links: Links) {
        self.links = links
        window = Glass.window(page, corner: CarePanel.corner)
        super.init()
        window.onCancel = { [weak self] in self?.close() }
        window.onBeside = { [weak self] in self?.close() }
    }

    /// corner is where its top right corner should be, in screen coordinates; it always stays on the screen.
    func open(corner: NSPoint, on screen: NSRect) {
        shown = nil
        glides = [:]
        refresh(now: true)
        let size = CarePanel.size
        let x = min(max(corner.x - size.width, screen.minX + 8), screen.maxX - size.width - 8)
        let y = min(max(corner.y - size.height, screen.minY + 8), screen.maxY - size.height - 6)
        window.glass = NSRect(x: x, y: y, width: size.width, height: size.height)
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

    /// Draws again only what the script says has changed; asks at most twice a second, and never while a button is held down, or the
    /// thing that was pressed would be gone before it is let go.
    func refresh(now: Bool = false) {
        let time = ProcessInfo.processInfo.systemUptime
        guard now || (isOpen && !pulling && NSEvent.pressedMouseButtons == 0 && time - checkedAt > 0.5) else { return }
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
        let groups = care.tabs.map { ($0.id, $0.title, $0.icon) } + [("settings", care.settings, care.settingsIcon)]
        let names = groups.indices.map { NSRect(x: 12, y: CarePanel.body.minY + CGFloat($0) * 39, width: 124, height: 36) }
        if let open = groups.firstIndex(where: { $0.0 == chosen }) {
            let lens = GlassView(names[open], corner: 18, look: Shine.lens)
            page.addSubview(lens)
            glide(lens, "page", .down, to: names[open].minY)
        }
        for (n, group) in groups.enumerated() {
            let line = LineButton(title: group.1, target: self, action: #selector(turn(_:)))
            line.identifier = NSUserInterfaceItemIdentifier(group.0)
            line.chosen = group.0 == chosen
            line.picture = image(group.2)
            line.dot = CGFloat(care.dot)
            line.setAccessibilityRole(.radioButton)
            line.setAccessibilityValue(line.chosen ? 1 : 0)
            line.frame = names[n]
            page.addSubview(line)
        }
        let reach = CarePanel.reach, full = CarePanel.body // the page is larger than its pictures, because nothing outside of it could be clicked
        let body = TopView(frame: NSRect(x: full.minX - reach, y: full.minY - reach, width: full.width + reach + GlassView.room, height: full.height + reach))
        body.setBoundsOrigin(NSPoint(x: -reach, y: -reach))
        page.addSubview(body) // first, because what is on it may move at once
        if let group = care.tabs.first(where: { $0.id == chosen }) { fill(body, with: group, undo: care.undo) } else { fillSettings(body, care) }
        if isNew { for (n, piece) in body.subviews.enumerated() { Motion.arrive(piece, after: min(n, 9)) } }
        isNew = false
        out = Set(care.tabs.flatMap { $0.items.compactMap { $0.away?.id } })
        if let focused, let same = find(focused, in: page) { window.makeFirstResponder(same) }
    }

    /// Lets a piece come from where it was when the panel was last drawn, or go on if it is still on its way.
    private func glide(_ view: NSView, _ name: String, _ way: Motion.Way, to place: CGFloat) {
        let last = glides[name], now = CACurrentMediaTime()
        let glide = last.flatMap { $0.to == place ? $0 : nil } ?? Motion.Glide(way: way, from: last?.place(at: now) ?? place, to: place, began: now)
        glides[name] = glide
        Motion.slide(view, glide)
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
        let face = PlateView(NSRect(x: 12, y: 12, width: 96, height: 82), corner: 22)
        face.picture = image(care.face)
        head.addSubview(face)
        let hide = glass(care.hide, title: links.isHidden() ? care.hide.other : nil)
        hide.isMain = links.isHidden()
        hide.symbol = links.isHidden() ? "eye" : "eye.slash"
        hide.setFrameSize(NSSize(width: hide.room, height: GlassButton.height))
        hide.setFrameOrigin(NSPoint(x: CarePanel.size.width - 10 - hide.frame.width, y: 10))
        let name = label(care.name, 18, Paint.ink, .semibold), mood = label(care.mood, 13, Paint.soft)
        name.sizeToFit()
        name.setFrameOrigin(NSPoint(x: 122, y: 13))
        mood.lineBreakMode = .byTruncatingTail
        mood.frame = NSRect(x: 126 + name.frame.width, y: 18, width: max(0, hide.frame.minX - 130 - name.frame.width), height: 18)
        [name, mood, hide].forEach { head.addSubview($0) }
        for (n, need) in care.needs.enumerated() {
            let (x, y) = (124 + CGFloat(n % 2) * 164, 52 + CGFloat(n / 2) * 22)
            let title = label(need.title, 12, need.low ? Paint.low : Paint.soft, need.low ? .semibold : .regular)
            let row = HeartsView(frame: NSRect(x: x + 62, y: y + 1, width: 75, height: 14))
            title.frame = NSRect(x: x - 2, y: y, width: 62, height: 16)
            row.hearts = need.hearts.compactMap { image($0) }
            row.dot = CGFloat(care.dot)
            row.setAccessibilityElement(true)
            row.setAccessibilityRole(.staticText)
            row.setAccessibilityLabel(need.spoken)
            [title, row].forEach { head.addSubview($0) }
        }
        return head
    }

    /// Where one of nine pictures is on its page.
    private static func place(_ n: Int) -> NSRect { NSRect(x: CGFloat(n % 3) * 112.5, y: CGFloat(n / 3) * 93, width: 103, height: 84) }

    /// Up to nine pictures, and a line below them.
    private func fill(_ view: NSView, with group: Care.Group, undo: Care.Choice?) {
        for (n, item) in group.items.enumerated() {
            let tile = Tile(title: item.title, target: self, action: #selector(pick(_:)))
            tile.item = item
            tile.picture = image(item.art)
            tile.identifier = NSUserInterfaceItemIdentifier(item.id)
            tile.frame = CarePanel.place(n).insetBy(dx: -GlassView.room, dy: -GlassView.room)
            tile.onPull = { [weak self] in self?.pull($0) }
            tile.onDrop = { [weak self] in self?.drop() }
            view.addSubview(tile)
        }
        for (n, item) in group.items.enumerated() { // above all tiles, because they reach over the corners
            guard let away = item.away else { continue }
            let corner = CarePanel.place(n).origin
            let less = MinusButton(title: away.title, target: self, action: #selector(pick(_:)))
            less.identifier = NSUserInterfaceItemIdentifier(away.id)
            less.toolTip = away.title
            less.frame = NSRect(x: corner.x - CarePanel.reach, y: corner.y - CarePanel.reach, width: MinusButton.side, height: MinusButton.side)
            view.addSubview(less)
            if !out.contains(away.id) { Motion.popUp(less) }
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
        button.look = Shine.pebble // clear glass would be too dark here for its word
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

    /// In groups on glass, like Apple's settings.
    private func fillSettings(_ view: NSView, _ care: Care) {
        let wide = CarePanel.body.width, edge: CGFloat = 11
        let high = CGFloat(care.rows.count) * 52 + 10, below = high + 8, switches = CGFloat(care.switches.count) * 29 + 8
        view.addSubview(GlassView(NSRect(x: 0, y: 0, width: wide, height: high), corner: 20, look: Shine.group))
        for (n, row) in care.rows.enumerated() {
            let y = 9 + CGFloat(n) * 52, title = label(row.title, 12, Paint.soft)
            title.frame = NSRect(x: edge, y: y, width: wide - 2 * edge, height: 16)
            let choice = ChoiceRow(row.items, name: row.title, wide: wide - 2 * edge, target: self, action: #selector(pick(_:)))
            choice.setFrameOrigin(NSPoint(x: edge, y: y + 17))
            [title, choice].forEach { view.addSubview($0) }
            if let thumb = choice.thumb { glide(thumb, row.items.first?.id ?? row.title, .across, to: thumb.frame.minX) }
        }
        view.addSubview(GlassView(NSRect(x: 0, y: below, width: wide, height: switches), corner: 18, look: Shine.group))
        for (n, item) in care.switches.enumerated() {
            let y = below + 4 + CGFloat(n) * 29, title = label(item.title, 13, Paint.ink), lever = Lever(title: item.title, target: self, action: #selector(pick(_:)))
            lever.identifier = NSUserInterfaceItemIdentifier(item.id)
            lever.setAccessibilityRole(.checkBox)
            lever.setAccessibilitySubrole(.switch)
            lever.isOn = links.isOn(item)
            lever.setAccessibilityValue(lever.isOn ? 1 : 0)
            title.frame = NSRect(x: edge, y: y + 6, width: wide - 2 * edge - 46, height: 18)
            lever.frame = NSRect(origin: NSPoint(x: wide - edge - Lever.size.width, y: y + 4), size: Lever.size)
            [title, lever].forEach { view.addSubview($0) }
            glide(lever.knob, item.id, .across, to: lever.knob.frame.minX)
        }
        flow(care.actions.map { $0.text.isEmpty ? glass($0) : toast($0) }, in: view, from: below + switches + 7)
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
        let id = line.identifier?.rawValue ?? chosen
        isNew = id != chosen
        chosen = id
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
            if let less = view as? MinusButton, !canBeHit(less) { wrong.append("\(name) cannot be clicked everywhere") }
        }
        for view in all(in: page) {
            if let words = view as? NSTextField, isCut(words) { wrong.append("\(words.stringValue) is cut off on \(id)") }
            if let line = view as? LineButton, line.isCut || line.picture == nil { wrong.append("\(line.title) does not fit or has no picture") }
            if let row = view as? HeartsView, row.hearts.count != 5 { wrong.append("a heart is missing on \(id)") }
        }
        return wrong
    }

    private func all(in view: NSView) -> [NSView] { view.subviews.flatMap { [$0] + all(in: $0) } }

    /// Whether a click on every edge of the minus arrives at it.
    private func canBeHit(_ less: MinusButton) -> Bool {
        guard let above = page.superview else { return false }
        let around: [NSPoint] = [NSPoint(x: 0, y: 0), NSPoint(x: -10, y: 0), NSPoint(x: 10, y: 0), NSPoint(x: 0, y: -10), NSPoint(x: 0, y: 10), NSPoint(x: -7, y: -7), NSPoint(x: 7, y: 7)]
        return around.allSatisfy { page.hitTest(less.convert(NSPoint(x: less.bounds.midX + $0.x, y: less.bounds.midY + $0.y), to: above)) === less }
    }

    private func isCut(_ words: NSTextField) -> Bool {
        let room = words.sizeThatFits(NSSize(width: words.cell?.wraps == true ? words.frame.width : 10_000, height: 10_000))
        return room.width > words.frame.width + 1 || room.height > words.frame.height + 1
    }
}
