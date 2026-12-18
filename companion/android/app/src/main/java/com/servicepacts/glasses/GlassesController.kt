package com.servicepacts.glasses

import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.lifecycle.lifecycleScope
import com.meta.wearable.dat.camera.Camera
import com.meta.wearable.dat.camera.addCamera
import com.meta.wearable.dat.camera.types.CaptureError
import com.meta.wearable.dat.camera.types.PhotoData
import com.meta.wearable.dat.camera.types.StreamConfiguration
import com.meta.wearable.dat.camera.types.StreamState
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.selectors.AutoDeviceSelector
import com.meta.wearable.dat.core.session.DeviceSession
import com.meta.wearable.dat.core.session.DeviceSessionState
import com.meta.wearable.dat.core.types.DatResult
import com.meta.wearable.dat.core.types.LinkState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionError
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.RegistrationState
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject

/**
 * The glasses side of the app: Meta AI registration, the glasses' status, and one photo from the glasses' camera when the page asks.
 * Built on Meta's Wearables Device Access Toolkit 1.2.0 (camera stream with in-stream photo, which is publishable). The session is
 * kept open between photos and stopped when the app goes to the background.
 *
 * @param send delivers one bridge message to the page.
 * @param askCameraPermission launches Meta AI's permission screen for the glasses' camera.
 */
