package expo.modules.skallpush

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.content.ContextCompat
import androidx.core.content.LocusIdCompat
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import org.json.JSONObject

// Draws what push/fetch gave (docs/SPEC_V4.md §4.AB; pano Bildirimler.dc.html bölüm 2–3): who and
// what, with the person's photo; a conversation's messages in one card (MessagingStyle), a post's
// replies in one card; the lock screen shows only what it is and how many (publicVersion); an
// invite and a join request leave the shade when they run out. One card per group: a new one of the
// same group redraws it.
internal object PushDrawer {
  private val CHANNELS = listOf("messages", "friends", "table", "feed", "district", "moderation")
  private const val LINES = "skall_lines"
  private const val MAX_LINES = 6

  fun channelId(channel: String) = "skall_$channel"

  fun idOf(group: String) = group.hashCode()

  // The phone's notification settings: Mesajlar, Arkadaşlık, Masa, Akış, Semt, Moderasyon (names
  // from tr.ts; only a moderator is ever sent anything on the last, docs/SPEC_V4.md §4.AF).
  fun ensureChannels(c: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = c.getSystemService(NotificationManager::class.java) ?: return
    for (ch in CHANNELS) {
      val channel = NotificationChannel(
        channelId(ch),
        PushStore.text(c, "channel_$ch"),
        NotificationManager.IMPORTANCE_HIGH,
      )
      channel.lockscreenVisibility = Notification.VISIBILITY_PRIVATE
      manager.createNotificationChannel(channel)
    }
  }

  // The ids handled: drawn, or not drawn because the app shows that group now or notifications are
  // off. Either way they leave the outbox.
  fun draw(c: Context, res: JSONObject): List<String> {
    val items = res.optJSONArray("items") ?: return emptyList()
    val lock = res.optJSONObject("lock")
    ensureChannels(c)
    val groups = LinkedHashMap<String, MutableList<JSONObject>>()
    for (i in 0 until items.length()) {
      val item = items.getJSONObject(i)
      groups.getOrPut(item.getString("group")) { mutableListOf() }.add(item)
    }
    val manager = NotificationManagerCompat.from(c)
    val photos = HashMap<String, Bitmap?>()
    val done = mutableListOf<String>()
    for ((group, list) in groups) {
      if (group != PushStore.visibleGroup && manager.areNotificationsEnabled()) {
        try {
          manager.notify(idOf(group), build(c, group, list, lock, photos))
        } catch (_: SecurityException) {
          // Notifications were turned off meanwhile.
        } catch (_: Exception) {
          // A malformed item never stops the others.
        }
      }
      list.forEach { done.add(it.getString("id")) }
    }
    // The app, if it is alive, reads those conversations now: they open with the message in.
    if (groups.isNotEmpty()) PushStore.onArrived?.invoke(groups.keys.toList())
    return done
  }

  private fun build(
    c: Context,
    group: String,
    list: List<JSONObject>,
    lock: JSONObject?,
    photos: HashMap<String, Bitmap?>,
  ): Notification {
    val last = list.last()
    val kind = last.getString("kind")
    val channel = last.getString("channel")
    val id = idOf(group)
    val b = NotificationCompat.Builder(c, channelId(channel))
      .setSmallIcon(smallIcon(c, kind))
      .setContentTitle(last.getString("title"))
      .setContentText(last.getString("body"))
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(category(kind))
      .setWhen(time(last.optString("createdAt")))
      .setShowWhen(true)
      .setContentIntent(activity(c, link(last), id * 8))
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setPublicVersion(publicVersion(c, channel, kind, last, lock))
    color(c)?.let { b.setColor(it) }
    last.optJSONObject("person")?.let { photoOf(it, photos) }?.let { b.setLargeIcon(it) }
    if (kind == "masa_daveti" || kind == "katilma_istegi") {
      val left = time(last.optString("expiresAt")) - System.currentTimeMillis()
      if (left > 0) b.setTimeoutAfter(left)
    }
    when {
      kind == "dm" -> {
        messaging(c, b, id, list, photos)
        conversation(c, b, group, last, photos)
      }
      group.startsWith("feed:") -> feedLines(c, b, id, list)
      else -> b.setStyle(NotificationCompat.BigTextStyle().bigText(withContext(last)))
    }
    actions(c, b, last, id)
    return b.build()
  }

