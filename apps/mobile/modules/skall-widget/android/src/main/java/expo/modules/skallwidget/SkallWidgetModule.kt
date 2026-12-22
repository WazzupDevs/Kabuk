package expo.modules.skallwidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The app's side of the home screen widget (KankiWidget): whether the phone offers it at all, the
// pictures it shows, and Android's own "add to home screen" question.
class SkallWidgetModule : Module() {
  private fun context(): Context? = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("SkallWidget")

    // Off: gone from the phone's widget list, and Android takes the ones on the home screen away.
    Function("setEnabled") { on: Boolean ->
      val c = context() ?: return@Function
      val widget = ComponentName(c, KankiWidget::class.java)
      val next = if (on) {
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED
      } else {
        PackageManager.COMPONENT_ENABLED_STATE_DEFAULT
      }
      if (c.packageManager.getComponentEnabledSetting(widget) != next) {
        c.packageManager.setComponentEnabledSetting(widget, next, PackageManager.DONT_KILL_APP)
      }
    }

    // What the kept pictures were made from; null with none.
    Function("key") { context()?.let { KankiStore.key(it) } }

    // Read before the drawing starts and given back to `save` (KankiStore.generation).
    Function("generation") { KankiStore.generation }

    // `pictures`: a PNG (base64) for each pose.
    AsyncFunction("save") { drawnIn: Int, key: String, pictures: Map<String, String>, hours: String, labels: Map<String, String> ->
      val c = context() ?: return@AsyncFunction
      val decoded = pictures.mapValues { Base64.decode(it.value, Base64.DEFAULT) }
      if (KankiStore.save(c, drawnIn, key, decoded, hours, labels)) KankiWidget.refresh(c)
    }

    // Another account, or none: the last one's capsule leaves the phone.
    Function("clear") {
      context()?.let { c ->
        KankiStore.clear(c)
        KankiWidget.refresh(c)
      }
    }

    Function("canPin") {
      val c = context()
      c != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        AppWidgetManager.getInstance(c)?.isRequestPinAppWidgetSupported == true
    }

    // Android asks the person itself; false when the launcher does not take it.
    Function("pin") {
      val c = context()
      c != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        AppWidgetManager.getInstance(c)
          ?.requestPinAppWidget(ComponentName(c, KankiWidget::class.java), null, null) == true
    }
  }
}
