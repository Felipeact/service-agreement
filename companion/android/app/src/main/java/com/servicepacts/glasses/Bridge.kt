package com.servicepacts.glasses

import org.json.JSONObject

/**
 * The messages of the companion bridge, version 1 (docs/companion/bridge.md). The page validates everything it receives; this side
 * only reads the three requests the page sends and builds the four replies.
 */
object Bridge {
    const val VERSION = 1

    /** A request from the page. */
    sealed interface Request {
        data object Hello : Request
        data object Connect : Request
        data class Capture(val id: String, val purpose: String) : Request
    }

    private val ID = Regex("^[A-Za-z0-9-]{1,64}$")

    /** Reads one request from the page, or null for anything this version does not know. */
    fun parse(json: String): Request? {
        val message = runCatching { JSONObject(json) }.getOrNull() ?: return null
        if (message.optInt("v") != VERSION) return null
        return when (message.optString("type")) {
            "hello" -> Request.Hello
            "connect" -> Request.Connect
            "capture" -> {
                val id = message.optString("id")
                val purpose = message.optString("purpose")
                if (!ID.matches(id) || purpose !in setOf("photo", "nameplate")) null else Request.Capture(id, purpose)
            }
            else -> null
        }
    }

    private fun message(type: String) = JSONObject().put("v", VERSION).put("type", type)

    fun hello(): JSONObject = message("hello").put("platform", "android").put("app", "Service Pacts Glasses").put("version", VERSION)

    /** `glasses` is connected, disconnected or unregistered. */
    fun state(glasses: String, deviceName: String): JSONObject = message("state").put("glasses", glasses).put("deviceName", deviceName)

    fun photo(id: String?, base64Jpeg: String, width: Int, height: Int): JSONObject =
        message("photo").put("id", id ?: JSONObject.NULL).put("mime", "image/jpeg").put("data", base64Jpeg).put("width", width).put("height", height)

    /** `code` is not-connected, permission-denied, busy, timeout or failed. */
    fun error(id: String?, code: String, text: String): JSONObject = message("error").put("id", id ?: JSONObject.NULL).put("code", code).put("message", text.take(200))
}
