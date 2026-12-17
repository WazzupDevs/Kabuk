package expo.modules.skallglass

import android.app.Activity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.metrics.performance.FrameData
import androidx.metrics.performance.FrameDataApi24
import androidx.metrics.performance.FrameDataApi31
import androidx.metrics.performance.JankStats
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

// The screen's own frames, counted by the system's frame timing (androidx JankStats): how many
// came, how many were late, and the longest. It follows the screen's rate (60, 90, 120 Hz), which
// a count of gaps between callbacks cannot. Test builds only turn it on (Kare sayacı).
object JankMeter {
  private var stats: JankStats? = null
  private val frames = AtomicInteger(0)
  private val late = AtomicInteger(0)
  // Frames that missed the screen's own deadline (one budget: 8.3 ms at 120 Hz); `late` is the
  // library's jank, twice the budget.
  private val missed = AtomicInteger(0)
  @Volatile private var budgetNanos = 0L
  private val worstNanos = AtomicLong(0)

  // The listener may be called off the main thread, and its FrameData is reused: only numbers are
  // taken from it.
  private val listener =
    JankStats.OnFrameListener { frame: FrameData ->
      frames.incrementAndGet()
      if (frame.isJank) late.incrementAndGet()
      // Android 12 and later say by how much the frame overran its deadline; before, the frame's
      // work against the screen's budget.
      val over =
        when (frame) {
          is FrameDataApi31 -> frame.frameOverrunNanos > 0
          is FrameDataApi24 -> budgetNanos > 0 && frame.frameDurationCpuNanos > budgetNanos
          else -> budgetNanos > 0 && frame.frameDurationUiNanos > budgetNanos
        }
      if (over) missed.incrementAndGet()
      // The whole frame's work where the system gives it (Android 7 and later), else the UI thread's.
      val nanos = if (frame is FrameDataApi24) frame.frameDurationCpuNanos else frame.frameDurationUiNanos
      while (true) {
        val seen = worstNanos.get()
        if (nanos <= seen || worstNanos.compareAndSet(seen, nanos)) break
      }
    }

  // On the main thread.
  fun start(activity: Activity) {
    reset()
    val hz = activity.window.decorView.display?.refreshRate ?: 0f
    budgetNanos = if (hz > 0f) (1_000_000_000.0 / hz).toLong() else 0L
    val running = stats
    if (running != null) {
      running.isTrackingEnabled = true
      return
    }
    stats = JankStats.createAndTrack(activity.window, listener)
  }

  // On the main thread.
  fun stop() {
    stats?.isTrackingEnabled = false
  }

  fun reset() {
    frames.set(0)
    late.set(0)
    missed.set(0)
    worstNanos.set(0)
    synchronized(who) { who.clear() }
  }

  // Çizdireni bul: before each draw of the window, the deepest views asked to draw again are
  // counted by what they are (class, size, the nearest testID above). A view that only moved or
  // faded (a property, no drawing again) shows as its parent. It walks the whole window each
  // frame, so the counter's own numbers are a little worse while it is on.
  private class Seen(var count: Int, var x: Int, var y: Int)

  private val who = HashMap<String, Seen>()
  private var watched: View? = null
  private var testId = 0
  private val place = IntArray(2)
  private val look =
    ViewTreeObserver.OnPreDrawListener {
      watched?.let { root -> synchronized(who) { walk(root) } }
      true
    }

  // On the main thread.
  fun watch(activity: Activity, on: Boolean) {
    watched?.viewTreeObserver?.takeIf { it.isAlive }?.removeOnPreDrawListener(look)
    watched = null
    if (!on) return
    val root = activity.window.decorView
    testId = root.resources.getIdentifier("react_test_id", "id", activity.packageName)
    watched = root
    root.viewTreeObserver.addOnPreDrawListener(look)
  }

  // True when this view or one under it was counted.
  private fun walk(view: View): Boolean {
    if (!view.isDirty || view.visibility != View.VISIBLE) return false
    var under = false
    if (view is ViewGroup) {
      for (i in 0 until view.childCount) if (walk(view.getChildAt(i))) under = true
    }
    if (!under) note(view)
    return true
  }

  private fun note(view: View) {
    val d = view.resources.displayMetrics.density
    var name: String? = null
    var up: View? = view
    var steps = 0
    while (up != null && name == null && steps < 12) {
      name = (if (testId != 0) up.getTag(testId) as? String else null)
      up = up.parent as? View
      steps += 1
    }
    val key =
      "${view.javaClass.simpleName} ${(view.width / d).toInt()}×${(view.height / d).toInt()}" +
        (if (name != null) " [$name${if (steps > 1) " +${steps - 1}" else ""}]" else "")
    view.getLocationInWindow(place)
    val seen = who[key]
    if (seen != null) {
      seen.count += 1
      seen.x = place[0]
      seen.y = place[1]
    } else if (who.size < 300) {
      who[key] = Seen(1, place[0], place[1])
    }
  }

  private fun top(activity: Activity?): List<String> {
    val d = activity?.resources?.displayMetrics?.density ?: 1f
    return synchronized(who) {
      who.entries
        .sortedByDescending { it.value.count }
        .take(4)
        .map { "${it.value.count}× ${it.key} @${(it.value.x / d).toInt()},${(it.value.y / d).toInt()}" }
    }
  }

  fun read(activity: Activity?): Map<String, Any> =
    mapOf(
      "frames" to frames.get(),
      "late" to late.get(),
      "missed" to missed.get(),
      "worstMs" to worstNanos.get() / 1_000_000.0,
      "hz" to (activity?.window?.decorView?.display?.refreshRate?.toDouble() ?: 0.0),
      "who" to top(activity),
    )
}
