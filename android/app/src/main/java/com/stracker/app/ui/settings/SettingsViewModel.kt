package com.stracker.app.ui.settings

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.backup.BackupException
import com.stracker.app.data.backup.BackupFile
import com.stracker.app.data.backup.BackupManager
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.StatsRepository
import com.stracker.app.data.settings.Settings
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.e1rm.E1rmCalculator
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.e1rm.E1rmFormulas
import com.stracker.app.domain.e1rm.E1rmSetInput
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.DayOfWeek
import java.time.LocalDate
import javax.inject.Inject

@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val settingsRepository: SettingsRepository,
    private val backup: BackupManager,
) : ViewModel() {
    val settings: StateFlow<Settings?> = settingsRepository.settings
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _message = MutableStateFlow<String?>(null)
    val message: StateFlow<String?> = _message.asStateFlow()
    fun clearMessage() { _message.value = null }

    private val _pendingImport = MutableStateFlow<BackupFile?>(null)
    val pendingImport: StateFlow<BackupFile?> = _pendingImport.asStateFlow()

    private val _busy = MutableStateFlow(false)
    val busy: StateFlow<Boolean> = _busy.asStateFlow()

    fun setUnit(unit: WeightUnit) = viewModelScope.launch { settingsRepository.setUnit(unit) }
    fun setColor(argb: Int) = viewModelScope.launch { settingsRepository.setHighlightColor(argb) }
    fun setWeekStart(day: DayOfWeek) = viewModelScope.launch { settingsRepository.setWeekStart(day) }
    fun setFormula(formula: E1rmFormulaId) = viewModelScope.launch { settingsRepository.setE1rmFormula(formula) }

    fun setRestTimerEnabled(enabled: Boolean) = viewModelScope.launch { settingsRepository.setRestTimerEnabled(enabled) }
    fun setDefaultRest(seconds: Int) = viewModelScope.launch { settingsRepository.setDefaultRestSeconds(seconds) }

    fun exportFileName(): String = backup.suggestedFileName()

    private fun work(block: suspend () -> Unit) {
        viewModelScope.launch {
            _busy.value = true
            try {
                block()
            } catch (e: BackupException) {
                _message.value = e.message
            } catch (e: Exception) {
                _message.value = "Backup failed: ${e.message ?: e.javaClass.simpleName}"
            } finally {
                _busy.value = false
            }
        }
    }

    fun export(uri: Uri) = work {
        backup.export(uri)
        _message.value = "Backup saved"
    }

    fun readImport(uri: Uri) = work { _pendingImport.value = backup.read(uri) }

    fun cancelImport() { _pendingImport.value = null }

    fun confirmImport() {
        val file = _pendingImport.value ?: return
        _pendingImport.value = null
        work {
            backup.restore(file)
            _message.value = "Backup restored"
        }
    }
}

data class OneRmRow(val exercise: ExerciseEntity, val estimateKg: Double?)

data class OneRmState(val rows: List<OneRmRow> = emptyList(), val unit: WeightUnit = WeightUnit.KG)

@HiltViewModel
class OneRmViewModel @Inject constructor(
    private val library: LibraryRepository,
    stats: StatsRepository,
    settingsRepository: SettingsRepository,
) : ViewModel() {
    val state: StateFlow<OneRmState> = combine(
        library.observeExercises(),
        stats.observeCompletedSetsInRange(LocalDate.of(1, 1, 1), LocalDate.of(9999, 12, 31)),
        settingsRepository.settings,
    ) { exercises, sets, settings ->
        val formula = E1rmFormulas.of(settings.e1rmFormula)
        val byExercise = sets.groupBy { it.exerciseId }
        OneRmState(
            rows = exercises.map { ex ->
                val inputs = byExercise[ex.id].orEmpty().map {
                    E1rmSetInput(it.sessionId, it.localDate, it.weightKg, it.reps, it.isWarmup)
                }
                OneRmRow(ex, E1rmCalculator.best(inputs, formula))
            },
            unit = settings.unit,
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), OneRmState())

    fun setOneRm(exerciseId: Long, kg: Double?) = viewModelScope.launch { library.setOneRm(exerciseId, kg) }

    fun adoptAll(rows: List<OneRmRow>, unit: WeightUnit) = viewModelScope.launch {
        rows.forEach { row ->
            row.estimateKg?.let { library.setOneRm(row.exercise.id, Units.roundToStep(it, unit)) }
        }
    }

    fun clearAll(rows: List<OneRmRow>) = viewModelScope.launch {
        rows.filter { it.exercise.oneRmKg != null }.forEach { library.setOneRm(it.exercise.id, null) }
    }
}
