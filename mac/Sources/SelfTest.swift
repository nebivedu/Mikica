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
        check("a moment is short enough", middle < 8)
        check("the menu is there", engine.menu().count > 10)
        check("the panel has a picture for everything", panel(engine))
        check("she can be saved", engine.save()?.contains("needs") == true)
        check("the desktop can be read", Desktop().world(resting: true, away: nil)["windows"] is [[String: Any]])
        check("panel lets clicks through, then takes them", clicks())
        print(failures == 0 ? "All good" : "\(failures) failed")
        return failures == 0 ? 0 : 1
    }

    private static func panel(_ engine: Engine) -> Bool {
        guard let care = engine.care(), engine.picture(care.face) != nil, care.needs.count == 4, !care.rows.isEmpty, !care.actions.isEmpty else { return false }
        let panel = CarePanel(CarePanel.Links(care: { engine.care() }, picture: { engine.picture($0) }, choose: { _ in }, pull: { _ in }, drop: {}, isOn: { $0.checked }, isHidden: { false }))
        return care.tabs.count == 5 && care.tabs.allSatisfy { panel.test(page: $0.id) }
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
