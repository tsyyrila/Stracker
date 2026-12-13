package com.stracker.app.timer

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

internal object RestAlarms {
    const val EXTRA_END = "end_epoch_ms"

    fun schedule(context: Context, endEpochMs: Long) {
        val am = context.getSystemService(AlarmManager::class.java)
        val pi = pendingIntent(context, endEpochMs)
        if (am.canScheduleExactAlarms()) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endEpochMs, pi)
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endEpochMs, pi)
        }
    }

    fun cancel(context: Context) {
        context.getSystemService(AlarmManager::class.java).cancel(pendingIntent(context, 0L))
    }

    // Extras are not part of PendingIntent identity, so UPDATE_CURRENT replaces the end time on reschedule.
    private fun pendingIntent(context: Context, endEpochMs: Long): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, RestAlarmReceiver::class.java).putExtra(EXTRA_END, endEpochMs),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
}
