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

    // The groups a push just brought (`dm:<thread>` …): the app reads those conversations.
    Events("arrived")

    OnCreate {
      PushStore.onArrived = { groups ->
        try {
          sendEvent("arrived", mapOf("groups" to groups))
        } catch (_: Exception) {
          // No listener yet.
        }
      }
    }

    OnDestroy {
      PushStore.onArrived = null
    }

    Function("configure") { url: String, apiKey: String, texts: Map<String, String> ->
      val c = context() ?: return@Function
      PushStore.configure(c, url, apiKey, texts)
      PushDrawer.ensureChannels(c)
    }

    Function("setDeviceKey") { key: String? ->
      val c = context() ?: return@Function
      PushStore.setKey(c, key)
      if (key == null) PushDrawer.forgetAccount(c)
    }

    Function("setVisibleGroup") { group: String? ->
      PushStore.visibleGroup = group
      if (group != null) context()?.let { NotificationManagerCompat.from(it).cancel(PushDrawer.idOf(group)) }
    }

    Function("clearGroup") { group: String ->
      context()?.let { NotificationManagerCompat.from(it).cancel(PushDrawer.idOf(group)) }
    }

    // Another account, or none (a session that dropped by itself): the key stays as it is.
    Function("forgetAccount") {
      context()?.let { PushDrawer.forgetAccount(it) }
    }

    Function("keepConversations") { groups: List<String> ->
      context()?.let { PushDrawer.keepShortcuts(it, groups) }
    }

    AsyncFunction("refresh") {
      context()?.let { PushFetch.run(it) }
    }
  }
}