  // A conversation: the messages already in the shade, then the new ones, each with its sender.
  private fun messaging(
    c: Context,
    b: NotificationCompat.Builder,
    id: Int,
    list: List<JSONObject>,
    photos: HashMap<String, Bitmap?>,
  ) {
    val me = Person.Builder().setName(PushStore.text(c, "you")).build()
    val style = active(c, id)
      ?.let { NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(it) }
      ?: NotificationCompat.MessagingStyle(me)
    for (item in list) {
      val p = item.optJSONObject("person")
      val sender = Person.Builder()
        .setName(p?.optString("name") ?: item.getString("title"))
        .setKey(item.getString("group"))
      p?.let { photoOf(it, photos) }?.let { sender.setIcon(IconCompat.createWithBitmap(it)) }
      style.addMessage(item.getString("body"), time(item.optString("createdAt")), sender.build())
    }
    b.setStyle(style).setNumber(style.messages.size)
  }

  // A conversation's shortcut (Android 11's "Conversations" in the shade, the launcher's long
  // press): the friend's name and photo, opening the conversation. Long lived, one per
  // conversation, the phone keeps the newest few; all of them go on sign-out (forgetShortcuts).
  private fun conversation(
    c: Context,
    b: NotificationCompat.Builder,
    group: String,
    item: JSONObject,
    photos: HashMap<String, Bitmap?>,
  ) {
    try {
      val p = item.optJSONObject("person")
      val name = p?.optString("name")?.takeIf { it.isNotEmpty() } ?: item.getString("title")
      val photo = p?.let { photoOf(it, photos) }
      val person = Person.Builder().setName(name).setKey(group)
      photo?.let { person.setIcon(IconCompat.createWithBitmap(it)) }
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link(item))).setPackage(c.packageName)
      val shortcut = ShortcutInfoCompat.Builder(c, group)
        .setShortLabel(name)
        .setLongLived(true)
        .setLocusId(LocusIdCompat(group))
        .setPerson(person.build())
        .setIntent(intent)
      photo?.let { shortcut.setIcon(IconCompat.createWithBitmap(it)) }
      ShortcutManagerCompat.pushDynamicShortcut(c, shortcut.build())
      b.setShortcutId(group).setLocusId(LocusIdCompat(group))
    } catch (_: Exception) {
      // A launcher that refuses shortcuts: the card is drawn as before.
    }
  }

  // The account left this phone (sign-out, another account, a key the server no longer knows):
  // its cards leave the shade and its shortcuts the launcher.
  fun forgetAccount(c: Context) {
    NotificationManagerCompat.from(c).cancelAll()
    forgetShortcuts(c)
  }

  // No friend's name or photo stays on the launcher.
  fun forgetShortcuts(c: Context) {
    try {
      val ids = ShortcutManagerCompat.getShortcuts(
        c,
        ShortcutManagerCompat.FLAG_MATCH_DYNAMIC or ShortcutManagerCompat.FLAG_MATCH_CACHED,
      ).map { it.id }
      ShortcutManagerCompat.removeAllDynamicShortcuts(c)
      if (ids.isNotEmpty()) ShortcutManagerCompat.removeLongLivedShortcuts(c, ids)
    } catch (_: Exception) {
      // Nothing to forget.
    }
  }

  // The shortcuts of conversations that are no longer the account's (a friendship ended): `keep`
  // is every conversation the inbox lists.
  fun keepShortcuts(c: Context, keep: List<String>) {
    try {
      val gone = ShortcutManagerCompat.getShortcuts(
        c,
        ShortcutManagerCompat.FLAG_MATCH_DYNAMIC or ShortcutManagerCompat.FLAG_MATCH_CACHED,
      ).map { it.id }.filter { it !in keep }
      if (gone.isNotEmpty()) ShortcutManagerCompat.removeLongLivedShortcuts(c, gone)
    } catch (_: Exception) {
      // Nothing to forget.
    }
  }

  // A post's replies and quotes: "Gönderine 3 yeni yanıt" with a line each, the own post under.
  private fun feedLines(c: Context, b: NotificationCompat.Builder, id: Int, list: List<JSONObject>) {
    val lines = ArrayList(active(c, id)?.extras?.getStringArrayList(LINES) ?: arrayListOf())
    for (item in list) {
      val name = item.optJSONObject("person")?.optString("name").orEmpty()
      lines.add(if (name.isEmpty()) item.getString("body") else "$name: ${item.getString("body")}")
    }
    val last = list.last()
    b.addExtras(Bundle().apply { putStringArrayList(LINES, lines) })
    b.setNumber(lines.size)
    if (lines.size == 1) {
      b.setStyle(NotificationCompat.BigTextStyle().bigText(withContext(last)))
      return
    }
    val title = PushStore.text(c, "feed_replies").replace("{n}", lines.size.toString())
    val style = NotificationCompat.InboxStyle().setBigContentTitle(title)
    lines.takeLast(MAX_LINES).forEach { style.addLine(it) }
    last.optString("context").takeIf { it.isNotEmpty() }?.let { style.setSummaryText(it) }
    b.setContentTitle(title).setContentText(lines.last()).setStyle(style)
  }

  private fun withContext(item: JSONObject): String {
    val context = item.optString("context")
    val body = item.getString("body")
    return if (context.isEmpty()) body else "$body\n\n$context"
  }

  // The lock screen: no name, no content; the channel's summary when push/fetch gave one.
  private fun publicVersion(
    c: Context,
    channel: String,
    kind: String,
    item: JSONObject,
    lock: JSONObject?,
  ): Notification {
    val summary = lock?.optJSONObject(channel) ?: item.optJSONObject("lock")
    val b = NotificationCompat.Builder(c, channelId(channel))
      .setSmallIcon(smallIcon(c, kind))
      .setContentTitle(summary?.optString("title").orEmpty())
      .setContentText(summary?.optString("body").orEmpty())
    color(c)?.let { b.setColor(it) }
    return b.build()
  }

  // The shade's buttons: "Yanıtla" writes from the shade, "Katıl" and "Masayı aç" open the app.
  private fun actions(c: Context, b: NotificationCompat.Builder, item: JSONObject, id: Int) {
    val acts = item.optJSONArray("actions") ?: return
    val ref = item.optString("ref")
    val kind = item.getString("kind")
    for (i in 0 until minOf(acts.length(), 3)) {
      val a = acts.getString(i)
      val label = PushStore.text(c, "action_$a")
      val request = id * 8 + 1 + i
      when (a) {
        "reply" -> {
          val input = RemoteInput.Builder(PushActionReceiver.REPLY_KEY)
            .setLabel(PushStore.text(c, "reply_hint"))
            .build()
          b.addAction(
            NotificationCompat.Action.Builder(0, label, broadcast(c, a, ref, kind, id, request, true))
              .addRemoteInput(input)
              .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
              .setShowsUserInterface(false)
              .setAllowGeneratedReplies(false)
              .build(),
          )
        }
        "join" -> b.addAction(0, label, activity(c, "masa:///push-open?open=notifications", request))
        "open_table" -> b.addAction(0, label, activity(c, "masa:///push-open?open=table", request))
        else -> {
          val action = NotificationCompat.Action.Builder(
            0,
            label,
            broadcast(c, a, ref, kind, id, request, false),
          ).setShowsUserInterface(false)
          if (a == "read") action.setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
          b.addAction(action.build())
        }
      }
    }
  }

  // Where a tap opens: the app's push-open route reads the screen's own params (a DM's friend, a
  // post's feed) and opens the conversation, the post's replies, the table (Mekan) or the bell.
  private fun link(item: JSONObject): String =
    Uri.Builder()
      .scheme("masa")
      .authority("")
      .path("/push-open")
      .appendQueryParameter("open", item.optString("open"))
      .appendQueryParameter("ref", item.optString("ref"))
      .appendQueryParameter("post", item.optString("post"))
      .build()
      .toString()

  private fun activity(c: Context, uri: String, request: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uri))
      .setPackage(c.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      c,
      request,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  private fun broadcast(
    c: Context,
    action: String,
    ref: String,
    kind: String,
    id: Int,
    request: Int,
    mutable: Boolean,
  ): PendingIntent {
    val intent = Intent(c, PushActionReceiver::class.java)
      .setAction("expo.modules.skallpush.$action.$id")
      .putExtra(PushActionReceiver.EXTRA_ACTION, action)
      .putExtra(PushActionReceiver.EXTRA_REF, ref)
      .putExtra(PushActionReceiver.EXTRA_KIND, kind)
      .putExtra(PushActionReceiver.EXTRA_ID, id)
    val mutability =
      if (mutable && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE
      else if (mutable) 0
      else PendingIntent.FLAG_IMMUTABLE
    return PendingIntent.getBroadcast(c, request, intent, PendingIntent.FLAG_UPDATE_CURRENT or mutability)
  }

  private fun active(c: Context, id: Int): Notification? {
    val manager = c.getSystemService(NotificationManager::class.java) ?: return null
    return manager.activeNotifications.firstOrNull { it.id == id }?.notification
  }

  // The status bar icon of the kind (D set, scripts/icon/bildirim; app.config.ts copies them).
  private fun smallIcon(c: Context, kind: String): Int {
    val res = c.resources
    val own = res.getIdentifier("ic_bildirim_$kind", "drawable", c.packageName)
    if (own != 0) return own
    val app = res.getIdentifier("notification_icon", "drawable", c.packageName)
    return if (app != 0) app else android.R.drawable.stat_notify_chat
  }

  private fun color(c: Context): Int? {
    val id = c.resources.getIdentifier("notification_icon_color", "color", c.packageName)
    return if (id != 0) ContextCompat.getColor(c, id) else null
  }

  private fun category(kind: String): String = when (kind) {
    "dm" -> NotificationCompat.CATEGORY_MESSAGE
    "masa_daveti", "katilma_istegi", "istek_kabul" -> NotificationCompat.CATEGORY_EVENT
    else -> NotificationCompat.CATEGORY_SOCIAL
  }

  private fun time(iso: String): Long {
    if (iso.isEmpty() || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return System.currentTimeMillis()
    }
    return try {
      java.time.OffsetDateTime.parse(iso).toInstant().toEpochMilli()
    } catch (_: Exception) {
      System.currentTimeMillis()
    }
  }

  // The person's photo, round; an anonymous join requester has none (the kind's icon only).
  private fun photoOf(person: JSONObject, photos: HashMap<String, Bitmap?>): Bitmap? {
    if (person.optBoolean("anonymous")) return null
    val url = person.optString("photoUrl")
    if (url.isEmpty() || url == "null") return null
    return photos.getOrPut(url) { PushApi.bitmap(url)?.let(::circle) }
  }

  private fun circle(source: Bitmap): Bitmap {
    val size = minOf(source.width, source.height)
    val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    val shader = BitmapShader(source, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    shader.setLocalMatrix(
      android.graphics.Matrix().apply {
        setTranslate(-(source.width - size) / 2f, -(source.height - size) / 2f)
      },
    )
    paint.shader = shader
    Canvas(out).drawCircle(size / 2f, size / 2f, size / 2f, paint)
    return out
  }
}
