package expo.modules.skallglass

import android.content.Context
import android.graphics.Color
import android.os.Build
import android.view.WindowInsetsController
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Uint8Array

// skall's glass: a tab screen records what it draws (GlassTargetView), the tab bar and the message
// bar draw that record under themselves, frosted (LiquidGlassView; frosted since 29 Ekim, the
// owner's call), a tab screen's arrival blurs and clears (DissolveView), and soft shadows are drawn
// from pictures made once (ShadowView).
class SkallGlassModule : Module() {
  // Where the shadow pictures' memory callbacks were registered, so they are removed from the same.
  private var trimContext: Context? = null

  override fun definition() = ModuleDefinition {
    Name("SkallGlass")

    // Once per module: the shadow pictures let go of their memory under pressure (ShadowPictures).
    OnCreate {
      val context = appContext.reactContext?.applicationContext ?: return@OnCreate
      context.registerComponentCallbacks(ShadowPictures.trimCallbacks)
      trimContext = context
    }

    OnDestroy {
      trimContext?.unregisterComponentCallbacks(ShadowPictures.trimCallbacks)
      trimContext = null
    }

    // The navigation buttons dark on a light screen, light on a dark one: Android no longer shades
    // their strip (app.config.ts → withClearNavigationBar), so their colour follows the app's theme.
    AsyncFunction("setLightNavigationBar") { light: Boolean ->
      val window = appContext.currentActivity?.window ?: return@AsyncFunction
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val flag = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
        window.insetsController?.setSystemBarsAppearance(if (light) flag else 0, flag)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        @Suppress("DEPRECATION")
        val flags = window.decorView.systemUiVisibility
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
          if (light) flags or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
          else flags and android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
      }
    }.runOnQueue(Queues.MAIN)

    // The native player (CapsuleSpriteView.kt): a sprite's pixels, copied here and cut off the
    // JavaScript thread; `spritesSettled` resolves once every one given before it is cut and held.
    Function("putSpritePixels") { key: String, width: Int, height: Int, pixels: Uint8Array ->
      SpriteBitmaps.putPixels(key, width, height, pixels.toDirectBuffer())
    }

    AsyncFunction("spritesSettled") { SpriteBitmaps.settled() }

    Function("dropSprites") { keys: List<String> -> SpriteBitmaps.drop(keys) }

    // A scene read ahead of its first view, off the main thread (SpriteScenes).
    AsyncFunction("warmSpriteScene") { json: String ->
      val context = appContext.reactContext ?: return@AsyncFunction
      SpriteScenes.of(json, context.resources.displayMetrics.density)
    }

    // Measuring: the clock's steps and the still pictures made one.
    Function("setSpriteMode") { fps: Int, one: Boolean, merge: Boolean ->
      SpriteClock.fps = fps
      SpriteClock.one = one
      SpriteClock.merge = merge
    }

    // Kare sayacı (JankMeter.kt): the screen's frames by the system's own timing.
    AsyncFunction("jankStart") {
      appContext.currentActivity?.let { JankMeter.start(it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("jankStop") { JankMeter.stop() }.runOnQueue(Queues.MAIN)

    Function("jankReset") { JankMeter.reset() }

    AsyncFunction("jankWatch") { on: Boolean ->
      appContext.currentActivity?.let { JankMeter.watch(it, on) }
      Unit
    }.runOnQueue(Queues.MAIN)

    Function("jankRead") { JankMeter.read(appContext.currentActivity) }

    View(CapsuleSpriteView::class) {
      Name("CapsuleSpriteView")
      Prop("scene") { view: CapsuleSpriteView, json: String -> view.setScene(json) }
      Prop("round") { view: CapsuleSpriteView, value: Boolean -> view.setRound(value) }
      Prop("playing") { view: CapsuleSpriteView, value: Boolean -> view.setPlaying(value) }
    }

    // 0.17.0: this build has LoopView (an update reaching an older build asks before using it).
    Function("hasLoopView") { true }

    View(LoopView::class) {
      Name("LoopView")
      Prop("move") { view: LoopView, json: String -> view.setMove(json) }
      Prop("playing") { view: LoopView, value: Boolean -> view.setPlaying(value) }
    }

    View(GlassTargetView::class) {
      Name("GlassTargetView")
      Prop("targetId") { view: GlassTargetView, id: String? -> view.setTargetId(id) }
      Prop("backdrop") { view: GlassTargetView, value: Boolean -> view.backdrop = value }
    }

    View(DissolveView::class) {
      Name("DissolveView")
      Prop("run") { view: DissolveView, value: Int -> view.setRun(value) }
      Prop("blur") { view: DissolveView, dp: Float -> view.setBlurDp(dp) }
      Prop("durationMs") { view: DissolveView, ms: Int -> view.setDurationMs(ms) }
      Prop("curve") { view: DissolveView, list: List<Double> -> view.setCurve(list) }
    }

    View(BackdropBlurView::class) {
      Name("BackdropBlurView")
      Prop("blur") { view: BackdropBlurView, dp: Float -> view.setBlurDp(dp) }
    }

    View(ShadowView::class) {
      Name("ShadowView")
      Prop("shadows") { view: ShadowView, list: List<Map<String, Any?>> -> view.setShadows(list) }
      Prop("radii") { view: ShadowView, list: List<Double> -> view.setRadii(list) }
    }

    View(LiquidGlassView::class) {
      Name("LiquidGlassView")
      Prop("targetId") { view: LiquidGlassView, id: String? -> view.targetId = id }
      Prop("backdrop") { view: LiquidGlassView, value: Boolean -> view.backdrop = value }
      Prop("cornerRadius") { view: LiquidGlassView, radius: Float -> view.setCornerRadiusDp(radius) }
      Prop("ground") { view: LiquidGlassView, color: Color? -> view.ground = color?.toArgb() }
      Prop("blur") { view: LiquidGlassView, dp: Float -> view.setBlurDp(dp) }
      Prop("saturation") { view: LiquidGlassView, value: Float -> view.setSaturation(value) }
    }
  }
}
