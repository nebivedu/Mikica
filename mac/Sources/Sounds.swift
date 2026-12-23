import AVFoundation

/// Plays her voice. Recordings in the Sounds folder replace the built in ones:
/// a file whose name starts with "purr" becomes the purr, every other one is a meow.
final class Sounds {
    private let own: URL
    private let report: (String) -> Void
    private var players: [String: AVAudioPlayer] = [:]
    private var meows: [AVAudioPlayer] = []
    private var purr: AVAudioPlayer?
    private var purring = false
    private var ownRead: Date?
    private static let kinds: Set<String> = ["wav", "m4a", "mp3", "aif", "aiff", "caf"]

    init(own: URL, report: @escaping (String) -> Void) {
        self.own = own
        self.report = report
        for file in Bundle.main.urls(forResourcesWithExtension: "wav", subdirectory: "sounds") ?? [] {
            players[file.deletingPathExtension().lastPathComponent] = load(file)
        }
        readOwn()
    }

    private func load(_ file: URL) -> AVAudioPlayer? {
        do {
            return try AVAudioPlayer(contentsOf: file)
        } catch {
            report("Cannot read \(file.lastPathComponent): \(error.localizedDescription)")
            return nil
        }
    }

    /// New recordings are noticed within a minute, without a restart.
    func readOwnIfChanged() {
        if folderDate() != ownRead { readOwn() }
    }

    private func folderDate() -> Date? {
        (try? FileManager.default.attributesOfItem(atPath: own.path))?[.modificationDate] as? Date
    }

    private func readOwn() {
        ownRead = folderDate()
        let files = (try? FileManager.default.contentsOfDirectory(at: own, includingPropertiesForKeys: nil)) ?? []
        let audio = files.filter { Sounds.kinds.contains($0.pathExtension.lowercased()) }
        let isPurr = { (file: URL) in file.lastPathComponent.lowercased().hasPrefix("purr") }
        meows = audio.filter { !isPurr($0) }.compactMap(load)
        purr?.stop()
        purr = audio.first(where: isPurr).flatMap(load) ?? players["purr"]
        purr?.numberOfLoops = -1
        purring = false
    }

    func play(_ name: String, volume: Float) {
        let player = name.hasPrefix("meow") ? meows.randomElement() ?? players[name] : players[name]
        guard let player else { return }
        player.volume = volume
        player.currentTime = 0
        player.play()
    }

    func set(purr volume: Float) {
        let wanted = volume > 0
        guard wanted != purring, let purr else { return }
        purring = wanted
        if wanted {
            purr.volume = 0
            purr.play()
        }
        purr.setVolume(volume, fadeDuration: 0.5)
        guard !wanted else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            guard let self, !self.purring else { return }
            self.purr?.pause()
        }
    }
}
