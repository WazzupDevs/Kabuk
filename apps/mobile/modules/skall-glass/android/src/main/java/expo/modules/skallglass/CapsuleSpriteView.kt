package expo.modules.skallglass

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.RenderNode
import android.os.Build
import android.view.Choreographer
import android.view.View
import android.view.ViewOutlineProvider
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.tan

// The native player (components/capsulePlayer/NativeFx.tsx; docs/decisions/kapsul-hareket-yontemi.md
// → Stres testi): a moving drawing (a capsule, a set balloon's ornament) drawn by the platform's
// own layers. Each picture (made once by the app, given here as its pixels) is a bitmap shared by every
// capsule; each moving layer is a RenderNode recorded once, and a frame only sets its matrix and
// alpha (no recording again, nothing made); the render thread draws the bitmaps it already holds.
// One clock (Choreographer) for every capsule on the screen; a capsule off the screen is skipped.
object SpriteBitmaps {
  // A picture cut to what it draws (its pixels with any alpha): `l, t` where the cut stands in the
  // whole picture of `w × h`; null cut when it draws nothing.
  class Sprite(val cut: Bitmap?, val l: Int, val t: Int, val w: Int, val h: Int)

  val map = ConcurrentHashMap<String, Sprite>()
  // Runs of still pictures made one (`merge`), by what they are made of.
  val merged = ConcurrentHashMap<String, Sprite>()

  // Cutting runs on one thread of its own; `settled` waits for what was given before it.
  private val worker = Executors.newSingleThreadExecutor()

  // A picture's pixels (RGBA, premultiplied, as Skia reads them; the platform's own order), copied
  // at once (the buffer is the app's for this call only), cut off the calling thread.
  fun putPixels(key: String, w: Int, h: Int, pixels: ByteBuffer) {
    if (map.containsKey(key) || w <= 0 || h <= 0 || pixels.capacity() < w * h * 4) return
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    pixels.rewind()
    bitmap.copyPixelsFromBuffer(pixels)
    worker.execute {
      map.putIfAbsent(key, trimmed(bitmap))
      main.post(::wake)
    }
  }

  // Views whose pictures were not all here when they drew: drawn again when more arrive.
  private val main = android.os.Handler(android.os.Looper.getMainLooper())
  private val waiting = java.util.WeakHashMap<CapsuleSpriteView, Boolean>()

  fun wait(view: CapsuleSpriteView) {
    waiting[view] = true
  }

  private fun wake() {
    if (waiting.isEmpty()) return
    val views = waiting.keys.toList()
    waiting.clear()
    for (v in views) v.invalidate()
  }

  fun settled() {
    worker.submit {}.get()
  }

  // Pictures no drawing on the screen uses any more (a view already showing one keeps it).
  fun drop(keys: List<String>) {
    for (key in keys) map.remove(key)
    merged.clear()
  }

  fun trimmed(bitmap: Bitmap): Sprite {
    val w = bitmap.width
    val h = bitmap.height
    val px = IntArray(w * h)
    bitmap.getPixels(px, 0, w, 0, 0, w, h)
    var l = w
    var t = h
    var r = -1
    var b = -1
    for (y in 0 until h) {
      val row = y * w
      for (x in 0 until w) {
        if ((px[row + x] ushr 24) != 0) {
          if (x < l) l = x
          if (x > r) r = x
          if (y < t) t = y
          if (y > b) b = y
        }
      }
    }
    if (r < 0) return Sprite(null, 0, 0, w, h)
    val cut = if (l == 0 && t == 0 && r == w - 1 && b == h - 1) bitmap
      else Bitmap.createBitmap(bitmap, l, t, r - l + 1, b - t + 1)
    cut.prepareToDraw()
    return Sprite(cut, l, t, w, h)
  }
}

// A scene's text read once, whatever number of views show it (every face of the same look).
object SpriteScenes {
  private val cache = object : android.util.LruCache<String, JSONArray>(96) {}

