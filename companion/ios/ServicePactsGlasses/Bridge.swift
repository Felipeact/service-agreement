import Foundation

/// The messages of the companion bridge, version 1 (docs/companion/bridge.md). The page validates everything it receives; this side
/// only reads the three requests the page sends and builds the four replies.
enum Bridge {
    static let version = 1

    enum Request: Equatable {
        case hello
        case connect
        case capture(id: String, purpose: String)
    }

    /// Reads one request from the page, or nil for anything this version does not know.
    static func parse(_ body: Any) -> Request? {
        guard let text = body as? String, let data = text.data(using: .utf8),
              let message = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              message["v"] as? Int == version else { return nil }
        switch message["type"] as? String {
        case "hello": return .hello
        case "connect": return .connect
        case "capture":
            guard let id = message["id"] as? String, id.range(of: "^[A-Za-z0-9-]{1,64}$", options: .regularExpression) != nil,
                  let purpose = message["purpose"] as? String, ["photo", "nameplate"].contains(purpose) else { return nil }
            return .capture(id: id, purpose: purpose)
        default: return nil
        }
    }

    static func hello() -> [String: Any] {
        ["v": version, "type": "hello", "platform": "ios", "app": "Service Pacts Glasses", "version": version]
    }

    /// `glasses` is connected, disconnected or unregistered.
    static func state(_ glasses: String, deviceName: String) -> [String: Any] {
        ["v": version, "type": "state", "glasses": glasses, "deviceName": deviceName]
    }

    static func photo(id: String?, jpeg: Data, width: Int, height: Int) -> [String: Any] {
        ["v": version, "type": "photo", "id": id ?? NSNull(), "mime": "image/jpeg", "data": jpeg.base64EncodedString(), "width": width, "height": height]
    }

    /// `code` is not-connected, permission-denied, busy, timeout or failed.
    static func error(id: String?, code: String, message: String) -> [String: Any] {
        ["v": version, "type": "error", "id": id ?? NSNull(), "code": code, "message": String(message.prefix(200))]
    }

    /// The JavaScript that hands one message to the page as an `sp-companion` event. The JSON is passed as a string literal.
    static func script(for message: [String: Any]) -> String? {
        guard let json = try? JSONSerialization.data(withJSONObject: message),
              let literal = try? JSONSerialization.data(withJSONObject: [String(decoding: json, as: UTF8.self)]),
              let array = String(data: literal, encoding: .utf8) else { return nil }
        return "window.dispatchEvent(new CustomEvent('sp-companion',{detail:\(array)[0]}));"
    }
}
