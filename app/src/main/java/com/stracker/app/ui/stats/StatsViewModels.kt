package com.stracker.app.ui.stats

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.repo.BodyweightRepository
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.StatsRepository
import com.stracker.app.data.settings.Settings
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.bodyweight.BodyweightPoint
import com.stracker.app.domain.stats.ChartRange
import com.stracker.app.domain.bodyweight.BodyweightTrend
import com.stracker.app.domain.e1rm.E1rmCalculator
import com.stracker.app.domain.e1rm.E1rmFormulas
import com.stracker.app.domain.e1rm.E1rmPoint
import com.stracker.app.domain.e1rm.E1rmSetInput
import com.stracker.app.domain.load.ExerciseWeek
import com.stracker.app.domain.load.ExerciseWeeklyCalculator
import com.stracker.app.domain.load.LoadSetInput
import com.stracker.app.domain.load.WeekPicker
import com.stracker.app.domain.load.WeeklyLoadCalculator
import com.stracker.app.ui.program.muscleTargets
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import javax.inject.Inject

private fun <T> Flow<T>.state(vm: ViewModel, initial: T): StateFlow<T> =
    stateIn(vm.viewModelScope, SharingStarted.WhileSubscribed(5_000), initial)

data class E1rmState(
    val exercise: ExerciseEntity? = null,
    val points: List<E1rmPoint> = emptyList(),
    val hasAnyData: Boolean = false,
)

data class MuscleBar(val muscleId: Long, val name: String, val sets: Double, val volumeKg: Double)

data class WeeklyLoadState(
    val weekStart: LocalDate = LocalDate.now(),
    val bars: List<MuscleBar> = emptyList(),
    /** Weighted sets per week, oldest first, for the selected muscle or all muscles together. */
    val trend: List<Pair<LocalDate, Double>> = emptyList(),
    val trendMuscle: String? = null,
    val isCurrentWeek: Boolean = true,
    val firstYear: Int = LocalDate.now().year,
)

enum class ExerciseMetric(val label: String) { SETS("Sets"), VOLUME("Volume") }

data class ExerciseLoadState(
    val exercise: ExerciseEntity? = null,
    /** Oldest first, empty weeks included. */
    val weeks: List<ExerciseWeek> = emptyList(),
    val hasAnyData: Boolean = false,
)

data class BodyweightState(
    val entries: List<BodyweightEntryEntity> = emptyList(),
    val points: List<BodyweightPoint> = emptyList(),
    val average: List<BodyweightPoint> = emptyList(),
    val changeKg: Double? = null,
)