  fun of(json: String): JSONArray {
    cache.get(json)?.let { return it }
    val nodes = JSONObject(json).getJSONArray("nodes")
    cache.put(json, nodes)
    return nodes
  }
}

private class Curve(val input: FloatArray, val output: FloatArray) {
  fun at(t: Float): Float {
    val n = input.size
    if (n == 0) return 0f
    if (t <= input[0]) return output[0]
    if (t >= input[n - 1]) return output[n - 1]
    var lo = 0
    var hi = n - 1
    while (hi - lo > 1) {
      val mid = (lo + hi) ushr 1
      if (input[mid] <= t) lo = mid else hi = mid
    }
    val a = input[lo]
    val b = input[hi]
    val f = if (b > a) (t - a) / (b - a) else 0f
    return output[lo] + (output[hi] - output[lo]) * f
  }

  companion object {
    fun of(o: JSONObject, name: String): Curve? {
      val c = o.optJSONObject(name) ?: return null
      val i = c.getJSONArray("input")
      val v = c.getJSONArray("output")
      return Curve(
        FloatArray(i.length()) { i.getDouble(it).toFloat() },
        FloatArray(v.length()) { v.getDouble(it).toFloat() },
      )
    }
  }
}

// theme/capsuleSkia.ts → wholeMove and moveMatrixAt, in pixels.
private class Move(o: JSONObject, private val d: Float) {
  val ms = o.getDouble("ms").toFloat()
  private val ox = o.getDouble("ox").toFloat()
  private val oy = o.getDouble("oy").toFloat()
  private val tx = Curve.of(o, "tx")
  private val ty = Curve.of(o, "ty")
  private val rotate = Curve.of(o, "rotate")
  private val scale = Curve.of(o, "scale")
  private val sx = Curve.of(o, "sx")
  private val sy = Curve.of(o, "sy")
  private val skewX = Curve.of(o, "skewX")
  private val opacity = Curve.of(o, "opacity")

  // The move at `t` on two nodes (a node's own transform is a translate, a turn and a scale; a
  // skew is not one of them): the 2 × 2 part split as turn · scale · turn (its SVD), the outer
  // node translating, turning and scaling, the inner one turning.
  fun apply(t: Float, outer: RenderNode, inner: RenderNode) {
    var a = 1f
    var b = 0f
    var c = 0f
    var dd = 1f
    val e = ox + (tx?.at(t) ?: 0f)
    val f = oy + (ty?.at(t) ?: 0f)
    fun by(a2: Float, b2: Float, c2: Float, d2: Float) {
      val na = a * a2 + c * b2
      val nb = b * a2 + dd * b2
      val nc = a * c2 + c * d2
      val nd = b * c2 + dd * d2
      a = na; b = nb; c = nc; dd = nd
    }
    rotate?.let { val r = it.at(t); by(cos(r), sin(r), -sin(r), cos(r)) }
    scale?.let { val s = it.at(t); by(s, 0f, 0f, s) }
    sx?.let { by(it.at(t), 0f, 0f, 1f) }
    sy?.let { by(1f, 0f, 0f, it.at(t)) }
    skewX?.let { by(1f, 0f, tan(it.at(t)), 1f) }
    val px = e - a * ox - c * oy
    val py = f - b * ox - dd * oy
    // x' = a·x + c·y, y' = b·x + d·y.
    val ee = (a + dd) / 2
    val ff = (a - dd) / 2
    val gg = (b + c) / 2
    val hh = (b - c) / 2
    val q = hypot(ee, hh)
    val r = hypot(ff, gg)
    val a1 = atan2(gg, ff)
    val a2 = atan2(hh, ee)
    outer.setTranslationX(px * d)
    outer.setTranslationY(py * d)
    outer.setRotationZ(Math.toDegrees(((a2 + a1) / 2).toDouble()).toFloat())
    outer.setScaleX(q + r)
    outer.setScaleY(q - r)
    inner.setRotationZ(Math.toDegrees(((a2 - a1) / 2).toDouble()).toFloat())
  }

