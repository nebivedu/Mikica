// Writes down where macOS says the windows are, every time one of them changes: seconds, id, app, x y w h or gone.
import AppKit
let words = CommandLine.arguments, secs = Double(words[1]) ?? 5, began = Date()
var known: [Int: String] = [:], lines = ""
while Date().timeIntervalSince(began) < secs {
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
    var seen: [Int: String] = [:]
    for info in list where (info[kCGWindowLayer as String] as? Int) == 0 {
        guard let id = info[kCGWindowNumber as String] as? Int, let bounds = info[kCGWindowBounds as String] as? NSDictionary, let box = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { continue }
        seen[id] = "\(info[kCGWindowOwnerName as String] as? String ?? "?") \(Int(box.minX)) \(Int(box.minY)) \(Int(box.width)) \(Int(box.height)) alpha \(info[kCGWindowAlpha as String] as? Double ?? 1)"
    }
    let now = String(format: "%.2f", Date().timeIntervalSince(began))
    for (id, text) in seen.sorted(by: { $0.key < $1.key }) where known[id] != text { lines += "\(now) \(id) \(text)\n" }
    for id in known.keys.sorted() where seen[id] == nil { lines += "\(now) \(id) gone\n" }
    known = seen
    usleep(25_000)
}
print(lines, terminator: "")
