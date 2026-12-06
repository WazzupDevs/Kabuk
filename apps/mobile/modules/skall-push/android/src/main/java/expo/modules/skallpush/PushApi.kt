package expo.modules.skallpush

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

// The `push` Edge Function, called with the device key (no session: the app may be closed). A key
// the server no longer knows (signed out, another account, replaced) answers 401 and is forgotten.
internal object PushApi {
  fun call(c: Context, body: JSONObject): JSONObject? {
    val url = PushStore.url(c) ?: return null
    val key = PushStore.key(c) ?: return null
    body.put("deviceKey", key)
    val conn = URL(url).openConnection() as HttpURLConnection
    return try {
      conn.requestMethod = "POST"
      conn.connectTimeout = 8000
      conn.readTimeout = 10000
      conn.doOutput = true
      conn.setRequestProperty("content-type", "application/json")
      conn.setRequestProperty("apikey", PushStore.apiKey(c) ?: "")
      conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
      val code = conn.responseCode
      if (code == 401) {
        PushStore.setKey(c, null)
        PushDrawer.forgetAccount(c)
        return null
      }
      if (code !in 200..299) return null
      JSONObject(conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() })
    } catch (_: Exception) {
      null
    } finally {
      conn.disconnect()
    }
  }

  // A profile photo (a signed URL from push/fetch), small: it is drawn at 48 dp at most.
  fun bitmap(url: String): Bitmap? {
    val conn = URL(url).openConnection() as HttpURLConnection
    return try {
      conn.connectTimeout = 5000
      conn.readTimeout = 8000
      if (conn.responseCode !in 200..299) return null
      val bytes = conn.inputStream.use { it.readBytes() }
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
      var sample = 1
      while (bounds.outWidth / (sample * 2) >= 192 && bounds.outHeight / (sample * 2) >= 192) {
        sample *= 2
      }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply {
        inSampleSize = sample
      })
    } catch (_: Exception) {
      null
    } finally {
      conn.disconnect()
    }
  }
}