class GlassesController(
    private val activity: ComponentActivity,
    private val send: (JSONObject) -> Unit,
    private val askCameraPermission: () -> ActivityResultLauncher<Permission>,
) {
    private val lock = Mutex()
    private var session: DeviceSession? = null
    private var camera: Camera? = null
    private var isCapturing = false
    private var lastState = Bridge.state("unregistered", "")
    private var pendingPermission: CompletableDeferred<Boolean>? = null

    /** Starts the toolkit and reports the glasses' status to the page on every change. */
    @OptIn(ExperimentalCoroutinesApi::class)
    fun start() {
        Wearables.initialize(activity)
        val linked = Wearables.devices.flatMapLatest { ids ->
            val flows = ids.mapNotNull { Wearables.devicesMetadata[it] }
            if (flows.isEmpty()) flowOf(emptyList()) else combine(flows) { it.toList() }
        }
        activity.lifecycleScope.launch {
            combine(Wearables.registrationState, linked) { registration, devices ->
                val connected = devices.firstOrNull { it.linkState == LinkState.CONNECTED }
                when {
                    registration != RegistrationState.REGISTERED -> Bridge.state("unregistered", "")
                    connected != null -> Bridge.state("connected", connected.name)
                    else -> Bridge.state("disconnected", devices.firstOrNull()?.name.orEmpty())
                }
            }.map { it.toString() }.distinctUntilChanged().collect { json ->
                lastState = JSONObject(json)
                send(lastState)
            }
        }
    }

    /** Answers the page's hello with who we are and the current status. */
    fun hello() {
        send(Bridge.hello())
        send(lastState)
    }

    /** Registers with the Meta AI app, or, once registered, asks for the camera permission. */
    fun connect() {
        if (Wearables.registrationState.value != RegistrationState.REGISTERED) {
            Wearables.startRegistration(activity)
            return
        }
        activity.lifecycleScope.launch { ensureCameraPermission() }
    }

    /** Called by the activity with the result of Meta AI's permission screen. */
    fun onPermissionResult(result: DatResult<PermissionStatus, PermissionError>) {
        pendingPermission?.complete(result.getOrNull() == PermissionStatus.Granted)
        pendingPermission = null
    }

    /** Takes one photo and sends it to the page, or sends an error with the same id. */
    fun capture(id: String, purpose: String) {
        if (isCapturing) {
            send(Bridge.error(id, "busy", "Another photo is being taken."))
            return
        }
        isCapturing = true
        activity.lifecycleScope.launch {
            try {
                if (!ensureCameraPermission()) {
                    send(Bridge.error(id, "permission-denied", "The glasses' camera is not allowed."))
                    return@launch
                }
                val stream = lock.withLock { openCamera() }?.stream
                if (stream == null) {
                    send(Bridge.error(id, "not-connected", "The glasses are not connected."))
                    return@launch
                }
                val result = withTimeoutOrNull(15_000) { stream.capturePhoto() }
                if (result == null) {
                    send(Bridge.error(id, "timeout", "The glasses did not answer."))
                    return@launch
                }
                result.fold(
                    { photo -> sendPhoto(id, photo, if (purpose == "nameplate") 1600 else 2560) },
                    { error, _ -> send(Bridge.error(id, captureCode(error), error.toString())) },
                )
            } catch (err: Exception) {
                send(Bridge.error(id, "failed", err.message ?: "The photo could not be taken."))
            } finally {
                isCapturing = false
            }
        }
    }

    /** Stops the camera and the session, so the glasses rest while the app is in the background. */
    fun stop() {
        camera?.close()
        camera = null
        session?.stop()
        session = null
    }

    private suspend fun ensureCameraPermission(): Boolean {
        val status = Wearables.checkPermissionStatus(Permission.CAMERA).getOrNull()
        if (status == PermissionStatus.Granted) return true
        val waiting = CompletableDeferred<Boolean>()
        pendingPermission = waiting
        askCameraPermission().launch(Permission.CAMERA)
        return withTimeoutOrNull(120_000) { waiting.await() } ?: false
    }

    /** Opens (or reuses) a session on the glasses and a camera stream on it. Null when no glasses can be reached. */
    private suspend fun openCamera(): Camera? {
        camera?.let { current ->
            val state = current.stream.state.value
            if (state == StreamState.STARTED || state == StreamState.STREAMING) return current
            stop()
        }
        val newSession = Wearables.createSession(AutoDeviceSelector()).getOrNull() ?: return null
        session = newSession
        newSession.start()
        val started = withTimeoutOrNull(15_000) { newSession.state.first { it == DeviceSessionState.STARTED || it == DeviceSessionState.STOPPED } }
        if (started != DeviceSessionState.STARTED) {
            stop()
            return null
        }
        // Default configuration: video only. The toolkit's audio stream is not allowed in published apps.
        val newCamera = newSession.addCamera(StreamConfiguration()).getOrNull() ?: run { stop(); return null }
        camera = newCamera
        if (newCamera.stream.start().isFailure) {
            stop()
            return null
        }
        val streaming = withTimeoutOrNull(10_000) { newCamera.stream.state.first { it == StreamState.STREAMING || it == StreamState.CLOSED || it == StreamState.STOPPED } }
        if (streaming != StreamState.STREAMING) {
            stop()
            return null
        }
        return newCamera
    }

    private fun sendPhoto(id: String, photo: PhotoData, maxSide: Int) {
        val bitmap = when (photo) {
            is PhotoData.Bitmap -> photo.bitmap
            is PhotoData.HEIC -> ImageDecoder.decodeBitmap(ImageDecoder.createSource(photo.data))
            else -> null
        } ?: return send(Bridge.error(id, "failed", "Unknown photo format."))
        val scaled = scaleDown(bitmap, maxSide)
        val bytes = ByteArrayOutputStream().use { out ->
            // Re-encoding writes no location or other metadata; the page re-encodes again before upload.
            scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
            out.toByteArray()
        }
        send(Bridge.photo(id, Base64.encodeToString(bytes, Base64.NO_WRAP), scaled.width, scaled.height))
    }

    private fun scaleDown(bitmap: Bitmap, maxSide: Int): Bitmap {
        val longest = maxOf(bitmap.width, bitmap.height)
        if (longest <= maxSide) return bitmap
        val ratio = maxSide.toFloat() / longest
        return Bitmap.createScaledBitmap(bitmap, (bitmap.width * ratio).toInt(), (bitmap.height * ratio).toInt(), true)
    }

    private fun captureCode(error: CaptureError): String = when (error) {
        is CaptureError.CaptureInProgress -> "busy"
        is CaptureError.DeviceDisconnected -> "not-connected"
        is CaptureError.NotStreaming -> "not-connected"
        else -> "failed"
    }
}
