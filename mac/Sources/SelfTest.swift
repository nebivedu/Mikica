import AppKit

/// Checks that only a real Mac can do: the script inside JavaScriptCore, pictures, coordinates and the click-through panel.
@MainActor
enum SelfTest {
    static func run() -> Int32 {
        var failures = 0
        func check(_ name: String, _ passed: Bool) {
            print("\(passed ? "ok  " : "FAIL") \(name)")
            if !passed { failures += 1 }
        }
        let corner = Desktop.fromTop(NSPoint(x: 10, y: 880), in: NSRect(x: 0, y: 0, width: 1440, height: 900))
        check("the top of the screen is zero", corner == CGPoint(x: 10, y: 20))

        guard let file = Bundle.main.url(forResource: "mikica", withExtension: "js"), let script = try? String(contentsOf: file, encoding: .utf8),
              let engine = Engine(script: script, options: ["seed": 5.0, "world": ["w": 1440.0, "h": 900.0]], report: { print("     \($0)") }) else {
            check("Mikica starts", false)
            return 1
        }
        let picks = ["feed.fish", "ask.course", "place.house", "play.yarn", "play.box", "decor.fishbowl", "play.feather", "play.catnip", "feed.churu", "ask.gift", "play.butterfly", "note"]
        var arts = Set<String>(), missing = 0, times: [Double] = []
        for n in 0..<6000 {
            if n % 600 == 300 { engine.choose(picks[(n / 600) % picks.count]) }
            let world: [String: Any] = ["w": 1440.0, "h": 900.0, "floor": 830.0, "top": 25.0, "away": 5.0, "hour": 14.0,
                                        "cursor": ["x": 700.0, "y": 700.0], "windows": [["id": "1", "x": 200.0, "y": 400.0, "w": 700.0, "h": 300.0]]]
            let start = ProcessInfo.processInfo.systemUptime
            guard let moment = engine.tick(world: world, seconds: 1.0 / 30) else { missing += 1; continue }
            for sprite in moment.sprites where arts.insert(sprite.art).inserted && engine.image(sprite) == nil { missing += 1 }
            times.append(ProcessInfo.processInfo.systemUptime - start)
        }
        check("6000 moments without a script error", engine.errors == 0)
        check("every picture arrives (\(arts.count))", missing == 0)
        let sorted = times.sorted()
        let middle = (sorted.isEmpty ? 1 : sorted[sorted.count / 2]) * 1000, slow = (sorted.isEmpty ? 1 : sorted[sorted.count * 99 / 100]) * 1000
        print(String(format: "     one moment takes %.2f ms, 99%% are under %.2f ms", middle, slow))
        check("a moment is short enough, so the script is compiled", middle < 6)
        check("the menu is there", engine.menu().count > 10)
        let wrong = panel(engine)
        wrong.forEach { print("     \($0)") }
        check("the panel has a picture for everything, and all of it fits (Liquid Glass: \(Glass.isLiquid), see-through: \(!NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency), moving: \(!NSWorkspace.shared.accessibilityDisplayShouldReduceMotion))", wrong.isEmpty)
        check("she can be saved", engine.save()?.contains("needs") == true)
        check("the desktop can be read", Desktop().world(resting: true, away: nil)["windows"] is [[String: Any]])
        check("panel lets clicks through, then takes them", clicks())
        check("a click on empty glass stays there, one beside it is told", glassKeepsClicks())
        print(failures == 0 ? "All good" : "\(failures) failed")
        return failures == 0 ? 0 : 1
    }

    /// What is wrong with the panel, in both languages, with things out and one of them just put away.
    private static func panel(_ engine: Engine) -> [String] {
        let world: [String: Any] = ["w": 1440.0, "h": 900.0, "floor": 830.0, "top": 25.0, "away": 5.0, "hour": 14.0, "cursor": ["x": 700.0, "y": 700.0], "windows": [[String: Any]]()]
        return ["en", "sl"].flatMap { language -> [String] in
            for id in ["lang.\(language)", "place.cushion", "place.cushion", "place.house", "climb.shelf", "decor.plant", "feed.fish", "play.yarn", "away.cushion"] {
                engine.choose(id)
                _ = engine.tick(world: world, seconds: 0.03)
            }
            guard let care = engine.care(), engine.picture(care.face) != nil, care.needs.count == 4, care.tabs.count == 6, care.undo != nil, let hello = care.welcome,
                  care.tabs.contains(where: { $0.items.contains { $0.count > 0 && $0.away != nil } }) else { return ["\(language): the panel is not complete"] }
            let panel = CarePanel(CarePanel.Links(care: { engine.care() }, picture: { engine.picture($0) }, choose: { _ in }, pull: { _ in }, drop: {}, isOn: { $0.checked }, isHidden: { false }))
            _ = Welcome(hello, picture: engine.picture) { _ in }
            return (care.tabs.map(\.id) + ["settings"]).flatMap { panel.test(page: $0) }.map { "\(language): \($0)" }
        }
    }

    /// Clicks an empty place on the glass, then the room around it where there is one, with both buttons.
    private static func glassKeepsClicks() -> Bool {
        let window = Glass.window(Glass.sheet(NSSize(width: 200, height: 200), corner: 26), corner: 26)
        guard let room = window.contentView else { return false }
        var told = 0
        window.onBeside = { told += 1 }
        window.onCancel = { told += 100 }
        let click = { (place: NSPoint) in
            for kind in [NSEvent.EventType.leftMouseDown, .rightMouseDown] {
                guard let event = NSEvent.mouseEvent(with: kind, location: place, modifierFlags: [], timestamp: 0, windowNumber: 0, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) else { continue }
                let view = room.hitTest(place)
                if kind == .leftMouseDown { view?.mouseDown(with: event) } else { view?.rightMouseDown(with: event) }
            }
        }
        click(NSPoint(x: window.around.left + 100, y: window.around.bottom + 100))
        guard told == 0 else { return false }
        guard window.around.left > 0 else { return true }
        click(NSPoint(x: window.around.left / 2, y: window.around.bottom + 100))
        return told == 2
    }

    private static func clicks() -> Bool {
        guard let screen = NSScreen.screens.first else { return false }
        let touch = TouchPanel()
        let box = CGRect(x: 300, y: 300, width: 80, height: 60)
        let middle = NSPoint(x: screen.frame.minX + box.midX, y: screen.frame.maxY - box.midY)
        let isInFront = { () -> Bool in
            RunLoop.main.run(until: Date().addingTimeInterval(0.4))
            return NSWindow.windowNumber(at: middle, belowWindowWithWindowNumber: 0) == touch.windowNumber
        }
        touch.cover(nil, on: screen.frame)
        let before = isInFront()
        touch.cover(box, on: screen.frame)
        let during = isInFront()
        touch.cover(nil, on: screen.frame)
        let after = isInFront()
        return !before && during && !after
    }
}
