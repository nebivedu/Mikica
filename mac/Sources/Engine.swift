import CoreGraphics
import Foundation
import JavaScriptCore

/// One picture on the desktop. The frame is in points from the top left corner of the screen.
struct Sprite {
    let id: String
    let art: String
    let frame: CGRect
    let width: Int
    let height: Int
    let z: CGFloat
    let opacity: Float
}

struct Card: Equatable {
    let text: String
    let x: CGFloat
    let y: CGFloat
}

struct Moment {
    let sprites: [Sprite]
    let sounds: [(name: String, volume: Float)]
    let purr: Float // how loud, 0 when she does not
    let card: Card?
    let resting: Bool // neither she nor her things depend on the windows
    let cursor: CGPoint? // where she holds the mouse cursor, if she has caught it
    let delay: Double
}

/// Mikica herself: the same script as in the browser preview, run by the JavaScript engine built into macOS.
final class Engine {
    private let context: JSContext
    private let cat: JSValue
    private let report: (String) -> Void
    private(set) var errors = 0
    private(set) var scripted = 0.0 // seconds the script itself took for the last picture, for tests

    init?(script: String, options: [String: Any], report: @escaping (String) -> Void) {
        guard let context = JSContext() else { return nil }
        self.context = context
        self.report = report
        var problem: String?
        context.exceptionHandler = { _, error in problem = error?.toString() ?? "unknown error" }
        context.evaluateScript(script)
        guard let made = context.objectForKeyedSubscript("Mikica")?.invokeMethod("create", withArguments: [options]),
              made.isObject, problem == nil else {
            report("Mikica could not start: \(problem ?? "no script")")
            return nil
        }
        cat = made
        context.exceptionHandler = { [weak self] _, error in
            guard let self else { return }
            self.errors += 1
            if self.errors <= 20 {
                let line = error?.objectForKeyedSubscript("line")?.toString() ?? "?"
                self.report("Script error: \(error?.toString() ?? "unknown") (line \(line))")
            }
        }
    }

    func tick(world: [String: Any], seconds: Double) -> Moment? {
        let from = ProcessInfo.processInfo.systemUptime, answer = cat.invokeMethod("tick", withArguments: [world, seconds])
        scripted = ProcessInfo.processInfo.systemUptime - from
        guard let raw = answer?.toDictionary() else { return nil }
        let sprites = (raw["sprites"] as? [[String: Any]] ?? []).compactMap(Engine.sprite)
        guard !sprites.isEmpty else { return nil }
        let sounds = (raw["sounds"] as? [[String: Any]] ?? []).compactMap { item -> (name: String, volume: Float)? in
            guard let name = item["name"] as? String else { return nil }
            return (name, Float(Engine.number(item["volume"]) ?? 0.5))
        }
        var card: Card?
        if let item = raw["card"] as? [String: Any], let text = item["text"] as? String {
            card = Card(text: text, x: Engine.number(item["x"]) ?? 0, y: Engine.number(item["y"]) ?? 0)
        }
        let caught = (raw["cursor"] as? [String: Any]).flatMap { place -> CGPoint? in
            guard let x = Engine.number(place["x"]), let y = Engine.number(place["y"]) else { return nil }
            return CGPoint(x: x, y: y)
        }
        return Moment(sprites: sprites, sounds: sounds, purr: Float(Engine.number(raw["purr"]) ?? 0), card: card,
                      resting: raw["resting"] as? Bool ?? false, cursor: caught, delay: Double(Engine.number(raw["delay"]) ?? 0.1))
    }

    private static func number(_ value: Any?) -> CGFloat? {
        (value as? NSNumber).map { CGFloat($0.doubleValue) }.flatMap { $0.isFinite ? $0 : nil }
    }

    private static func sprite(_ item: [String: Any]) -> Sprite? {
        guard let id = item["id"] as? String, let art = item["art"] as? String,
              let x = number(item["x"]), let y = number(item["y"]), let w = number(item["w"]), let h = number(item["h"]),
              let scale = number(item["scale"]) else { return nil }
        return Sprite(id: id, art: art, frame: CGRect(x: x, y: y, width: w * scale, height: h * scale),
                      width: Int(w), height: Int(h), z: number(item["z"]) ?? 0, opacity: Float(number(item["opacity"]) ?? 1))
    }

