package com.stracker.app.timer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

private fun BroadcastReceiver.runAsync(block: suspend () -> Unit) {
    val pending = goAsync()
    CoroutineScope(Dispatchers.IO).launch {
        try {
            block()
        } finally {
            pending.finish()
        }
    }
}

class RestAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val end = intent.getLongExtra(RestAlarms.EXTRA_END, -1L)
        val app = context.applicationContext
        runAsync {
            val state = RestTimerStore.read(app)
            // Skip or adjust may have changed the end time after this alarm was set.
            if (state == null || state.endEpochMs != end) return@runAsync
            RestTimerStore.write(app, null)
            RestNotifications.cancelRunning(app)
            RestNotifications.showDone(app, state.label)
        }
    }
}

class RestActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_SKIP) return
        val app = context.applicationContext
        runAsync { RestTimerStore.apply(app, null) }
    }

    companion object {
        const val ACTION_SKIP = "com.stracker.app.timer.SKIP"
    }
}
