package com.stracker.app.timer

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.stracker.app.MainActivity
import com.stracker.app.R
import com.stracker.app.domain.rest.RestTimerState

object RestNotifications {
    const val CHANNEL_RUNNING = "rest_running"
    const val CHANNEL_DONE = "rest_done"
    private const val ID_RUNNING = 1001
    private const val ID_DONE = 1002

    fun ensureChannels(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_RUNNING, "Rest timer running", NotificationManager.IMPORTANCE_LOW).apply {
                setSound(null, null)
                enableVibration(false)
                setShowBadge(false)
            },
        )
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_DONE, "Rest over", NotificationManager.IMPORTANCE_HIGH).apply {
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 400, 200, 400)
            },
        )
    }

    fun showRunning(context: Context, state: RestTimerState) {
        val remaining = state.remaining(System.currentTimeMillis())
        if (remaining <= 0L) return
        val skip = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, RestActionReceiver::class.java).setAction(RestActionReceiver.ACTION_SKIP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val n = NotificationCompat.Builder(context, CHANNEL_RUNNING)
            .setSmallIcon(R.drawable.ic_rest_timer)
            .setContentTitle("Rest: ${state.label}")
            .setContentIntent(openApp(context))
            .setOngoing(true)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setWhen(state.endEpochMs)
            .setTimeoutAfter(remaining)
            .addAction(0, "Skip", skip)
            .build()
        post(context, ID_RUNNING, n)
    }

    fun cancelRunning(context: Context) {
        NotificationManagerCompat.from(context).cancel(ID_RUNNING)
    }

    fun cancelDone(context: Context) {
        NotificationManagerCompat.from(context).cancel(ID_DONE)
    }

    fun showDone(context: Context, label: String) {
        val n = NotificationCompat.Builder(context, CHANNEL_DONE)
            .setSmallIcon(R.drawable.ic_rest_timer)
            .setContentTitle("Rest over: $label")
            .setContentIntent(openApp(context))
            .setAutoCancel(true)
            .setTimeoutAfter(60_000L)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .build()
        post(context, ID_DONE, n)
    }

    // Without the POST_NOTIFICATIONS grant the in-app bar still works, so posting just gets skipped.
    @SuppressLint("MissingPermission")
    private fun post(context: Context, id: Int, n: android.app.Notification) {
        val nm = NotificationManagerCompat.from(context)
        if (!nm.areNotificationsEnabled()) return
        ensureChannels(context)
        try {
            nm.notify(id, n)
        } catch (_: SecurityException) {
        }
    }

    private fun openApp(context: Context): PendingIntent =
        PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
}
