import AppKit
import JavaScriptCore

/// Only for tests on a busy Mac: writes down when every picture came and where she is. Started with --watch and a folder.
@MainActor
final class Watch {
    private let ticks: FileHandle
    private let place: URL
    private var wroteAt = 0.0

    init?(_ arguments: [String]) {
        guard let at = arguments.firstIndex(of: "--watch"), at + 1 < arguments.count else { return nil }
        let folder = URL(fileURLWithPath: arguments[at + 1])
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent("ticks.csv")
        if !FileManager.default.fileExists(atPath: file.path) { FileManager.default.createFile(atPath: file.path, contents: nil) }
        guard let handle = try? FileHandle(forWritingTo: file) else { return nil }
        _ = try? handle.seekToEnd()
        ticks = handle
        place = folder.appendingPathComponent("now.txt")
        let from = ProcessInfo.processInfo.systemUptime // fast when scripts are compiled in this process, some twenty times slower when not
        JSContext()?.evaluateScript("(function () { var s = 0; for (var i = 0; i < 3e7; i++) { s = (s + i * 7) & 1048575; } return s; })()")
        try? String(format: "%.0f ms", (ProcessInfo.processInfo.systemUptime - from) * 1000).write(to: folder.appendingPathComponent("script.txt"), atomically: true, encoding: .utf8)
    }

    /// late: how long after its time the picture came; spent: how long it took to make; next: when the next one is wanted. In milliseconds. thought: the part of spent before drawing.
    func note(late: Double, spent: Double, thought: Double, scripted: Double, next: Double, cat: String, visible: Bool, holding: Bool) {
        let line = String(format: "%.4f,%.1f,%.1f,%.1f,%@,%d,%d,%.1f,%.2f\n", Date().timeIntervalSince1970, late * 1000, spent * 1000, next * 1000, cat, visible ? 1 : 0, holding ? 1 : 0, thought * 1000, scripted * 1000)
        try? ticks.write(contentsOf: Data(line.utf8))
    }

    func now(_ lines: @autoclosure () -> String) {
        let time = ProcessInfo.processInfo.systemUptime
        guard time - wroteAt > 0.1 else { return }
        wroteAt = time
        try? lines().write(to: place, atomically: true, encoding: .utf8)
    }
}
