package expo.modules.skallpush

import android.content.Context
import org.json.JSONObject

// What the phone's notification code needs while the app is closed (docs/SPEC_V4.md §4.AB): the
// device key account/register-push gave (format 2), where the push function is, the project's
// publishable key, and the texts the app gives it (tr.ts → pushNative: channel names, buttons). In
// the app's private storage; android:allowBackup is false (app.json), so it never leaves the phone.
internal object PushStore {
  private const val FILE = "skall_push"

  // The notification group the app shows right now (an open conversation): its notifications are
  // taken off the outbox but not drawn. Only while this process lives.
  @Volatile var visibleGroup: String? = null

  // The groups a fetch just brought, to the app while its process lives (SkallPushModule).
  @Volatile var onArrived: ((List<String>) -> Unit)? = null

  private fun prefs(c: Context) = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun configure(c: Context, url: String, apiKey: String, texts: Map<String, String>) {
    prefs(c).edit()
      .putString("url", url)
      .putString("apiKey", apiKey)
      .putString("texts", JSONObject(texts).toString())
      .apply()
  }

  fun setKey(c: Context, key: String?) {
    prefs(c).edit().putString("key", key).apply()
  }

  fun key(c: Context): String? = prefs(c).getString("key", null)
  fun url(c: Context): String? = prefs(c).getString("url", null)
  fun apiKey(c: Context): String? = prefs(c).getString("apiKey", null)

  fun text(c: Context, name: String): String {
    val raw = prefs(c).getString("texts", null) ?: return name
    return try {
      JSONObject(raw).optString(name, name)
    } catch (_: Exception) {
      name
    }
  }
}
