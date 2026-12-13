package com.stracker.app.timer

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.stracker.app.domain.rest.RestTimerState
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

internal val Context.restTimerDataStore: DataStore<Preferences> by preferencesDataStore(name = "rest_timer")

internal object RestTimerStore {
    private val END = longPreferencesKey("rest_timer_end_epoch_ms")
    private val LABEL = stringPreferencesKey("rest_timer_label")
    private val TOTAL = longPreferencesKey("rest_timer_total_ms")

    fun observe(context: Context): Flow<RestTimerState?> =
        context.restTimerDataStore.data.map { p ->
            p[END]?.let { RestTimerState(it, p[LABEL].orEmpty(), p[TOTAL] ?: 0L) }
        }

    suspend fun read(context: Context): RestTimerState? = observe(context).first()

    suspend fun write(context: Context, state: RestTimerState?) {
        context.restTimerDataStore.edit { p ->
            if (state == null) {
                p.remove(END); p.remove(LABEL); p.remove(TOTAL)
            } else {
                p[END] = state.endEpochMs
                p[LABEL] = state.label
                p[TOTAL] = state.totalMs
            }
        }
    }

    /** Writes the store, the alarm and the ongoing notification together. */
    suspend fun apply(context: Context, state: RestTimerState?) {
        write(context, state)
        if (state == null) {
            RestAlarms.cancel(context)
            RestNotifications.cancelRunning(context)
        } else {
            RestAlarms.schedule(context, state.endEpochMs)
            RestNotifications.showRunning(context, state)
        }
    }
}
