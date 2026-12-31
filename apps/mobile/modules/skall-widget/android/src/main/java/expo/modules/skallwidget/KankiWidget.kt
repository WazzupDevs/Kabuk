package expo.modules.skallwidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

// The capsule on the home screen (deneme özelliği `home_widget`, docs/SPEC_V4.md §4.AJ). It draws
// nothing itself: it shows the picture the app made for the hour (KankiStore) on the hour's ground,
// and asks to be woken at the next one. Reads no server; shows no name, message or place.
class KankiWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      TICK, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> refresh(context)
      else -> super.onReceive(context, intent)
    }
  }

  // The last one was taken off the home screen.
  override fun onDisabled(context: Context) {
    alarms(context)?.cancel(tick(context))
  }

  companion object {
    private const val TICK = "expo.modules.skallwidget.TICK"

    private fun alarms(context: Context) =
      context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

    private fun tick(context: Context): PendingIntent =
      PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, KankiWidget::class.java).setAction(TICK),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

    fun ids(context: Context): IntArray =
      AppWidgetManager.getInstance(context)
        ?.getAppWidgetIds(ComponentName(context, KankiWidget::class.java)) ?: IntArray(0)

    // Every one on the home screen drawn for now, and the next change set. No widget, no alarm.
    fun refresh(context: Context) {
      val ids = ids(context)
      if (ids.isEmpty()) return
      AppWidgetManager.getInstance(context)?.updateAppWidget(ids, views(context))
      // Not exact and never waking the phone: a sleeping screen shows no widget.
      KankiStore.next(context)?.let { alarms(context)?.set(AlarmManager.RTC, it, tick(context)) }
    }

    private fun views(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.skall_kanki)
      val now = KankiStore.now(context)
      val picture = now?.let { KankiStore.picture(context, it.pose) }
      if (now != null && picture != null) {
        views.setImageViewBitmap(R.id.skall_kanki_picture, picture)
        KankiStore.label(context, now.pose)?.let {
          views.setContentDescription(R.id.skall_kanki_picture, it)
        }
        views.setInt(android.R.id.background, "setBackgroundResource", groundOf(now.ground))
      } else {
        views.setImageViewResource(R.id.skall_kanki_picture, R.drawable.skall_kanki_default)
        views.setInt(android.R.id.background, "setBackgroundResource", R.drawable.skall_kanki_day)
      }
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        views.setOnClickPendingIntent(
          android.R.id.background,
          PendingIntent.getActivity(
            context,
            0,
            it,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          ),
        )
      }
      return views
    }

    private fun groundOf(ground: String): Int = when (ground) {
      "night" -> R.drawable.skall_kanki_night
      "evening" -> R.drawable.skall_kanki_evening
      else -> R.drawable.skall_kanki_day
    }
  }
}
