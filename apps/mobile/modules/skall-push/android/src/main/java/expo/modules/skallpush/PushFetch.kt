package expo.modules.skallpush

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

// push/fetch → draw → push/ack. One at a time: two messages arriving together fetch once each,
// the second finds what the first already took off the outbox gone.
internal object PushFetch {
  private val lock = Any()

  fun run(c: Context) {
    synchronized(lock) {
      val res = PushApi.call(c, JSONObject().put("action", "fetch")) ?: return
      val done = PushDrawer.draw(c, res)
      if (done.isEmpty()) return
      PushApi.call(c, JSONObject().put("action", "ack").put("ids", JSONArray(done)))
    }
  }
}
