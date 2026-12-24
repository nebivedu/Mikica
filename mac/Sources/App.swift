import AppKit
import ServiceManagement

@MainActor
final class App: NSObject, NSApplicationDelegate {
    private let store = Store()
    private let desktop = Desktop()
    private let stage = Stage()
    private let touch = TouchPanel()
    private var engine: Engine?
    private var sounds: Sounds?
    private var status: NSStatusItem?
    private var timer: DispatchSourceTimer?
    private var monitor: Any?
    private var sprites: [Sprite] = []
    private var last = ProcessInfo.processInfo.systemUptime
    private var due = 0.0
    private var resting = true
    private var holding = false // she has the cursor
    private var tug = 0.0
    private var clicked = false
    private var care: CarePanel?
    private var welcome: Welcome?
    private var link: AnyObject? // a CADisplayLink, which macOS 13 does not have yet
    private var hidden = false
    private var pausedAt: Date?
    private var reasons: Set<Reason> = []
    private var awayBefore: Double?
    private var savedAt = Date()
    private var notesRead: Date?
    private(set) var ticks = 0
    private let watch = Watch(CommandLine.arguments)

    private enum Reason { case asleep, locked }

    // MARK: Start and end

    func applicationDidFinishLaunching(_ notification: Notification) {
        let twins = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "")
        guard twins.count <= 1 else { return NSApp.terminate(nil) } // one Mikica is enough
        let log = store
        guard let file = Bundle.main.url(forResource: "mikica", withExtension: "js"),
              let script = try? String(contentsOf: file, encoding: .utf8),
              let engine = Engine(script: script, options: options(), report: { log.log($0) }) else {
            store.log("Could not start")
            return NSApp.terminate(nil)
        }
        self.engine = engine
        notesRead = store.changed(store.notes)
        sounds = Sounds(own: store.sounds, report: { log.log($0) })
        prepareTouch()
        prepareStatus()
        prepareCare(engine)
        prepareLink()
        watchSystem()
        fit()
        stage.show()
        store.log("Started on macOS \(ProcessInfo.processInfo.operatingSystemVersionString)")
        tick()
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in MainActor.assumeIsolated { self?.greet() } } // when she has come in
        obeyArguments()
    }

    func applicationWillTerminate(_ notification: Notification) { save() }

    private func options() -> [String: Any] {
        var options: [String: Any] = [
            "world": desktop.world(resting: true, away: nil), "now": Date().timeIntervalSince1970,
            "seed": Double(UInt32.random(in: 1...UInt32.max)), "notes": store.readNotes(),
            "lang": Locale.preferredLanguages.first?.hasPrefix("sl") == true ? "sl" : "en",
        ]
        if let saved = store.readState() { options["saved"] = saved }
        return options
    }

    /// For testing: --do play.box,feed.fish chooses menu items one after another.
    private func obeyArguments() {
        let arguments = CommandLine.arguments
        guard let at = arguments.firstIndex(of: "--do"), at + 1 < arguments.count else { return }
        for (n, id) in arguments[at + 1].split(separator: ",").enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + 3 + Double(n) * 12) { [weak self] in
                MainActor.assumeIsolated {
                    guard let self else { return }
                    self.store.log("Asked for \(id), cursor: \(Int(self.desktop.cursor.x)), \(Int(self.desktop.cursor.y)), visible: \(self.stage.isVisible)")
                    if id.hasPrefix("app.page.") { self.care?.turn(to: String(id.dropFirst(9))) } else { self.choose(String(id)) }
                }
            }
        }
    }

    // MARK: Living

    private func tick() {
        guard let engine, !hidden, pausedAt == nil else { return }
        let now = ProcessInfo.processInfo.systemUptime, wanted = due
        touch.settle()
        care?.settle()
        let world = desktop.world(resting: resting, away: awayBefore, tug: tug, busy: !stage.isVisible || care?.isOpen == true, clicked: clicked, covered: !stage.isVisible)
        awayBefore = nil
        tug = 0
        clicked = false
        guard let moment = engine.tick(world: world, seconds: now - last) else {
            if engine.errors > 200 { // something is badly wrong; better no cat than a broken one
                store.log("Too many errors, closing")
                return NSApp.terminate(nil)
            }
            return schedule(1)
        }
        let thought = ProcessInfo.processInfo.systemUptime - now
        last = now
        ticks += 1
        resting = moment.resting
        hold(moment.cursor)
        sprites = moment.sprites
        stage.draw(moment.sprites, card: moment.card, image: engine.image)
        moment.sounds.forEach { sounds?.play($0.name, volume: $0.volume) }
        sounds?.set(purr: moment.purr)
        updateTouch()
        care?.refresh()
        if Date().timeIntervalSince(savedAt) > 60 { save() }
        schedule(stage.isVisible ? moment.delay : max(1, moment.delay)) // behind a full screen app her time just passes slower
        noteForTests(late: now - wanted, since: now, thought: thought, next: moment.delay)
    }

    private func noteForTests(late: Double, since: Double, thought: Double, next: Double) {
        guard let watch, let engine else { return }
        let (x, y, motion, on, doing) = engine.whereabouts()
        watch.note(late: late, spent: ProcessInfo.processInfo.systemUptime - since, thought: thought, scripted: engine.scripted, next: next, cat: "\(x),\(y),\(motion),\(on),\(doing)", visible: stage.isVisible, holding: holding)
        let bar = status?.button?.window?.frame ?? .zero, panel = care?.frame ?? .zero, high = desktop.screen?.frame.maxY ?? 0
        watch.now("""
        cat \(x) \(y) \(motion) \(on) \(doing)
        icon \(Int(bar.midX)) \(Int(high - bar.midY))
        panel \(Int(panel.minX)) \(Int(high - panel.maxY)) \(care?.isOpen == true ? 1 : 0)
        things \(engine.things())
        """)
    }

    /// The next picture. The leeway lets macOS wake the processor together with other work, which saves battery.
    private func schedule(_ delay: Double) {
        timer?.cancel()
        due = ProcessInfo.processInfo.systemUptime + delay
        let inStep = delay < 0.025 && stage.isVisible && run(link: true) // together with the screen, for smooth movement
        if !inStep { run(link: false) }
        let pause = inStep ? 0.2 : delay // then the timer is only there in case the screen stops asking
        let next = DispatchSource.makeTimerSource(queue: .main)
        next.schedule(deadline: .now() + pause, leeway: .milliseconds(Int(pause * 120)))
        next.setEventHandler { [weak self] in
            // An app that gets no events may otherwise keep every temporary object of every picture.
            MainActor.assumeIsolated { autoreleasepool { self?.tick() } }
        }
        next.resume()
        timer = next
    }

    private func prepareLink() {
        guard #available(macOS 14, *) else { return }
        let made = stage.view.displayLink(target: self, selector: #selector(screenAsks(_:)))
        made.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
        made.isPaused = true
        made.add(to: .main, forMode: .common)
        link = made
    }

    /// Starts or stops the pictures that follow the screen; false when this Mac cannot do that.
    @discardableResult
    private func run(link wanted: Bool) -> Bool {
        guard #available(macOS 14, *), let link = link as? CADisplayLink else { return false }
        if link.isPaused == wanted { link.isPaused = !wanted }
        return true
    }

    @objc private func screenAsks(_ sender: AnyObject) { autoreleasepool { tick() } }

    /// Moves the real cursor along while she plays with it. The script gives it back within seconds,
    /// or at once when a button is pressed or the hand pulls.
    private func hold(_ place: CGPoint?) {
        if let place {
            Desktop.move(cursor: place)
            if !holding { store.log("She caught the cursor at \(Int(place.x)), \(Int(place.y)); it is at \(Int(desktop.cursor.x)), \(Int(desktop.cursor.y))") }
        } else if holding {
            store.log("She let the cursor go")
        }
        holding = place != nil
    }

    private func save() {
        savedAt = Date()
        if let text = engine?.save() { store.write(state: text) }
        readNotesIfChanged()
        sounds?.readOwnIfChanged()
    }

    private func readNotesIfChanged() {
        let changed = store.changed(store.notes)
        guard changed != notesRead else { return }
        notesRead = changed
        engine?.set(notes: store.readNotes())
    }

    // MARK: Touch

    private func prepareTouch() {
        touch.onPress = { [weak self] in
            guard let self else { return }
            self.care?.close()
            self.engine?.press(self.desktop.cursor)
            self.schedule(0)
        }
        touch.onRelease = { [weak self] in
            self?.engine?.release()
            self?.schedule(0)
        }
        touch.onMenu = { [weak self] in self?.openCare(at: NSEvent.mouseLocation) }
        touch.onMove = { [weak self] in self?.cursorMoved(by: $0) }
        // Mouse movement over other apps; macOS asks no permission for it, only for keys.
        monitor = NSEvent.addGlobalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged, .leftMouseDown]) { [weak self] event in
            if event.type == .leftMouseDown {
                MainActor.assumeIsolated { self?.clickedElsewhere() }
                return
            }
            let far = hypot(Double(event.deltaX), Double(event.deltaY))
            MainActor.assumeIsolated { self?.cursorMoved(by: far) }
        }
    }

    /// A click in another app: what hangs on the cursor has to fall, even after the shortest tap.
    private func clickedElsewhere() {
        guard !hidden, pausedAt == nil else { return }
        clicked = true
        schedule(0)
    }

    private func cursorMoved(by far: Double) {
        guard !hidden, pausedAt == nil else { return }
        if holding { tug += far }
        updateTouch()
        let place = desktop.cursor
        let near = sprites.contains { $0.id == "cat" && $0.frame.insetBy(dx: -40, dy: -40).contains(place) }
        let carried = !resting && NSEvent.pressedMouseButtons & 1 == 1 // perhaps a window with her or her things on it
        if near || carried, due - ProcessInfo.processInfo.systemUptime > 0.04 { schedule(0.02) } // she notices at once, even asleep
    }

    private func updateTouch() {
        guard let screen = desktop.screen else { return }
        let place = desktop.cursor
        let maybe = stage.isVisible && sprites.contains { $0.frame.insetBy(dx: -12, dy: -12).contains(place) } // cheap test before asking the script
        // A near miss counts as a hit, so the panel has to reach the cursor and not only the picture.
        let box = maybe ? engine?.hit(place)?.union(CGRect(x: place.x - 2, y: place.y - 2, width: 4, height: 4)) : nil
        touch.cover(box, on: screen.frame)
    }

    // MARK: Menu

    private func prepareStatus() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        let picture = NSImage(systemSymbolName: "cat.fill", accessibilityDescription: "Mikica")
            ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "Mikica")
        item.button?.image = picture
        if picture == nil { item.button?.title = "M" }
        item.button?.target = self
        item.button?.action = #selector(statusClicked)
        item.button?.sendAction(on: [.leftMouseUp, .rightMouseUp])
        status = item
    }

    /// A click opens her panel, a right click the plain menu.
    @objc private func statusClicked() {
        guard let button = status?.button else { return }
        let event = NSApp.currentEvent
        if event?.type == .rightMouseUp || event?.modifierFlags.contains(.control) == true {
            care?.close()
            let menu = NSMenu()
            fill(menu, with: engine?.menu() ?? [])
            menu.popUp(positioning: nil, at: NSPoint(x: 0, y: button.bounds.height + 5), in: button)
        } else if care?.isOpen == true {
            care?.close()
        } else {
            openCareFromStatus()
        }
    }

    private var belowStatus: NSPoint? {
        status?.button?.window.map { NSPoint(x: max($0.frame.maxX, $0.frame.minX + 200), y: $0.frame.minY - 6) }
    }

    private func openCareFromStatus() {
        if let place = belowStatus { openCare(at: place) }
    }

    /// The first time, she says who she is.
    private func greet() {
        guard !hidden, pausedAt == nil, care?.isOpen != true, let engine, let words = engine.care()?.welcome, let place = belowStatus,
              let screen = NSScreen.screens.first(where: { $0.frame.contains(place) }) ?? desktop.screen else { return }
        let card = Welcome(words, picture: engine.picture) { [weak self] show in
            self?.endWelcome()
            if show { self?.openCareFromStatus() }
        }
        welcome = card
        card.open(corner: place, on: screen.visibleFrame)
    }

    private func endWelcome() {
        guard let card = welcome else { return }
        welcome = nil
        card.close()
        engine?.choose("met")
        savedAt = .distantPast // remember it with the next picture
        if !hidden { schedule(0) }
    }

    private func openCare(at corner: NSPoint) {
        endWelcome()
        guard let screen = NSScreen.screens.first(where: { $0.frame.contains(corner) }) ?? desktop.screen else { return }
        care?.open(corner: corner, on: screen.visibleFrame)
        schedule(0)
    }

    private func prepareCare(_ engine: Engine) {
        care = CarePanel(CarePanel.Links(
            care: { engine.care() },
            picture: { engine.picture($0) },
            choose: { [weak self] in self?.choose($0) },
            pull: { [weak self] id in
                guard let self else { return }
                if self.hidden { self.set(hidden: false) }
                engine.take(id, self.desktop.cursor)
                self.schedule(0)
            },
            drop: { [weak self] in
                engine.release()
                self?.schedule(0)
            },
            isOn: { $0.id == "app.login" ? SMAppService.mainApp.status == .enabled : $0.checked },
            isHidden: { [weak self] in self?.hidden ?? false }
        ))
    }

    private func fill(_ menu: NSMenu, with items: [[String: Any]]) {
        menu.removeAllItems()
        menu.autoenablesItems = false
        for item in items {
            guard let title = item["title"] as? String else {
                menu.addItem(.separator())
                continue
            }
            let id = item["id"] as? String
            let isShowing = id == "app.hide" && hidden
            let entry = NSMenuItem(title: isShowing ? item["other"] as? String ?? title : title, action: nil, keyEquivalent: "")
            entry.isEnabled = item["disabled"] as? Bool != true
            entry.state = (id == "app.login" ? SMAppService.mainApp.status == .enabled : item["checked"] as? Bool == true) ? .on : .off
            if let inner = item["items"] as? [[String: Any]] {
                let submenu = NSMenu()
                fill(submenu, with: inner)
                entry.submenu = submenu
            } else if id != nil {
                entry.representedObject = id
                entry.target = self
                entry.action = #selector(pick(_:))
            }
            menu.addItem(entry)
        }
    }

    @objc private func pick(_ item: NSMenuItem) {
        if let id = item.representedObject as? String { choose(id) }
    }

    private func choose(_ id: String) {
        switch id {
        case "app.quit": NSApp.terminate(nil)
        case "app.hide": set(hidden: !hidden)
        case "app.login": toggleLogin()
        case "app.sounds": openSounds()
        case "app.notes": openNotes()
        case "app.panel": openCareFromStatus()
        case "app.close": care?.close()
        default:
            readNotesIfChanged()
            if hidden { set(hidden: false) }
            engine?.choose(id)
            schedule(0)
        }
    }

    private func set(hidden wanted: Bool) {
        hidden = wanted
        status?.button?.appearsDisabled = wanted
        if wanted {
            endWelcome()
            care?.close()
            timer?.cancel()
            run(link: false)
            sounds?.set(purr: 0)
            touch.cover(nil, on: .zero)
            stage.hide()
            save()
        } else {
            last = ProcessInfo.processInfo.systemUptime
            stage.show()
            tick()
            care?.refresh(now: true)
        }
    }

    private func toggleLogin() {
        do {
            if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() }
        } catch {
            store.log("Open at login: \(error.localizedDescription)")
            SMAppService.openSystemSettingsLoginItems()
        }
    }

    private func openSounds() {
        do {
            try FileManager.default.createDirectory(at: store.sounds, withIntermediateDirectories: true)
            NSWorkspace.shared.open(store.sounds)
        } catch {
            store.log("Cannot open the sounds: \(error.localizedDescription)")
        }
    }

    private func openNotes() {
        if store.changed(store.notes) == nil {
            try? (engine?.notes() ?? []).joined(separator: "\n").write(to: store.notes, atomically: true, encoding: .utf8)
        }
        NSWorkspace.shared.open(store.notes)
    }

    // MARK: System

    private func fit() {
        guard let screen = desktop.screen else { return }
        stage.fit(screen)
    }

    private func watchSystem() {
        let screens = NSWorkspace.shared.notificationCenter
        let session = DistributedNotificationCenter.default()
        let watch = { (center: NotificationCenter, name: Notification.Name, action: @escaping @MainActor () -> Void) in
            _ = center.addObserver(forName: name, object: nil, queue: .main) { _ in MainActor.assumeIsolated { action() } }
        }
        watch(screens, NSWorkspace.screensDidSleepNotification) { [weak self] in self?.pause(.asleep) }
        watch(screens, NSWorkspace.screensDidWakeNotification) { [weak self] in self?.resume(.asleep) }
        watch(screens, NSWorkspace.activeSpaceDidChangeNotification) { [weak self] in self?.schedule(0.05) } // back from a full screen app
        watch(session, Notification.Name("com.apple.screenIsLocked")) { [weak self] in self?.pause(.locked) }
        watch(session, Notification.Name("com.apple.screenIsUnlocked")) { [weak self] in self?.resume(.locked) }
        watch(.default, NSApplication.didChangeScreenParametersNotification) { [weak self] in
            self?.fit()
            self?.schedule(0)
        }
    }

    /// Nothing at all runs while the display sleeps or the Mac is locked. Opening the lid wakes the display
    /// before the password is typed, so both have to be over before she comes back.
    private func pause(_ reason: Reason) {
        reasons.insert(reason)
        guard pausedAt == nil else { return }
        pausedAt = Date()
        timer?.cancel()
        run(link: false)
        care?.close()
        sounds?.set(purr: 0)
        save()
    }

    private func resume(_ reason: Reason) {
        reasons.remove(reason)
        guard reasons.isEmpty, let since = pausedAt else { return }
        pausedAt = nil
        awayBefore = Date().timeIntervalSince(since) // so she knows how long she was alone, and says hello
        last = ProcessInfo.processInfo.systemUptime
        tick()
    }
}
