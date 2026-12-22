package expo.modules.skallwidget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.File
import java.util.Calendar

// What the app gave the widget: a picture for each pose, the hours they stand from, the words a
// screen reader says. In the app's private storage; gone when the account signs out (clear).
object KankiStore {
  // `ground`: the card's drawable (day, evening, night).
  data class Hour(val from: Int, val pose: String, val ground: String)

  private const val PREFS = "skall.widget"
  private const val KEY = "key"
  private const val HOURS = "hours"
  private const val LABEL = "label."

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun dir(context: Context) = File(context.filesDir, "skall-widget")

  // Raised by each clear: a save drawn for the account before it (still in the module's queue, or
  // waiting for the lock) writes nothing.
  @Volatile
  var generation = 0
    private set

  fun key(context: Context): String? = prefs(context).getString(KEY, null)

  // The key is written last: pictures cut short by a crash are made again. False when the account
  // they were drawn for is gone.
  @Synchronized
  fun save(
    context: Context,
    drawnIn: Int,
    key: String,
    pictures: Map<String, ByteArray>,
    hours: String,
    labels: Map<String, String>,
  ): Boolean {
    if (drawnIn != generation) return false
    wipe(context)
    val dir = dir(context).apply { mkdirs() }
    pictures.forEach { (pose, png) -> File(dir, "$pose.png").writeBytes(png) }
    val edit = prefs(context).edit().putString(HOURS, hours).putString(KEY, key)
    labels.forEach { (pose, label) -> edit.putString(LABEL + pose, label) }
    edit.commit()
    return true
  }

  // Whatever is there goes, pictures without a key too.
  @Synchronized
  fun clear(context: Context) {
    generation++
    wipe(context)
  }

  private fun wipe(context: Context) {
    prefs(context).edit().clear().commit()
    dir(context).deleteRecursively()
  }

  // "0:ready:night,2:sleep:day,…", in the day's order (features/capsule/homePoses.ts → hoursText).
  fun hours(context: Context): List<Hour> =
    prefs(context).getString(HOURS, null).orEmpty().split(',').mapNotNull { part ->
      val (from, pose, ground) = part.split(':').takeIf { it.size == 3 } ?: return@mapNotNull null
      from.toIntOrNull()?.let { Hour(it, pose, ground) }
    }

  // What stands now, by the phone's own clock; null with nothing given.
  fun now(context: Context): Hour? {
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val all = hours(context)
    return all.lastOrNull { it.from <= hour } ?: all.lastOrNull()
  }

  // When the next one starts: today, or the first one tomorrow.
  fun next(context: Context): Long? {
    val all = hours(context)
    if (all.isEmpty()) return null
    val at = Calendar.getInstance()
    val later = all.firstOrNull { it.from > at.get(Calendar.HOUR_OF_DAY) }
    if (later == null) at.add(Calendar.DAY_OF_YEAR, 1)
    at.set(Calendar.HOUR_OF_DAY, (later ?: all.first()).from)
    at.set(Calendar.MINUTE, 0)
    at.set(Calendar.SECOND, 0)
    at.set(Calendar.MILLISECOND, 0)
    return at.timeInMillis
  }

  fun picture(context: Context, pose: String): Bitmap? =
    File(dir(context), "$pose.png").takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path) }

  fun label(context: Context, pose: String): String? = prefs(context).getString(LABEL + pose, null)
}
