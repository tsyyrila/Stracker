package com.stracker.app.data.settings

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.units.WeightUnit
import java.io.IOException
import java.time.DayOfWeek
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

class DataStoreSettingsRepository(
    private val dataStore: DataStore<Preferences>,
) : SettingsRepository {

    override val settings: Flow<Settings> = dataStore.data
        .catch { if (it is IOException) emit(emptyPreferences()) else throw it }
        .map { it.toSettings() }
        .distinctUntilChanged()

    override suspend fun setUnit(unit: WeightUnit) {
        dataStore.edit { it[UNIT] = unit.name }
    }

    override suspend fun setHighlightColor(argb: Int) {
        dataStore.edit { it[HIGHLIGHT] = argb and 0xFFFFFF }
    }

    override suspend fun setWeekStart(day: DayOfWeek) {
        dataStore.edit { it[WEEK_START] = day.name }
    }

    override suspend fun setE1rmFormula(formula: E1rmFormulaId) {
        dataStore.edit { it[E1RM_FORMULA] = formula.name }
    }

    override suspend fun setDefaultRestSeconds(seconds: Int) {
        dataStore.edit { it[DEFAULT_REST] = seconds }
    }

    override suspend fun setRestTimerEnabled(enabled: Boolean) {
        dataStore.edit { it[REST_TIMER_ENABLED] = enabled }
    }

    override suspend fun replaceAll(settings: Settings) {
        dataStore.edit {
            it.clear()
            it[UNIT] = settings.unit.name
            it[HIGHLIGHT] = settings.highlightColor and 0xFFFFFF
            it[WEEK_START] = settings.weekStart.name
            it[E1RM_FORMULA] = settings.e1rmFormula.name
            it[DEFAULT_REST] = settings.defaultRestSeconds
            it[REST_TIMER_ENABLED] = settings.restTimerEnabled
        }
    }

    private fun Preferences.toSettings(): Settings {
        val defaults = Settings()
        return Settings(
            unit = enumOrNull<WeightUnit>(this[UNIT]) ?: defaults.unit,
            // Stored as RGB per the architecture; alpha is added on read.
            highlightColor = this[HIGHLIGHT]?.let { it or 0xFF000000.toInt() } ?: defaults.highlightColor,
            weekStart = enumOrNull<DayOfWeek>(this[WEEK_START]) ?: defaults.weekStart,
            e1rmFormula = enumOrNull<E1rmFormulaId>(this[E1RM_FORMULA]) ?: defaults.e1rmFormula,
            defaultRestSeconds = this[DEFAULT_REST] ?: defaults.defaultRestSeconds,
            restTimerEnabled = this[REST_TIMER_ENABLED] ?: defaults.restTimerEnabled,
        )
    }

    private companion object {
        val UNIT = stringPreferencesKey("unit")
        val HIGHLIGHT = intPreferencesKey("highlight_rgb")
        val WEEK_START = stringPreferencesKey("week_start")
        val E1RM_FORMULA = stringPreferencesKey("e1rm_formula")
        val DEFAULT_REST = intPreferencesKey("default_rest_seconds")
        val REST_TIMER_ENABLED = booleanPreferencesKey("rest_timer_enabled")

        inline fun <reified T : Enum<T>> enumOrNull(name: String?): T? =
            name?.let { n -> enumValues<T>().firstOrNull { it.name == n } }
    }
}
