package expo.modules.skallpush

import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

// Firebase's messages for this app. A format-2 one (`{ v: 2, kind }`, docs/SPEC_V4.md §4.AB) names
// nobody: what to draw is read from our server with the device key and drawn here. Anything else
// (an older server's push, a token refresh) goes on to expo-notifications as before.
class SkallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    if (remoteMessage.data["v"] == "2") {
      PushFetch.run(applicationContext)
      return
    }
    super.onMessageReceived(remoteMessage)
  }
}
