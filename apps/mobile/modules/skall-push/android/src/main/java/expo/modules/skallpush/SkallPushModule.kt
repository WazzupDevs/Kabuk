package expo.modules.skallpush

import android.content.Context
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The app's side of the phone notifications (docs/SPEC_V4.md §4.AB): where the push function is
// and the texts to draw with (configure), the device key account/register-push gave (setDeviceKey;
// null on sign-out), the conversation or post the app shows now (its cards are taken off the shade
// and not drawn while it is shown), and a fetch on demand (refresh).
class SkallPushModule : Module() {
  private fun context(): Context? = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("SkallPush")

    Function("configure") { url: String, apiKey: String, texts: Map<String, String> ->
      val c = context() ?: return@Function
      PushStore.configure(c, url, apiKey, texts)
      PushDrawer.ensureChannels(c)
    }

    Function("setDeviceKey") { key: String? ->
      val c = context() ?: return@Function
      PushStore.setKey(c, key)
      if (key == null) NotificationManagerCompat.from(c).cancelAll()
    }

    Function("setVisibleGroup") { group: String? ->
      PushStore.visibleGroup = group
      if (group != null) context()?.let { NotificationManagerCompat.from(it).cancel(PushDrawer.idOf(group)) }
    }

    Function("clearGroup") { group: String ->
      context()?.let { NotificationManagerCompat.from(it).cancel(PushDrawer.idOf(group)) }
    }

    AsyncFunction("refresh") {
      context()?.let { PushFetch.run(it) }
    }
  }
}