    /// The picture named by a sprite. The bytes are copied at once, because the script reuses its buffer.
    func image(_ sprite: Sprite) -> CGImage? { image(sprite.art, width: sprite.width, height: sprite.height) }

    /// A picture for the panel, by its name.
    func picture(_ art: String) -> CGImage? {
        guard let size = cat.invokeMethod("picture", withArguments: [art]), size.isObject, let raw = size.toDictionary(),
              let w = Engine.number(raw["w"]), let h = Engine.number(raw["h"]) else { return nil }
        return image(art, width: Int(w), height: Int(h))
    }

    private func image(_ art: String, width: Int, height: Int) -> CGImage? {
        guard let value = cat.invokeMethod("pixels", withArguments: [art]), value.isObject,
              let ref = context.jsGlobalContextRef else { return nil }
        var problem: JSValueRef?
        guard let object = JSValueToObject(ref, value.jsValueRef, &problem),
              JSObjectGetTypedArrayByteOffset(ref, object, &problem) == 0,
              JSObjectGetTypedArrayByteLength(ref, object, &problem) == width * height * 4,
              let bytes = JSObjectGetTypedArrayBytesPtr(ref, object, &problem), problem == nil else { return nil }
        let data = Data(bytes: bytes, count: width * height * 4)
        guard let provider = CGDataProvider(data: data as CFData), let space = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
        return CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32,
                       bytesPerRow: width * 4, space: space,
                       bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
                       provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }

    /// Box of what can be touched at a point, or nil.
    func hit(_ point: CGPoint) -> CGRect? {
        guard let raw = cat.invokeMethod("hit", withArguments: [point.x, point.y]), raw.isObject, let box = raw.toDictionary() else { return nil }
        guard let x = Engine.number(box["x"]), let y = Engine.number(box["y"]), let w = Engine.number(box["w"]), let h = Engine.number(box["h"]) else { return nil }
        return CGRect(x: x, y: y, width: w, height: h)
    }

    func press(_ point: CGPoint) { cat.invokeMethod("press", withArguments: [point.x, point.y]) }
    func release() { cat.invokeMethod("release", withArguments: []) }
    func take(_ id: String, _ point: CGPoint) { cat.invokeMethod("take", withArguments: [id, point.x, point.y]) }
    func care() -> Care? { (cat.invokeMethod("panel", withArguments: [])?.toDictionary() as? [String: Any]).flatMap(Care.init) }
    func choose(_ id: String) { cat.invokeMethod("choose", withArguments: [id]) }
    func menu() -> [[String: Any]] { cat.invokeMethod("menu", withArguments: [])?.toArray() as? [[String: Any]] ?? [] }
    func notes() -> [String] { cat.invokeMethod("notes", withArguments: [])?.toArray() as? [String] ?? [] }
    func set(notes: [String]) { cat.invokeMethod("setNotes", withArguments: [notes]) }

    /// For tests: where she is and what she does.
    func whereabouts() -> (Int, Int, String, String, String) {
        let now = cat.invokeMethod("status", withArguments: [])?.toDictionary() ?? [:]
        let word = { (name: String) in (now[name] as? String ?? "-").replacingOccurrences(of: " ", with: "_") }
        return (Int(Engine.number(now["x"]) ?? 0), Int(Engine.number(now["y"]) ?? 0), word("motion"), word("on"), word("doing"))
    }

    func things() -> String {
        let all = cat.invokeMethod("status", withArguments: [])?.toDictionary()?["things"] as? [[String: Any]] ?? []
        return all.map { "\($0["kind"] ?? "?"):\(Int(Engine.number($0["x"]) ?? 0)):\(Int(Engine.number($0["y"]) ?? 0))" }.joined(separator: " ")
    }

    func save() -> String? {
        guard let text = cat.invokeMethod("save", withArguments: [Date().timeIntervalSince1970]), text.isString else { return nil }
        return text.toString()
    }
}
