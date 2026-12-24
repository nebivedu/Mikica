// The hand of the busy Mac test: moves the real mouse and the windows of real apps, and tells where they are. All places in points from the top left corner.
import AppKit
import ApplicationServices
import AVFoundation

let words = Array(CommandLine.arguments.dropFirst())
func n(_ at: Int, _ other: Double = 0) -> Double { words.indices.contains(at) ? Double(words[at]) ?? other : other }
func w(_ at: Int) -> String { words.indices.contains(at) ? words[at] : "" }
func time() -> Double { Date().timeIntervalSince1970 }
func fail(_ text: String) -> Never { FileHandle.standardError.write(Data((text + "\n").utf8)); exit(1) }

struct Box { let id: Int, owner: String, layer: Int, frame: CGRect, title: String }
func boxes() -> [Box] {
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
    return list.compactMap { info in
        guard let bounds = info[kCGWindowBounds as String] as? NSDictionary, let frame = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { return nil }
        return Box(id: (info[kCGWindowNumber as String] as? Int) ?? 0, owner: (info[kCGWindowOwnerName as String] as? String) ?? "?",
                   layer: (info[kCGWindowLayer as String] as? Int) ?? 0, frame: frame, title: (info[kCGWindowName as String] as? String) ?? "")
    }
}
func frame(of id: Int) -> CGRect? {
    guard let list = CGWindowListCopyWindowInfo([.optionIncludingWindow], CGWindowID(id)) as? [[String: Any]], let bounds = list.first?[kCGWindowBounds as String] as? NSDictionary else { return nil }
    return CGRect(dictionaryRepresentation: bounds as CFDictionary)
}

let source = CGEventSource(stateID: .hidSystemState)
var mouse = CGEvent(source: nil)?.location ?? .zero
func post(_ type: CGEventType, at place: CGPoint, button: CGMouseButton = .left) {
    guard let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: place, mouseButton: button) else { return }
    event.setIntegerValueField(.mouseEventDeltaX, value: Int64((place.x - mouse.x).rounded()))
    event.setIntegerValueField(.mouseEventDeltaY, value: Int64((place.y - mouse.y).rounded()))
    if type != .mouseMoved { event.setIntegerValueField(.mouseEventClickState, value: 1) }
    event.post(tap: .cghidEventTap)
    mouse = place
}
/// Moves like a hand: slowly at first and at the end. each is called for every one of 60 steps per second.
func glide(to end: CGPoint, secs: Double, as type: CGEventType, each: (Double) -> Void = { _ in }) {
    let start = mouse, steps = max(1, Int(secs * 60)), from = time()
    for step in 1...steps {
        let share = Double(step) / Double(steps), eased = share * share * (3 - 2 * share)
        post(type, at: CGPoint(x: start.x + (end.x - start.x) * eased, y: start.y + (end.y - start.y) * eased))
        each(time())
        let left = from + Double(step) / 60 - time()
        if left > 0 { usleep(UInt32(left * 1_000_000)) }
    }
}

func app(_ name: String) -> NSRunningApplication? {
    let known = NSWorkspace.shared.runningApplications.filter { $0.localizedName == name || $0.bundleIdentifier == name }
    return known.first { $0.activationPolicy == .regular } ?? known.first
}
func value(_ element: AXUIElement, _ name: String) -> AnyObject? {
    var found: AnyObject?
    return AXUIElementCopyAttributeValue(element, name as CFString, &found) == .success ? found : nil
}
func window(of name: String, _ at: Int = 0) -> AXUIElement {
    guard let running = app(name) else { fail("\(name) is not running") }
    let all = value(AXUIElementCreateApplication(running.processIdentifier), kAXWindowsAttribute) as? [AXUIElement] ?? []
    guard all.indices.contains(at) else { fail("\(name) has \(all.count) windows") }
    return all[at]
}

