package com.stracker.app.data.settings

import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.units.WeightUnit
import java.time.DayOfWeek
import kotlinx.coroutines.flow.Flow

data class Settings(
    val unit: WeightUnit = WeightUnit.KG,
    val highlightColor: Int = 0xFF378ADD.toInt(), // ARGB, alpha always FF
    val weekStart: DayOfWeek = DayOfWeek.MONDAY,
    val e1rmFormula: E1rmFormulaId = E1rmFormulaId.EPLEY,
    val defaultRestSeconds: Int = 120,
    val restTimerEnabled: Boolean = true,
)

interface SettingsRepository {
    val settings: Flow<Settings>
    suspend fun setUnit(unit: WeightUnit)
    suspend fun setHighlightColor(argb: Int)
    suspend fun setWeekStart(day: DayOfWeek)
    suspend fun setE1rmFormula(formula: E1rmFormulaId)
    suspend fun setDefaultRestSeconds(seconds: Int)
    suspend fun setRestTimerEnabled(enabled: Boolean)
    suspend fun replaceAll(settings: Settings) // used by backup import
}
