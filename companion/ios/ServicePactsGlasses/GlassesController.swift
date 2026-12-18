import MWDATCamera
import MWDATCore
import UIKit

/// The glasses side of the app: Meta AI registration, the glasses' status, and one photo from the glasses' camera when the page
/// asks. Uses the camera stream's in-stream photo (publishable); the toolkit's own audio stays off because it is not allowed in
/// published apps, so the glasses' microphone reaches the page as a Bluetooth headset. The session stays open between photos and
/// stops when the app goes to the background.
///
/// Toolkit names follow Meta's iOS docs and CameraAccess sample (Dec 2026). If a name differs in the package version Xcode
/// resolves, compare with that sample; the bridge side does not change.
@MainActor
final class GlassesController: ObservableObject {
    /// Delivers one bridge message to the page. Set by the web view.
    var send: ([String: Any]) -> Void = { _ in }

    private let wearables = Wearables.shared
    private var lastState = Bridge.state("unregistered", deviceName: "")
    private var isRegistered = false
    private var deviceIds: [DeviceIdentifier] = []
    private var session: DeviceSession?
    private var camera: Camera?
    private var photoToken: Any? // The listener token; dropping it stops the listener.
    private var pending: (id: String, maxSide: CGFloat, timeout: Task<Void, Never>)?
    private var isStarted = false

    /// Follows registration and the paired glasses, and reports the status to the page on every change.
    func start() {
        guard !isStarted else { return }
        isStarted = true
        Task {
            for await state in wearables.registrationStateStream() {
                isRegistered = state == .registered
                publishState()
            }
        }
        Task {
            for await ids in wearables.devicesStream() {
                deviceIds = ids
                publishState()
            }
        }
    }

    func hello() {
        send(Bridge.hello())
        send(lastState)
    }

    /// Registers with the Meta AI app, or, once registered, asks for the camera permission.
    func connect() {
        Task {
            if !isRegistered {
                try? await wearables.startRegistration()
            } else {
                _ = await ensureCameraPermission()
            }
        }
    }

    /// Takes one photo and sends it to the page, or sends an error with the same id.
    func capture(id: String, purpose: String) {
        guard pending == nil else {
            send(Bridge.error(id: id, code: "busy", message: "Another photo is being taken."))
            return
        }
        let timeout = Task { [weak self] in
            try? await Task.sleep(for: .seconds(15))
            guard !Task.isCancelled else { return }
            self?.finish(with: Bridge.error(id: id, code: "timeout", message: "The glasses did not answer."))
        }
        pending = (id, purpose == "nameplate" ? 1600 : 2560, timeout)
        Task {
            guard await ensureCameraPermission() else {
                return finish(with: Bridge.error(id: id, code: "permission-denied", message: "The glasses' camera is not allowed."))
            }
            guard let stream = await openCamera() else {
                return finish(with: Bridge.error(id: id, code: "not-connected", message: "The glasses are not connected."))
            }
            stream.capturePhoto(format: .jpeg)
            // The photo arrives through photoDataPublisher (see openCamera).
        }
    }

    /// Stops the camera and the session so the glasses rest while the app is in the background.
    func stop() {
        photoToken = nil
        camera = nil
        try? session?.stop()
        session = nil
    }

    private func publishState() {
        let state: [String: Any]
        if !isRegistered {
            state = Bridge.state("unregistered", deviceName: "")
        } else if deviceIds.isEmpty {
            state = Bridge.state("disconnected", deviceName: "")
        } else {
            state = Bridge.state("connected", deviceName: "")
        }
        lastState = state
        send(state)
    }

    private func ensureCameraPermission() async -> Bool {
        if let status = try? await wearables.checkPermissionStatus(.camera), status == .granted { return true }
        guard let status = try? await wearables.requestPermission(.camera) else { return false }
        return status == .granted
    }

    /// Opens (or reuses) a session and a camera stream on the glasses. Nil when no glasses can be reached.
    private func openCamera() async -> MWDATCamera.Stream? {
        if let stream = camera?.stream { return stream }
        do {
            let newSession = try wearables.createSession(deviceSelector: AutoDeviceSelector(wearables: wearables))
            session = newSession
            let states = newSession.stateStream()
            try newSession.start()
            var isReady = false
            for await state in states {
                if state == .started { isReady = true; break }
                if state == .stopped { break }
            }
            guard isReady else { stop(); return nil }
            let config = StreamConfiguration(videoCodec: VideoCodec.raw, resolution: StreamingResolution.medium, frameRate: 24)
            guard let newCamera = try newSession.addCamera(config: config) else { stop(); return nil }
            camera = newCamera
            let stream = newCamera.stream
            photoToken = stream.photoDataPublisher.listen { [weak self] photoData in
                Task { @MainActor in self?.handlePhoto(photoData.data) }
            }
            await stream.start()
            return stream
        } catch {
            stop()
            return nil
        }
    }

    private func handlePhoto(_ data: Data) {
        guard let current = pending else { return } // A photo nobody asked for; the page does not use those yet.
        guard let image = UIImage(data: data), let jpeg = Self.jpeg(image, maxSide: current.maxSide) else {
            return finish(with: Bridge.error(id: current.id, code: "failed", message: "The photo could not be read."))
        }
        finish(with: Bridge.photo(id: current.id, jpeg: jpeg.data, width: jpeg.width, height: jpeg.height))
    }

    private func finish(with message: [String: Any]) {
        pending?.timeout.cancel()
        pending = nil
        send(message)
    }

    /// Scales the photo down and re-encodes it as JPEG, which drops all metadata (the page re-encodes again before upload).
    private static func jpeg(_ image: UIImage, maxSide: CGFloat) -> (data: Data, width: Int, height: Int)? {
        let longest = max(image.size.width, image.size.height)
        let scale = longest > maxSide ? maxSide / longest : 1
        let size = CGSize(width: (image.size.width * scale).rounded(), height: (image.size.height * scale).rounded())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let resized = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        guard let data = resized.jpegData(compressionQuality: 0.85) else { return nil }
        return (data, Int(size.width), Int(size.height))
    }
}
