import Foundation

/// Keeps the lexicon in Documents/lexicon.json, which also shows in the Files app
/// under On My iPad > Vocabula.
final class LexiconStore {
    private var words: [String: Any] = [:]
    private var notes: [String: Any] = [:]
    private let url: URL

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        url = docs.appendingPathComponent("lexicon.json")
        if let data = try? Data(contentsOf: url),
           let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            words = object["words"] as? [String: Any] ?? [:]
            notes = object["notes"] as? [String: Any] ?? [:]
        }
    }

    /// The saved data as a JavaScript literal for the page to read at start.
    func javaScriptLiteral() -> String {
        let object: [String: Any] = ["words": words, "notes": notes]
        guard let data = try? JSONSerialization.data(withJSONObject: object) else { return "{}" }
        return String(decoding: data, as: UTF8.self)
            .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
            .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }

    func put(id: String, word: [String: Any]) { words[id] = word; save() }
    func delete(id: String) { words.removeValue(forKey: id); save() }
    func setNotes(_ value: [String: Any]) { notes = value; save() }

    private func save() {
        let object: [String: Any] = ["app": "latin-vocabulary-log", "version": 1, "words": words, "notes": notes]
        guard JSONSerialization.isValidJSONObject(object),
              let data = try? JSONSerialization.data(withJSONObject: object) else { return }
        try? data.write(to: url, options: .atomic)
    }
}
