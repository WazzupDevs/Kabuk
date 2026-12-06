package expo.modules.skallauth

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import androidx.core.content.ContextCompat
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.StandardIntegrityManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest

// Two things the sign-in needs from the phone (the owner's call, 6 Aralık):
// - the sign-in code read from its SMS with no permission (SMS Retriever): Google Play services
//   hands the app only a message that ends with this build's own 11-character hash, for five
//   minutes after `listenForSms`; the message goes to the app as the `sms` event and nowhere else;
// - a Play Integrity token (the standard request) for a request the server wants proof for.
// Nothing here stores anything.
class SkallAuthModule : Module() {
  private var receiver: BroadcastReceiver? = null

  private fun context(): Context? = appContext.reactContext?.applicationContext

  private fun stop(c: Context) {
    receiver?.let {
      try {
        c.unregisterReceiver(it)
      } catch (_: Exception) {
        // Already gone.
      }
    }
    receiver = null
  }

  override fun definition() = ModuleDefinition {
    Name("SkallAuth")

    Events("sms")

    // Starts listening for the code's SMS; false where Play services cannot.
    AsyncFunction("listenForSms") { promise: Promise ->
      val c = context()
      if (c == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      stop(c)
      val heard = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
          if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
          val extras = intent.extras ?: return
          @Suppress("DEPRECATION")
          val status = extras.get(SmsRetriever.EXTRA_STATUS) as? Status ?: return
          if (status.statusCode == CommonStatusCodes.SUCCESS) {
            val message = extras.getString(SmsRetriever.EXTRA_SMS_MESSAGE)
            if (message != null) sendEvent("sms", mapOf("message" to message))
          }
          // One message, or the five minutes are over: either way the listening ends.
          stop(c)
        }
      }
      try {
        // Only Play services may send it (its own permission).
        ContextCompat.registerReceiver(
          c,
          heard,
          IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
          SmsRetriever.SEND_PERMISSION,
          null,
          ContextCompat.RECEIVER_EXPORTED,
        )
        receiver = heard
        SmsRetriever.getClient(c).startSmsRetriever()
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener {
            stop(c)
            promise.resolve(false)
          }
      } catch (_: Exception) {
        stop(c)
        promise.resolve(false)
      }
    }

    Function("stopSms") {
      context()?.let { stop(it) }
    }

    // This build's hash, the one its code SMS must end with (it follows the signing certificate).
    Function("smsHash") {
      context()?.let { smsHash(it) }
    }

    // A Play Integrity token for `requestHash` (what the request is, hashed by the caller); null
    // where Play cannot give one (no Play Store, no network, not linked yet).
    AsyncFunction("integrityToken") { cloudProject: String, requestHash: String, promise: Promise ->
      val c = context()
      val project = cloudProject.toLongOrNull()
      if (c == null || project == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      try {
        IntegrityManagerFactory.createStandard(c)
          .prepareIntegrityToken(
            StandardIntegrityManager.PrepareIntegrityTokenRequest.builder()
              .setCloudProjectNumber(project)
              .build(),
          )
          .addOnSuccessListener { provider ->
            provider
              .request(
                StandardIntegrityManager.StandardIntegrityTokenRequest.builder()
                  .setRequestHash(requestHash)
                  .build(),
              )
              .addOnSuccessListener { promise.resolve(it.token()) }
              .addOnFailureListener { promise.resolve(null) }
          }
          .addOnFailureListener { promise.resolve(null) }
      } catch (_: Exception) {
        promise.resolve(null)
      }
    }

    OnDestroy {
      context()?.let { stop(it) }
    }
  }

  // Google's own recipe: SHA-256 of "<package> <certificate in hex>", its first nine bytes in
  // base64, the first eleven characters.
  private fun smsHash(c: Context): String? {
    return try {
      val name = c.packageName
      val hex = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val info = c.packageManager.getPackageInfo(name, PackageManager.GET_SIGNING_CERTIFICATES)
        info.signingInfo?.apkContentsSigners?.firstOrNull()?.toCharsString()
      } else {
        @Suppress("DEPRECATION")
        val info = c.packageManager.getPackageInfo(name, PackageManager.GET_SIGNATURES)
        @Suppress("DEPRECATION")
        info.signatures?.firstOrNull()?.toCharsString()
      } ?: return null
      val digest = MessageDigest.getInstance("SHA-256").digest("$name $hex".toByteArray(Charsets.UTF_8))
      Base64.encodeToString(digest.copyOfRange(0, 9), Base64.NO_PADDING or Base64.NO_WRAP).substring(0, 11)
    } catch (_: Exception) {
      null
    }
  }
}