  fun alpha(t: Float): Float = opacity?.at(t) ?: 1f
}

class CapsuleSpriteView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val d = resources.displayMetrics.density
  private var scene: JSONArray? = null
  private var round = false
  private var playing = true
  private var root: RenderNode? = null
  private val moves = ArrayList<MoveNodes>()
  private val windows = ArrayList<WindowNode>()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val rect = Rect()

  private class MoveNodes(val outer: RenderNode, val inner: RenderNode, val move: Move)

  private class WindowNode(val node: RenderNode, val ms: Float, val from: Float, val to: Float)

  init {
    setWillNotDraw(false)
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        outline.setOval(0, 0, view.width, view.height)
      }
    }
  }

  fun setScene(json: String) {
    scene = SpriteScenes.of(json)
    root = null
    invalidate()
  }

  // Cut to the circle (a capsule's face).
  fun setRound(value: Boolean) {
    round = value
    clipToOutline = value
  }

  // Moving (its screen on top, the app in front), or held where it stands.
  fun setPlaying(value: Boolean) {
    if (playing == value) return
    playing = value
    if (!value) SpriteClock.remove(this) else invalidate()
  }

  private fun build(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    val s = scene ?: return false
    val w = width
    val h = height
    if (w == 0 || h == 0) return false
    moves.clear()
    windows.clear()
    val node = RenderNode("capsule")
    node.setPosition(0, 0, w, h)
    val c = node.beginRecording()
    val ok = record(c, s, w, h)
    node.endRecording()
    if (!ok) return false
    root = node
    return true
  }

  private fun drawSprite(c: Canvas, sprite: SpriteBitmaps.Sprite, dst: RectF) {
    drawCut(c, sprite, dst, paint)
  }

  private fun drawCut(c: Canvas, sprite: SpriteBitmaps.Sprite, dst: RectF, p: Paint) {
    val cut = sprite.cut ?: return
    val sx = dst.width() / sprite.w
    val sy = dst.height() / sprite.h
    val l = dst.left + sprite.l * sx
    val t = dst.top + sprite.t * sy
    c.drawBitmap(cut, null, RectF(l, t, l + cut.width * sx, t + cut.height * sy), p)
  }

  private fun dstOf(n: JSONObject): RectF {
    val x = n.getDouble("x").toFloat() * d
    val y = n.getDouble("y").toFloat() * d
    return RectF(x, y, x + n.getDouble("w").toFloat() * d, y + n.getDouble("h").toFloat() * d)
  }

  // A run of still pictures as one picture of the view's size, made once for the same run.
  private fun mergedOf(run: List<JSONObject>, w: Int, h: Int): SpriteBitmaps.Sprite? {
    val key = "$w x $h:" + run.joinToString("|") { it.getString("img") + "@" + it.getDouble("x") + "," + it.getDouble("y") }
    SpriteBitmaps.merged[key]?.let { return it }
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val c = Canvas(bitmap)
    val p = Paint(Paint.FILTER_BITMAP_FLAG)
    for (n in run) {
      val sprite = SpriteBitmaps.map[n.getString("img")] ?: return null
      drawCut(c, sprite, dstOf(n), p)
    }
    val made = SpriteBitmaps.trimmed(bitmap)
    SpriteBitmaps.merged[key] = made
    return made
  }

  private fun record(c: Canvas, nodes: JSONArray, w: Int, h: Int): Boolean {
    val run = ArrayList<JSONObject>()
    fun flush(): Boolean {
      if (run.isEmpty()) return true
      if (SpriteClock.merge && run.size > 1) {
        val sprite = mergedOf(run, w, h) ?: return false
        drawSprite(c, sprite, RectF(0f, 0f, w.toFloat(), h.toFloat()))
      } else {
        for (n in run) drawSprite(c, SpriteBitmaps.map[n.getString("img")] ?: return false, dstOf(n))
      }
      run.clear()
      return true
    }
    for (i in 0 until nodes.length()) {
      val n = nodes.getJSONObject(i)
      if (n.getString("k") == "img") {
        if (!SpriteBitmaps.map.containsKey(n.getString("img"))) return false
        val win = n.optJSONObject("win")
        if (win == null) {
          run.add(n)
        } else {
          if (!flush()) return false
          val sprite = SpriteBitmaps.map[n.getString("img")] ?: return false
          val node = RenderNode("cut")
          node.setPosition(0, 0, w, h)
          val cc = node.beginRecording()
          drawSprite(cc, sprite, dstOf(n))
          node.endRecording()
          windows.add(
            WindowNode(
              node,
              win.getDouble("ms").toFloat(),
              win.getDouble("from").toFloat(),
              win.getDouble("to").toFloat(),
            ),
          )
          c.drawRenderNode(node)
        }
      } else {
        if (!flush()) return false
        val inner = RenderNode("move-in")
        inner.setPosition(0, 0, w, h)
        inner.setPivotX(0f)
        inner.setPivotY(0f)
        val cc = inner.beginRecording()
        val ok = record(cc, n.getJSONArray("kids"), w, h)
        inner.endRecording()
        if (!ok) return false
        val outer = RenderNode("move")
        outer.setPosition(0, 0, w, h)
        outer.setPivotX(0f)
        outer.setPivotY(0f)
        outer.beginRecording().drawRenderNode(inner)
        outer.endRecording()
        moves.add(MoveNodes(outer, inner, Move(n.getJSONObject("move"), d)))
        c.drawRenderNode(outer)
      }
    }
    return flush()
  }

  // The frame's time on every layer: properties only.
  fun tick(nowMs: Double, redraw: Boolean): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    if (root == null || (moves.isEmpty() && windows.isEmpty())) return false
    if (!getGlobalVisibleRect(rect)) return false
    for (m in moves) {
      val t = ((nowMs % m.move.ms) / m.move.ms).toFloat()
      m.move.apply(t, m.outer, m.inner)
      m.outer.setAlpha(m.move.alpha(t))
    }
    for (win in windows) {
      val t = ((nowMs % win.ms) / win.ms).toFloat()
      win.node.setAlpha(if (t >= win.from && t < win.to) 1f else 0f)
    }
    if (redraw) invalidate()
    return true
  }

  override fun onDraw(canvas: Canvas) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || !canvas.isHardwareAccelerated) return
    if (root == null && !build()) {
      SpriteBitmaps.wait(this)
      return
    }
    if (playing && (moves.isNotEmpty() || windows.isNotEmpty())) SpriteClock.add(this)
    canvas.drawRenderNode(root!!)
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    root = null
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    SpriteClock.remove(this)
  }
}

// One frame callback for every capsule. `fps`: at most this many steps a second (0: every frame
// of the display; Telegram steps its decorative content at 60 whatever the display). `one`: only
// the first capsule shown is redrawn, the others' layers changing their properties alone (the
// render thread syncs every node's properties each frame it draws).
object SpriteClock : Choreographer.FrameCallback {
  private val views = LinkedHashSet<CapsuleSpriteView>()
  private var posted = false
  @Volatile var fps = 0
  @Volatile var one = false
  @Volatile var merge = false
  private var last = 0L

  fun add(view: CapsuleSpriteView) {
    if (views.add(view) && !posted) {
      posted = true
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  fun remove(view: CapsuleSpriteView) {
    views.remove(view)
  }

  override fun doFrame(frameTimeNanos: Long) {
    posted = false
    if (views.isEmpty()) return
    val step = if (fps > 0) 1_000_000_000L / fps - 2_000_000L else 0L
    if (frameTimeNanos - last >= step) {
      last = frameTimeNanos
      val now = frameTimeNanos / 1e6
      var redrawn = false
      for (v in views) {
        if (v.tick(now, !one || !redrawn)) redrawn = true
      }
    }
    posted = true
    Choreographer.getInstance().postFrameCallback(this)
  }
}
