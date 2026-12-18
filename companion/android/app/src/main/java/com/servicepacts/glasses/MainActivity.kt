package com.servicepacts.glasses

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.meta.wearable.dat.core.Wearables
import org.json.JSONObject

/**
 * Hosts the Field Reports web app and bridges the glasses to it. Sign-in, drafts and saving all stay in the web app. Only pages on the
 * Service Pacts origin get the `ServicePactsCompanion` port; other links open in the phone's browser.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var glasses: GlassesController
    private val origin: Uri by lazy { Uri.parse(BuildConfig.WEB_URL) }
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingWebPermission: PermissionRequest? = null

    private val cameraPermission = registerForActivityResult(Wearables.RequestPermissionContract()) { result -> glasses.onPermissionResult(result) }

    private val phonePermissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
        val request = pendingWebPermission ?: return@registerForActivityResult
        pendingWebPermission = null
        val allowed = request.resources.filter { resource ->
            when (resource) {
                PermissionRequest.RESOURCE_AUDIO_CAPTURE -> granted[Manifest.permission.RECORD_AUDIO] != false
                PermissionRequest.RESOURCE_VIDEO_CAPTURE -> granted[Manifest.permission.CAMERA] != false
                else -> false
            }
        }
        if (allowed.isEmpty()) request.deny() else request.grant(allowed.toTypedArray())
    }

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        fileCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)
        glasses = GlassesController(this, ::sendToPage) { cameraPermission }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (isOurs(request.url)) return false
                startActivity(Intent(Intent.ACTION_VIEW, request.url))
                return true
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                if (!isOurs(request.origin)) return request.deny()
                pendingWebPermission = request
                phonePermissions.launch(arrayOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA, Manifest.permission.BLUETOOTH_CONNECT))
            }

            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                pickFiles.launch(params.createIntent())
                return true
            }
        }

        // The page posts JSON strings to `ServicePactsCompanion.postMessage`; only the Service Pacts origin gets the object.
        check(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { "Update Android System WebView" }
        WebViewCompat.addWebMessageListener(webView, "ServicePactsCompanion", setOf(originRule())) { _, message, sourceOrigin, isMainFrame, _ ->
            if (!isMainFrame || !isOurs(sourceOrigin)) return@addWebMessageListener
            when (val request = Bridge.parse(message.data ?: return@addWebMessageListener)) {
                Bridge.Request.Hello -> glasses.hello()
                Bridge.Request.Connect -> glasses.connect()
                is Bridge.Request.Capture -> glasses.capture(request.id, request.purpose)
                null -> Unit
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        })

        glasses.start()
        handleMetaCallback(intent)
        if (savedInstanceState == null) webView.loadUrl(BuildConfig.WEB_URL) else webView.restoreState(savedInstanceState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleMetaCallback(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onStop() {
        super.onStop()
        glasses.stop()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    /** The Meta AI app returns here (servicepactsglasses://...) to finish registration. */
    private fun handleMetaCallback(intent: Intent?) {
        if (intent?.data?.scheme != "servicepactsglasses") return
        Wearables.handleIntent(intent) { request -> request.continueRegistration(this) }
    }

    /** Hands one message to the page as an `sp-companion` event. JSONObject.quote makes it a safe JS string literal. */
    private fun sendToPage(message: JSONObject) {
        val script = "window.dispatchEvent(new CustomEvent('sp-companion',{detail:${JSONObject.quote(message.toString())}}));"
        runOnUiThread { webView.evaluateJavascript(script, null) }
    }

    private fun originRule(): String = "${origin.scheme}://${origin.host}" + if (origin.port != -1) ":${origin.port}" else ""

    private fun isOurs(url: Uri?): Boolean = url != null && url.scheme == origin.scheme && url.host == origin.host && url.port == origin.port
}
