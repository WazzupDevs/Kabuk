package expo.modules.skallpush

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import java.util.UUID
import org.json.JSONObject

// The shade's buttons, through the app's own paths on the server (push/reply, read, respond): a
// message answered or read, an invite declined, a friend request answered. A decline reaches nobody
// (rule 5). Done: the notification goes. Failed: it is drawn again as it was (Android's spinner
// stops), the person can open the app.
class PushActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val c = context.applicationContext
    val pending = goAsync()
    Thread {
      try {
        handle(c, intent)
      } finally {
        pending.finish()
      }
    }.start()
  }

  private fun handle(c: Context, intent: Intent) {
    val action = intent.getStringExtra(EXTRA_ACTION) ?: return
    val ref = intent.getStringExtra(EXTRA_REF) ?: return
    val kind = intent.getStringExtra(EXTRA_KIND) ?: ""
    val id = intent.getIntExtra(EXTRA_ID, 0)
    val body: JSONObject = when (action) {
      "reply" -> {
        val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(REPLY_KEY)
          ?.toString()?.trim().orEmpty()
        if (text.isEmpty()) return redraw(c, id)
        if (kind == "dm") {
          JSONObject().put("action", "reply").put("threadId", ref).put("body", text)
        } else {
          JSONObject().put("action", "reply").put("postId", ref).put("body", text)
            .put("clientId", UUID.randomUUID().toString())
        }
      }
      "read" -> JSONObject().put("action", "read").put("threadId", ref)
      "decline" -> JSONObject().put("action", "respond").put("inviteId", ref).put("accept", false)
      "accept", "reject" ->
        JSONObject().put("action", "respond").put("requestId", ref).put("accept", action == "accept")
      else -> return
    }
    if (PushApi.call(c, body) != null) {
      NotificationManagerCompat.from(c).cancel(id)
    } else {
      redraw(c, id)
    }
  }

  private fun redraw(c: Context, id: Int) {
    val manager = c.getSystemService(NotificationManager::class.java) ?: return
    val shown = manager.activeNotifications.firstOrNull { it.id == id } ?: return
    try {
      manager.notify(id, shown.notification)
    } catch (_: SecurityException) {
      // Notifications were turned off meanwhile.
    }
  }

  companion object {
    const val EXTRA_ACTION = "skall_action"
    const val EXTRA_REF = "skall_ref"
    const val EXTRA_KIND = "skall_kind"
    const val EXTRA_ID = "skall_id"
    const val REPLY_KEY = "skall_reply"
  }
}
