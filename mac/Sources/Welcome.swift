import AppKit

/// The first time she comes: who she is and what one can do with her. It waits below her picture in the menu bar.
@MainActor
final class Welcome: NSObject {
    private let window: CareWindow
    private let answer: (Bool) -> Void
    private static let wide: CGFloat = 336

    init(_ welcome: Care.Welcome, picture: (String) -> CGImage?, answer: @escaping (Bool) -> Void) {
        self.answer = answer
        let high = 58 + CGFloat(welcome.lines.count) * 54 + 52
        let page = TopView(frame: NSRect(x: 0, y: 0, width: Welcome.wide, height: high))
        page.wantsLayer = true
        page.layer?.backgroundColor = Paint.paper.withAlphaComponent(0.36).cgColor
        page.layer?.cornerRadius = CarePanel.corner
        let title = NSTextField(labelWithString: welcome.title)
        title.font = .systemFont(ofSize: 16, weight: .semibold)
        title.textColor = Paint.ink
        title.frame = NSRect(x: 16, y: 18, width: Welcome.wide - 32, height: 22)
        page.addSubview(title)
        for (n, line) in welcome.lines.enumerated() {
            let plate = PlateView(frame: NSRect(x: 18, y: 54 + CGFloat(n) * 54, width: 62, height: 48))
            plate.corner = 13
            plate.picture = picture(line.art)
            let words = NSTextField(wrappingLabelWithString: line.text)
            words.font = .systemFont(ofSize: 13)
            words.textColor = Paint.ink
            words.isSelectable = false
            let room = words.sizeThatFits(NSSize(width: Welcome.wide - 108, height: 60))
            words.frame = NSRect(x: 90, y: plate.frame.midY - (room.height / 2).rounded(), width: Welcome.wide - 108, height: room.height)
            [plate, words].forEach { page.addSubview($0) }
        }
        window = Glass.window(page, corner: CarePanel.corner)
        super.init()
        let show = GlassButton(title: welcome.show.title, target: self, action: #selector(agree)), later = GlassButton(title: welcome.later.title, target: self, action: #selector(decline))
        show.isMain = true
        var right = Welcome.wide - 14
        for button in [show, later] {
            button.frame = NSRect(x: right - button.room, y: high - 46, width: button.room, height: GlassButton.height)
            right -= button.room + 4
            page.addSubview(button)
        }
        window.onCancel = { [weak self] in self?.decline() }
    }

    /// Without taking the keyboard away from whatever she is doing.
    func open(corner: NSPoint, on screen: NSRect) {
        let size = window.frame.size
        window.setFrameOrigin(NSPoint(x: min(max(corner.x - size.width, screen.minX + 8), screen.maxX - size.width - 8), y: min(corner.y, screen.maxY - 6) - size.height))
        window.orderFrontRegardless()
    }

    func close() { window.orderOut(nil) }

    @objc private func agree() { finish(true) }
    @objc private func decline() { finish(false) }
    private func finish(_ show: Bool) {
        close()
        answer(show)
    }
}
