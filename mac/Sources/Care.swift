import AppKit

/// What the script says should be on the panel: how she is, pictures to choose from, and the settings.
struct Care: Equatable {
    struct Choice: Equatable {
        let id: String
        let title: String
        let other: String?
        let art: String
        let checked: Bool
        let text: String
    }
    struct Item: Equatable {
        let id: String
        let title: String
        let art: String
        let checked: Bool
        let pulls: Bool
        let hand: Bool // ends up in the hand, so the panel would only be in the way
        let count: Int // how many are out
        let away: Choice? // puts one of them away
    }
    struct Need: Equatable {
        let title: String
        let hearts: [String]
        let low: Bool
        let spoken: String
    }
    struct Group: Equatable {
        let id: String
        let title: String
        let icon: String
        let hint: String
        let items: [Item]
        let clear: Choice?
    }
    /// Who she is, for the first time.
    struct Welcome: Equatable {
        let title: String
        let lines: [Choice]
        let show: Choice
        let later: Choice
    }
    let name: String
    let mood: String
    let face: String
    let dot: Double // points for one dot of the hearts and of the pictures of the pages
    let needs: [Need]
    let hide: Choice
    let undo: Choice?
    let welcome: Welcome?
    let tabs: [Group]
    let settings: String
    let settingsIcon: String
    let rows: [Group]
    let switches: [Choice]
    let actions: [Choice]

    init?(_ raw: [String: Any]) {
        guard let name = raw["name"] as? String, let mood = raw["mood"] as? String, let face = raw["face"] as? String,
              let hide = Care.choice(raw["hide"]), let settings = raw["settings"] as? [String: Any] else { return nil }
        self.name = name
        self.mood = mood
        self.face = face
        dot = (raw["dot"] as? NSNumber)?.doubleValue ?? 1.5
        self.hide = hide
        undo = Care.choice(raw["undo"])
        welcome = Care.welcome(raw["welcome"])
        needs = Care.list(raw["needs"]).map { need in
            Need(title: need["title"] as? String ?? "", hearts: need["hearts"] as? [String] ?? [], low: need["low"] as? Bool ?? false, spoken: need["text"] as? String ?? "")
        }
        tabs = Care.list(raw["tabs"]).map(Care.group)
        self.settings = settings["title"] as? String ?? ""
        settingsIcon = settings["icon"] as? String ?? ""
        rows = Care.list(settings["rows"]).map(Care.group)
        switches = Care.list(settings["switches"]).compactMap(Care.choice)
        actions = Care.list(settings["actions"]).compactMap(Care.choice)
    }

    private static func list(_ raw: Any?) -> [[String: Any]] { raw as? [[String: Any]] ?? [] }

    private static func choice(_ raw: Any?) -> Choice? {
        guard let raw = raw as? [String: Any] else { return nil } // null in the script arrives as NSNull
        return Choice(id: raw["id"] as? String ?? "", title: raw["title"] as? String ?? "", other: raw["other"] as? String,
                      art: raw["art"] as? String ?? "", checked: raw["checked"] as? Bool ?? false, text: raw["text"] as? String ?? "")
    }

    private static func item(_ raw: [String: Any]) -> Item {
        Item(id: raw["id"] as? String ?? "", title: raw["title"] as? String ?? "", art: raw["art"] as? String ?? "",
             checked: raw["checked"] as? Bool ?? false, pulls: raw["drag"] as? Bool ?? false, hand: raw["hand"] as? Bool ?? false,
             count: (raw["count"] as? NSNumber)?.intValue ?? 0, away: choice(raw["away"]))
    }

    private static func group(_ raw: [String: Any]) -> Group {
        Group(id: raw["id"] as? String ?? "", title: raw["title"] as? String ?? "", icon: raw["icon"] as? String ?? "", hint: raw["hint"] as? String ?? "",
              items: list(raw["items"]).map(item), clear: choice(raw["clear"]))
    }

    private static func welcome(_ raw: Any?) -> Welcome? {
        guard let raw = raw as? [String: Any], let show = choice(raw["show"]), let later = choice(raw["later"]) else { return nil }
        return Welcome(title: raw["title"] as? String ?? "", lines: list(raw["lines"]).compactMap(choice), show: show, later: later)
    }
}
