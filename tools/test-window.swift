// Only for the check on GitHub's Mac: a window that is moved and then resized at its right, left and top edge, with her asleep on it.
// Windows of other apps cannot be moved there, because macOS asks somebody for permission first.
import AppKit

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
app.finishLaunching()

let screenHeight = NSScreen.main?.frame.height ?? 1080
func place(x: CGFloat, top: CGFloat, w: CGFloat, h: CGFloat) -> NSRect { NSRect(x: x, y: screenHeight - top - h, width: w, height: h) }

let stops: [(at: Double, frame: NSRect)] = [
    (0, place(x: 700, top: 520, w: 600, h: 340)), (50, place(x: 700, top: 520, w: 600, h: 340)),
    (52, place(x: 900, top: 400, w: 600, h: 340)), (58, place(x: 900, top: 400, w: 600, h: 340)),
    (60, place(x: 900, top: 400, w: 850, h: 340)), (66, place(x: 900, top: 400, w: 850, h: 340)),
    (68, place(x: 1350, top: 400, w: 400, h: 340)), (74, place(x: 1350, top: 400, w: 400, h: 340)),
    (76, place(x: 1350, top: 540, w: 400, h: 200)), (100, place(x: 1350, top: 540, w: 400, h: 200)),
]
let window = NSWindow(contentRect: stops[0].frame, styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
window.title = "Notes"
window.setFrame(stops[0].frame, display: true)
window.orderFrontRegardless()

let start = Date()
while let next = stops.firstIndex(where: { $0.at > Date().timeIntervalSince(start) }) {
    let (from, to) = (stops[next - 1], stops[next])
    let share = CGFloat((Date().timeIntervalSince(start) - from.at) / (to.at - from.at))
    func between(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a + (b - a) * min(1, max(0, share)) }
    window.setFrame(NSRect(x: between(from.frame.minX, to.frame.minX), y: between(from.frame.minY, to.frame.minY),
                           width: between(from.frame.width, to.frame.width), height: between(from.frame.height, to.frame.height)), display: true)
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 1.0 / 30))
}