switch w(0) {
case "can":
    print("accessibility \(AXIsProcessTrusted()), mouse \(CGPreflightPostEventAccess()), screen \(CGPreflightScreenCaptureAccess())")
    let screen = NSScreen.main
    print("screen \(screen?.frame.size ?? .zero), scale \(screen?.backingScaleFactor ?? 0), usable \(screen?.visibleFrame ?? .zero)")
    let modes = CGDisplayCopyAllDisplayModes(CGMainDisplayID(), [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary) as? [CGDisplayMode] ?? []
    print("modes " + Set(modes.map { "\($0.width)x\($0.height)@\($0.pixelWidth / max(1, $0.width))" }).sorted().joined(separator: " "))
case "screen": // the wanted size, sharp if this Mac can do that
    let modes = CGDisplayCopyAllDisplayModes(CGMainDisplayID(), [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary) as? [CGDisplayMode] ?? []
    let best = modes.min { a, b in
        func far(_ m: CGDisplayMode) -> Double { abs(Double(m.width) - n(1)) + abs(Double(m.height) - n(2)) - (m.pixelWidth > m.width ? 0.5 : 0) }
        return far(a) < far(b)
    }
    guard let best else { fail("no modes") }
    var change: CGDisplayConfigRef?
    CGBeginDisplayConfiguration(&change)
    CGConfigureDisplayWithDisplayMode(change, CGMainDisplayID(), best, nil)
    print("screen \(best.width)x\(best.height), \(best.pixelWidth) pixels wide:", CGCompleteDisplayConfiguration(change, .forSession) == .success ? "ok" : "failed")
case "wallpaper":
    do { try NSWorkspace.shared.setDesktopImageURL(URL(fileURLWithPath: w(1)), for: NSScreen.main!, options: [:]); print("wallpaper \(w(1))") } catch { fail("\(error)") }
case "windows":
    for box in boxes() { print("\(box.id)\t\(box.owner)\t\(box.layer)\t\(Int(box.frame.minX)) \(Int(box.frame.minY)) \(Int(box.frame.width)) \(Int(box.frame.height))\t\(box.title)") }
case "box": // of the front window of an app: x y w h id
    guard let box = boxes().first(where: { $0.owner == w(1) && $0.layer == 0 && $0.frame.height > 60 }) else { fail("no window of \(w(1))") }
    print("\(Int(box.frame.minX)) \(Int(box.frame.minY)) \(Int(box.frame.width)) \(Int(box.frame.height)) \(box.id)")
case "place":
    let its = window(of: w(1), Int(n(6)))
    var (corner, size) = (CGPoint(x: n(2), y: n(3)), CGSize(width: n(4), height: n(5)))
    let put = { AXUIElementSetAttributeValue(its, kAXPositionAttribute as CFString, AXValueCreate(.cgPoint, &corner)!) }
    _ = put()
    AXUIElementSetAttributeValue(its, kAXSizeAttribute as CFString, AXValueCreate(.cgSize, &size)!)
    print("place \(w(1)): \(put() == .success ? "ok" : "failed")")
case "window":
    let its = window(of: w(1))
    func set(_ name: String, _ on: Bool) -> Bool { AXUIElementSetAttributeValue(its, name as CFString, (on ? kCFBooleanTrue : kCFBooleanFalse)!) == .success }
    switch w(2) {
    case "minimize": print("minimize", set(kAXMinimizedAttribute, true))
    case "restore": print("restore", set(kAXMinimizedAttribute, false))
    case "full": print("full", set("AXFullScreen", true))
    case "unfull": print("unfull", set("AXFullScreen", false))
    case "close":
        guard let button = value(its, kAXCloseButtonAttribute) else { fail("no close button") }
        print("close", AXUIElementPerformAction(button as! AXUIElement, kAXPressAction as CFString) == .success)
    default: fail("what?")
    }
case "front": print(NSWorkspace.shared.frontmostApplication?.localizedName ?? "-")
case "move": glide(to: CGPoint(x: n(1), y: n(2)), secs: n(3, 0.4), as: .mouseMoved)
case "click", "right":
    let (down, up, button): (CGEventType, CGEventType, CGMouseButton) = w(0) == "right" ? (.rightMouseDown, .rightMouseUp, .right) : (.leftMouseDown, .leftMouseUp, .left)
    glide(to: CGPoint(x: n(1), y: n(2)), secs: 0.35, as: .mouseMoved)
    usleep(120_000)
    post(down, at: mouse, button: button)
    usleep(90_000)
    post(up, at: mouse, button: button)
case "stroke": // to and fro over a place: x y width secs
    let (x, y, half, end) = (n(1), n(2), n(3, 40) / 2, time() + n(4, 3))
    glide(to: CGPoint(x: x - half, y: y), secs: 0.5, as: .mouseMoved)
    while time() < end {
        glide(to: CGPoint(x: x + half, y: y), secs: 0.45, as: .mouseMoved)
        glide(to: CGPoint(x: x - half, y: y), secs: 0.45, as: .mouseMoved)
    }
case "drag": // x1 y1 x2 y2 secs [hold secs before letting go] [log file] [window id to follow]
    glide(to: CGPoint(x: n(1), y: n(2)), secs: 0.4, as: .mouseMoved)
    usleep(200_000)
    var lines = ""
    let id = Int(n(8))
    func note(_ at: Double) { if id > 0, let its = frame(of: id) { lines += String(format: "%.4f,%.0f,%.0f,%.0f,%.0f,%.0f,%.0f\n", at, mouse.x, mouse.y, its.minX, its.minY, its.width, its.height) } }
    post(.leftMouseDown, at: mouse)
    usleep(150_000)
    glide(to: CGPoint(x: n(3), y: n(4)), secs: n(5, 1), as: .leftMouseDragged, each: note)
    let until = time() + n(6, 0.3)
    while time() < until { post(.leftMouseDragged, at: mouse); note(time()); usleep(16_000) }
    post(.leftMouseUp, at: mouse)
    if !w(7).isEmpty { try? lines.write(toFile: w(7), atomically: true, encoding: .utf8) }
case "frames": // film, folder and start of the names, pictures per second
    let film = AVURLAsset(url: URL(fileURLWithPath: w(1))), maker = AVAssetImageGenerator(asset: film)
    maker.requestedTimeToleranceBefore = .zero
    maker.requestedTimeToleranceAfter = .zero
    let secs = CMTimeGetSeconds(film.duration), rate = n(3, 10)
    var made = 0
    for step in 0..<Int(max(0, secs * rate)) {
        guard let image = try? maker.copyCGImage(at: CMTime(seconds: Double(step) / rate, preferredTimescale: 600), actualTime: nil),
              let data = NSBitmapImageRep(cgImage: image).representation(using: .jpeg, properties: [.compressionFactor: 0.8]) else { continue }
        try? data.write(to: URL(fileURLWithPath: w(2) + String(format: "%03d.jpg", step)))
        made += 1
    }
    print("film of \(secs) s, \(made) pictures")
default: fail("hand can|screen|wallpaper|windows|box|place|window|front|move|click|right|stroke|drag|frames")
}
