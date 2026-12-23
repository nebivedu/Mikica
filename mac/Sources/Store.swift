import Foundation

/// Files in ~/Library/Application Support/Mikica: how she feels, notes, real meows and a small log.
struct Store {
    let folder: URL
    var state: URL { folder.appendingPathComponent("state.json") }
    var notes: URL { folder.appendingPathComponent("notes.txt") }
    var sounds: URL { folder.appendingPathComponent("Sounds", isDirectory: true) }

    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        folder = support.appendingPathComponent("Mikica", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        } catch {
            NSLog("Mikica: cannot create %@: %@", folder.path, error.localizedDescription)
        }
    }

    func readState() -> String? { try? String(contentsOf: state, encoding: .utf8) }

    func write(state text: String) {
        do {
            try text.write(to: state, atomically: true, encoding: .utf8)
        } catch {
            log("Cannot save: \(error.localizedDescription)")
        }
    }

    /// Notes from her own folder first, then those built into the app.
    func readNotes() -> [String] {
        for file in [notes, Bundle.main.url(forResource: "notes", withExtension: "txt")].compactMap({ $0 }) {
            guard let text = try? String(contentsOf: file, encoding: .utf8) else { continue }
            let lines = text.components(separatedBy: .newlines).map { $0.trimmingCharacters(in: .whitespaces) }
            let written = lines.filter { !$0.isEmpty && !$0.hasPrefix("#") }
            if !written.isEmpty { return written }
        }
        return []
    }

    func changed(_ file: URL) -> Date? {
        (try? FileManager.default.attributesOfItem(atPath: file.path))?[.modificationDate] as? Date
    }

    /// One line per event; starts over when it grows past 200 KB.
    func log(_ message: String) {
        NSLog("Mikica: %@", message)
        let file = folder.appendingPathComponent("mikica.log")
        let line = "\(ISO8601DateFormatter().string(from: Date())) \(message)\n"
        let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
        try? ((old.utf8.count > 200_000 ? "" : old) + line).write(to: file, atomically: true, encoding: .utf8)
    }
}