@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class StatsViewModel @Inject constructor(
    private val stats: StatsRepository,
    private val library: LibraryRepository,
    private val bodyweight: BodyweightRepository,
    settingsRepository: SettingsRepository,
) : ViewModel() {
    val settings: StateFlow<Settings> = settingsRepository.settings.state(this, Settings())
    val exercises: StateFlow<List<ExerciseEntity>> = library.observeExercises(includeArchived = true).state(this, emptyList())

    private val selectedExercise = MutableStateFlow<Long?>(null)

    val period = MutableStateFlow(ChartRange.ALL)

    val e1rm: StateFlow<E1rmState> = combine(selectedExercise, exercises, settingsRepository.settings) { id, list, s ->
        Triple(id, list, s)
    }.flatMapLatest { (id, list, s) ->
        val exercise = list.firstOrNull { it.id == id } ?: return@flatMapLatest flowOf(E1rmState())
        combine(stats.observeCompletedSetsForExercise(exercise.id), period) { rows, p ->
            val inputs = rows.map { E1rmSetInput(it.sessionId, it.localDate, it.weightKg, it.reps, it.isWarmup) }
            val all = E1rmCalculator.points(inputs, E1rmFormulas.of(s.e1rmFormula))
            val today = LocalDate.now()
            E1rmState(exercise, all.filter { p.includes(it.date, today) }, all.isNotEmpty())
        }
    }.state(this, E1rmState())

    fun selectExercise(id: Long) { selectedExercise.value = id }

    private val selectedWeekDate = MutableStateFlow(LocalDate.now())
    private val trendMuscle = MutableStateFlow<Long?>(null)

    /** Range of the muscle trend chart, counted back from the selected week. */
    val trendRange = MutableStateFlow(ChartRange.THREE_MONTHS)

    val weeklyLoad: StateFlow<WeeklyLoadState> = combine(
        selectedWeekDate,
        settingsRepository.settings.map { it.weekStart },
        trendRange,
        stats.observeOldestCompletedSessionDate(),
    ) { date, weekStart, range, oldest ->
        val week = WeeklyLoadCalculator.weekStartOf(date, weekStart)
        val first = (range.startDate(week) ?: oldest ?: week).coerceAtMost(week)
        weeklyFlow(week, weekStart, WeeklyLoadCalculator.weekStartOf(first, weekStart)).map { state ->
            state.copy(
                isCurrentWeek = week >= WeeklyLoadCalculator.weekStartOf(LocalDate.now(), weekStart),
                firstYear = oldest?.year ?: LocalDate.now().year,
            )
        }
    }
        .flatMapLatest { it }
        .state(this, WeeklyLoadState())

    private fun weeklyFlow(week: LocalDate, weekStart: DayOfWeek, from: LocalDate): Flow<WeeklyLoadState> {
        val trendWeeks = ChronoUnit.WEEKS.between(from, week) + 1
        return combine(
            stats.observeCompletedSetsInRange(from, week.plusDays(6)),
            library.observeAllMappings(),
            library.observeMuscles(includeArchived = true),
            trendMuscle,
        ) { rows, mappings, muscles, trendId ->
            val targets = muscleTargets(mappings)
            val names = muscles.associate { it.id to it.name }
            val inputs = rows.map { LoadSetInput(it.localDate, it.exerciseId, it.weightKg, it.reps, it.isWarmup) }
            val weeks = WeeklyLoadCalculator.weekly(inputs, targets, weekStart).associateBy { it.weekStart }
            val bars = weeks[week]?.muscles?.values.orEmpty()
                .map { MuscleBar(it.muscleId, names[it.muscleId] ?: "?", it.weightedSets, it.volumeKg) }
                .sortedByDescending { it.sets }
            val trend = (0 until trendWeeks).map { i ->
                val w = from.plusWeeks(i)
                val m = weeks[w]?.muscles.orEmpty()
                w to if (trendId == null) m.values.sumOf { it.weightedSets } else m[trendId]?.weightedSets ?: 0.0
            }
            WeeklyLoadState(week, bars, trend, trendId?.let { names[it] })
        }
    }

    fun shiftWeek(weeks: Long) { selectWeek(selectedWeekDate.value.plusWeeks(weeks)) }
    fun selectWeek(date: LocalDate) { selectedWeekDate.value = WeekPicker.clampToToday(date, LocalDate.now()) }
    fun selectTrendMuscle(id: Long?) { trendMuscle.value = if (trendMuscle.value == id) null else id }

    private val loadExercise = MutableStateFlow<Long?>(null)
    val loadMetric = MutableStateFlow(ExerciseMetric.SETS)
    val loadRange = MutableStateFlow(ChartRange.THREE_MONTHS)

    val exerciseLoad: StateFlow<ExerciseLoadState> = combine(loadExercise, exercises) { id, list ->
        list.firstOrNull { it.id == id }
    }.flatMapLatest { exercise ->
        if (exercise == null) return@flatMapLatest flowOf(ExerciseLoadState())
        combine(
            stats.observeCompletedSetsForExercise(exercise.id),
            settingsRepository.settings.map { it.weekStart },
            loadRange,
        ) { rows, weekStart, range ->
            val today = LocalDate.now()
            val inputs = rows.map { LoadSetInput(it.localDate, it.exerciseId, it.weightKg, it.reps, it.isWarmup) }
            val working = inputs.filter { !it.warmup }
            val from = range.startDate(today) ?: working.minOfOrNull { it.date } ?: today
            ExerciseLoadState(
                exercise,
                ExerciseWeeklyCalculator.weekly(inputs, weekStart, from, today),
                working.isNotEmpty(),
            )
        }
    }.state(this, ExerciseLoadState())

    fun selectLoadExercise(id: Long) { loadExercise.value = id }

    val range = MutableStateFlow(ChartRange.THREE_MONTHS)
    val fromZero = MutableStateFlow(false)

    val bodyweightState: StateFlow<BodyweightState> = combine(bodyweight.observeAll(), range) { entries, r ->
        val today = LocalDate.now()
        val all = entries.map { BodyweightPoint(it.localDate, it.weightKg) }
        val inRange = BodyweightTrend.filter(all, r, today)
        val dates = inRange.map { it.date }.toSet()
        BodyweightState(
            entries = entries.sortedByDescending { it.localDate },
            points = inRange,
            average = BodyweightTrend.movingAverage(all).filter { it.date in dates },
            changeKg = BodyweightTrend.change(all, r, today),
        )
    }.state(this, BodyweightState())

    fun logBodyweight(date: LocalDate, kg: Double) = viewModelScope.launch { bodyweight.upsert(date, kg) }
    fun editBodyweight(id: Long, date: LocalDate, kg: Double) = viewModelScope.launch { bodyweight.edit(id, date, kg) }
    fun deleteBodyweight(id: Long) = viewModelScope.launch { bodyweight.delete(id) }

    companion object { const val TREND_WEEKS = 12L }
}
