import AppKit

/// What Mikica can know about the desktop without asking for any permission:
/// where the windows are (not what is in them), the cursor, and how long nobody has touched the Mac.
@MainActor
final class Desktop {
    private var windows: [[String: Any]] = []
    private var room = (top: 0.0, floor: 0.0)
    private var read = Date.distantPast
    private var changed = Date.distantPast

    /// The screen with the menu bar; global window coordinates start in its top left corner.
    var screen: NSScreen? { NSScreen.screens.first }

    static func fromTop(_ point: NSPoint, in frame: NSRect) -> CGPoint {
        CGPoint(x: point.x - frame.minX, y: frame.maxY - point.y)
    }

    var cursor: CGPoint { Desktop.fromTop(NSEvent.mouseLocation, in: screen?.frame ?? .zero) }

    static var secondsIdle: Double {
        guard let anything = CGEventType(rawValue: ~0) else { return 0 }
        return CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: anything)
    }

    /// Puts the cursor somewhere, in points from the top left corner. Needs no permission, unlike clicking for somebody.
    static func move(cursor place: CGPoint) {
        CGWarpMouseCursorPosition(place)
        CGAssociateMouseAndMouseCursorPosition(1) // or the mouse would not react for a quarter of a second
    }

    /// resting: nothing depends on the windows then, so they are read less often.
    /// tug: how far the hand has pulled while Mikica holds the cursor. busy: she must not touch the cursor now.
    /// clicked: the button was down since the last picture, perhaps too shortly to be seen.
    /// covered: a full screen app is in front. Her desktop stays as it was then, or she and her things would fall off the windows that seem to be gone.
    func world(resting: Bool, away: Double?, tug: Double = 0, busy: Bool = false, clicked: Bool = false, covered: Bool = false) -> [String: Any] {
        let frame = screen?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let visible = screen?.visibleFrame ?? frame
        let dragging = NSEvent.pressedMouseButtons & 1 == 1
        let pause = dragging && !resting ? 0.012 : Date().timeIntervalSince(changed) < 1 ? 0.1 : resting ? 1.5 : 0.4 // often while something moves, so that it is clear where it goes
        if room.floor == 0 || (!covered && Date().timeIntervalSince(read) > pause) {
            let found = Desktop.readWindows()
            if !(found as NSArray).isEqual(to: windows) { changed = Date() }
            windows = found
            room = (Double(frame.maxY - visible.maxY), Double(frame.maxY - visible.minY))
            read = Date()
        }
        let place = cursor
        let now = Calendar.current.dateComponents([.hour, .minute], from: Date())
        return [
            "w": Double(frame.width), "h": Double(frame.height),
            "top": room.top, "floor": room.floor,
            "windows": windows, "cursor": ["x": Double(place.x), "y": Double(place.y)],
            "pressed": busy || clicked || NSEvent.pressedMouseButtons != 0, "tug": tug,
            "away": away ?? Desktop.secondsIdle, "hour": Double(now.hour ?? 12) + Double(now.minute ?? 0) / 60,
        ]
    }

    /// Ordinary windows of other apps, front to back.
    private static func readWindows() -> [[String: Any]] {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else { return [] }
        let own = Int(ProcessInfo.processInfo.processIdentifier)
        return list.compactMap { info in
            guard (info[kCGWindowLayer as String] as? NSNumber)?.intValue == 0,
                  (info[kCGWindowOwnerPID as String] as? NSNumber)?.intValue != own,
                  info[kCGWindowOwnerName as String] as? String != "WindowManager", // what Stage Manager lays over its small windows
                  ((info[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? 1) > 0.1,
                  let id = (info[kCGWindowNumber as String] as? NSNumber)?.intValue,
                  let bounds = info[kCGWindowBounds as String] as? NSDictionary,
                  let box = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { return nil }
            return ["id": String(id), "x": Double(box.minX), "y": Double(box.minY), "w": Double(box.width), "h": Double(box.height)]
        }
    }
}
