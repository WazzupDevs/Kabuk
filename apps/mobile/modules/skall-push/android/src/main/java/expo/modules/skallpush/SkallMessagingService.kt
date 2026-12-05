package expo.modules.skallpush

import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject

// Firebase's messages for this app. A format-2 one (`{ v: 2, kind }`, docs/SPEC_V4.md §4.AB) names
// nobody: what to draw is read from our server with the device key and drawn here. Anything else
// (an older server's push, a token refresh) goes on to expo-notifications as before.
class SkallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    if (isFormat2(remoteMessage.data)) {
      PushFetch.run(applicationContext)
      return
    }
    super.onMessageReceived(remoteMessage)
  }

  // Expo's push service does not put the message's `data` in Firebase's data as it is: it sends it
  // as one JSON string under `body` (expo-notifications reads it there, NotificationData.body). A
  // message sent straight through Firebase would carry `v` at the top; both are read.
  private fun isFormat2(data: Map<String, String>): Boolean {
    if (data["v"] == "2") return true
    val body = data["body"] ?: return false
    return try {
      JSONObject(body).optString("v") == "2"
    } catch (_: Exception) {
      false
    }
  }
}
