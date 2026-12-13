package com.stracker.app.timer

import android.content.Context
import com.stracker.app.domain.rest.RestTimerState
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class RestTimer @Inject constructor(@ApplicationContext private val context: Context) {

    // One worker so start/adjust/skip apply in call order.
    @OptIn(ExperimentalCoroutinesApi::class)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1))

    // A stored end time already in the past (app killed during rest) shows as no timer.
    val state: StateFlow<RestTimerState?> = RestTimerStore.observe(context)
        .map { s -> s?.takeUnless { it.isFinished(System.currentTimeMillis()) } }
        .stateIn(scope, SharingStarted.Eagerly, null)

    fun start(seconds: Int, label: String) {
        RestNotifications.cancelDone(context)
        if (seconds <= 0) return
        scope.launch {
            RestTimerStore.apply(context, RestTimerState.start(seconds, label, System.currentTimeMillis()))
        }
    }

    fun adjust(deltaSeconds: Int) {
        scope.launch {
            val current = RestTimerStore.read(context) ?: return@launch
            val now = System.currentTimeMillis()
            val next = current.adjust(deltaSeconds, now)
            RestTimerStore.apply(context, next.takeUnless { it.isFinished(now) })
        }
    }

    fun skip() = clear()

    fun cancel() = clear()

    private fun clear() {
        RestNotifications.cancelDone(context)
        scope.launch { RestTimerStore.apply(context, null) }
    }
}
