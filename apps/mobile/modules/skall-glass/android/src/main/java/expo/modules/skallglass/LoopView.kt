package expo.modules.skallglass

import android.content.Context
import android.graphics.Rect
import android.view.View
import android.view.ViewTreeObserver
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject

// A view moved for ever by the player's clock (components/capsulePlayer/NativeLoop.tsx): whatever
// it holds (a drawing, a buddy, a row of stars) moves, turns, scales and fades as one, by this
// view's own properties, set once a frame from the same clock as the capsules (SpriteClock). No
// animation graph runs for it and nothing crosses from JavaScript while it moves; off the screen
// it leaves the clock. Held where it stands while not playing; at its curve's start until it first
// plays.
class LoopView(context: Context, appContext: AppContext) : ExpoView(context, appContext), SpriteTicker {
  private val d = resources.displayMetrics.density
  private var move: Move? = null
  private var playing = false
  private var asleep = false
  private val rect = Rect()
  init {
    // As React Native's own views: what it holds may stand out past its box.
    clipChildren = false
    clipToPadding = false
  }

  private val look = ViewTreeObserver.OnPreDrawListener {
    if (asleep && seen()) {
      wake()
      if (playing) SpriteClock.add(this)
    }
    true
  }

  // A fade is put on what it holds as it is drawn, with no picture made of it in between every
  // frame: what a loop fades is one drawing or parts that do not lie over one another.
  override fun hasOverlappingRendering(): Boolean = false

  // React Native places what it holds (each child's own layout call); the platform's row layout
  // this view comes from must not place them again (it gave the first child the whole box).
  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {}

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(
      MeasureSpec.getSize(widthMeasureSpec),
      MeasureSpec.getSize(heightMeasureSpec),
    )
  }

  fun setMove(json: String) {
    val m = try {
      Move(JSONObject(json), d)
    } catch (e: Exception) {
      null
    }
    move = m
    m?.applyTo(this, 0f)
    join()
  }

  fun setPlaying(value: Boolean) {
    if (playing == value) return
    playing = value
    if (value) join() else {
      wake()
      SpriteClock.remove(this)
    }
  }

  private fun join() {
    if (playing && move != null && isAttachedToWindow && !asleep) SpriteClock.add(this)
  }

  override fun tick(nowMs: Double, redraw: Boolean): Boolean? {
    val m = move ?: return false
    if (!seen()) return null
    m.applyTo(this, ((nowMs % m.ms) / m.ms).toFloat())
    // Its properties redraw it by themselves: not the clock's one redrawn view (`one`).
    return false
  }

  // Whether it may be on the screen: asked of what holds it, never of itself. Its own box is where
  // its move has put it, and a move may carry it out past its holder's edge (a streak running off
  // the screen, a mote rising): asked of itself it would leave the clock there and never come back,
  // since it is the clock that brings it back. A holder with no size (a point things turn about)
  // is passed over for the one above it.
  private fun seen(): Boolean {
    if (!isShown) return false
    var p = parent as? View ?: return false
    while (p.width == 0 || p.height == 0) p = p.parent as? View ?: return false
    return p.getGlobalVisibleRect(rect)
  }

  override fun sleep() {
    if (asleep || !isAttachedToWindow) return
    asleep = true
    viewTreeObserver.addOnPreDrawListener(look)
  }

  private fun wake() {
    if (!asleep) return
    asleep = false
    viewTreeObserver.removeOnPreDrawListener(look)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    join()
  }

  override fun onDetachedFromWindow() {
    wake()
    super.onDetachedFromWindow()
    SpriteClock.remove(this)
  }
}
