import AppKit

/// What Mikica can know about the desktop without asking for any permission:
/// where the windows are (not what is in them), the cursor, and how long nobody has touched the Mac.
@MainActor
final class Desktop {
    private var windows: [[String: Any]] = []
    private var read = Date.distantPast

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

    /// onFloor: nothing depends on the windows then, so they are read less often.
    func world(onFloor: Bool, away: Double?) -> [String: Any] {
        let frame = screen?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let visible = screen?.visibleFrame ?? frame
        let dragging = NSEvent.pressedMouseButtons & 1 == 1
        let pause = onFloor ? 1.5 : dragging ? 0.03 : 0.4
        if Date().timeIntervalSince(read) > pause {
            windows = Desktop.readWindows()
            read = Date()
        }
        let place = cursor
        let now = Calendar.current.dateComponents([.hour, .minute], from: Date())
        return [
            "w": Double(frame.width), "h": Double(frame.height),
            "top": Double(frame.maxY - visible.maxY), "floor": Double(frame.maxY - visible.minY),
            "windows": windows, "cursor": ["x": Double(place.x), "y": Double(place.y)],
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
                  ((info[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? 1) > 0.1,
                  let id = (info[kCGWindowNumber as String] as? NSNumber)?.intValue,
                  let bounds = info[kCGWindowBounds as String] as? NSDictionary,
                  let box = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { return nil }
            return ["id": String(id), "x": Double(box.minX), "y": Double(box.minY), "w": Double(box.width), "h": Double(box.height)]
        }
    }
}
