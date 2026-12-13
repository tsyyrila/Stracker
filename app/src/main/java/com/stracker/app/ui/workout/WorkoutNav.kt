package com.stracker.app.ui.workout

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.stracker.app.data.db.SessionExerciseWithSets
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.settings.Settings
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.rest.RestTimerState
import com.stracker.app.timer.RestTimer
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.SharedFlow
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import com.stracker.app.data.db.SessionWithExercises
import com.stracker.app.data.db.TemplateExerciseWithSets
import com.stracker.app.data.db.dao.FinishedSessionSummary
import com.stracker.app.domain.load.WeeklyLoadCalculator
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import kotlinx.coroutines.flow.flowOf
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.ProgramRepository
import com.stracker.app.data.repo.SessionRepository
import com.stracker.app.data.repo.TemplateRepository
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.PrimaryButton
import com.stracker.app.ui.common.QuietButton
import com.stracker.app.ui.common.RootActions
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.StrackerTopBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale
import javax.inject.Inject

object WorkoutRoutes { const val ROOT = "workout" }

fun NavGraphBuilder.workoutGraph(navController: NavHostController) {
    composable(WorkoutRoutes.ROOT) { WorkoutScreen(navController) }
}

data class IdleState(
    val programName: String?,
    val next: WorkoutTemplateEntity?,
    val others: List<WorkoutTemplateEntity>,
    /** 1-based slot of [next] in the rotation. */
    val position: Int = 0,
    val slotCount: Int = 0,
)

data class WeekDay(val date: LocalDate, val trained: Boolean, val today: Boolean)

sealed interface WorkoutUiState {
    data object Loading : WorkoutUiState
    data class Idle(val idle: IdleState) : WorkoutUiState
    data class Active(val session: SessionWithExercises, val templateName: String?) : WorkoutUiState
}

@HiltViewModel
class WorkoutViewModel @Inject constructor(
    sessions: SessionRepository,
    library: LibraryRepository,
    settings: SettingsRepository,
    private val programs: ProgramRepository,
    private val templates: TemplateRepository,
    private val restTimer: RestTimer,
) : SessionEditViewModel(sessions, library, settings) {
    val restState: StateFlow<RestTimerState?> = restTimer.state

    private val restSettings: StateFlow<Settings> = settings.settings
        .stateIn(viewModelScope, SharingStarted.Eagerly, Settings())

    private val _notificationPrompt = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
    /** Emits when a rest starts, so the screen can ask for the notification permission. */
    val notificationPrompt: SharedFlow<Unit> = _notificationPrompt

    // Kept for the life of the workout screen so a denial is not asked again on every set.
    var notificationPermissionAsked = false

    /** Completed sets of each exercise in the session, from its last finished session, by exercise ID. */
    @OptIn(ExperimentalCoroutinesApi::class)
    val previousSets: StateFlow<Map<Long, List<SetEntryEntity>>> = sessions.observeInProgress()
        .map { s -> s?.exercises?.map { it.exercise.id }?.distinct()?.sorted().orEmpty() }
        .distinctUntilChanged()
        .flatMapLatest { ids -> sessions.observePreviousSets(ids) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyMap())

    override fun onSetCompleted(exercise: SessionExerciseWithSets, set: SetEntryEntity) {
        val s = restSettings.value
        if (!s.restTimerEnabled || exercise.exercise.type == ExerciseType.ISOLATION) return
        restTimer.start(exercise.sessionExercise.restSeconds ?: s.defaultRestSeconds, exercise.exercise.name)
        _notificationPrompt.tryEmit(Unit)
    }

    fun adjustRest(deltaSeconds: Int) = restTimer.adjust(deltaSeconds)
    fun skipRest() = restTimer.skip()

    val state: StateFlow<WorkoutUiState> = combine(
        sessions.observeInProgress(),
        programs.observeActiveProgram(),
        templates.observeTemplates(includeArchived = true),
    ) { session, program, allTemplates ->
        val byId = allTemplates.associateBy { it.id }
        if (session != null) {
            WorkoutUiState.Active(session, session.session.templateId?.let { byId[it]?.name })
        } else {
            val nextId = program?.slots?.getOrNull(program.program.nextPosition)?.templateId
            val next = nextId?.let { byId[it] }
            WorkoutUiState.Idle(
                IdleState(
                    programName = program?.program?.name,
                    next = next,
                    others = allTemplates.filter { !it.archived && it.id != next?.id },
                    position = (program?.program?.nextPosition ?: -1) + 1,
                    slotCount = program?.slots?.size ?: 0,
                ),
            )
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), WorkoutUiState.Loading)

    /** Exercises of the template offered next, for the preview shown before the workout is started. */
    @OptIn(ExperimentalCoroutinesApi::class)
    val nextPreview: StateFlow<List<TemplateExerciseWithSets>> = state
        .map { (it as? WorkoutUiState.Idle)?.idle?.next?.id }
        .distinctUntilChanged()
        .flatMapLatest { id -> if (id == null) flowOf(emptyList()) else templates.observeTemplate(id).map { it?.exercises.orEmpty() } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** The last finished session started from the template offered next, or null when there is none. */
    @OptIn(ExperimentalCoroutinesApi::class)
    val lastOfNext: StateFlow<FinishedSessionSummary?> = state
        .map { (it as? WorkoutUiState.Idle)?.idle?.next?.id }
        .distinctUntilChanged()
        .flatMapLatest { id -> if (id == null) flowOf(null) else sessions.observeLastFinishedFromTemplate(id) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    // Today is taken when the flow starts; the screen resubscribes when it is shown again.
    @OptIn(ExperimentalCoroutinesApi::class)
    val week: StateFlow<List<WeekDay>> = settings.settings
        .map { it.weekStart }
        .distinctUntilChanged()
        .flatMapLatest { weekStart ->
            val today = LocalDate.now()
            val start = WeeklyLoadCalculator.weekStartOf(today, weekStart)
            sessions.observeFinishedDates(start, start.plusDays(6)).map { trained ->
                (0L..6L).map { start.plusDays(it) }.map { WeekDay(it, it in trained, it == today) }
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    fun startTemplate(id: Long) = viewModelScope.launch { sessions.startFromTemplate(id) }
    fun startFreestyle() = viewModelScope.launch { sessions.startFreestyle() }
    fun skip() = viewModelScope.launch { programs.skip() }
    fun finish(id: Long) = viewModelScope.launch {
        restTimer.cancel()
        sessions.finish(id)
    }
    fun discard(id: Long) = viewModelScope.launch {
        restTimer.cancel()
        sessions.discard(id)
    }
}

@Composable
private fun WorkoutScreen(navController: NavHostController, vm: WorkoutViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    when (val s = state) {
        WorkoutUiState.Loading -> Column(Modifier.fillMaxSize()) {
            StrackerTopBar(title = "Workout", actions = { RootActions(navController) })
        }
        is WorkoutUiState.Idle -> IdleScreen(navController, s.idle, vm)
        is WorkoutUiState.Active -> ActiveScreen(s, vm)
    }
}

@Composable
private fun IdleScreen(navController: NavHostController, idle: IdleState, vm: WorkoutViewModel) {
    val preview by vm.nextPreview.collectAsStateWithLifecycle()
    val last by vm.lastOfNext.collectAsStateWithLifecycle()
    val week by vm.week.collectAsStateWithLifecycle()
    var pickingTemplate by remember { mutableStateOf(false) }
    val unit by vm.unit.collectAsStateWithLifecycle()
    val next = idle.next
    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(title = "Workout", actions = { RootActions(navController) })
        LazyColumn(Modifier.fillMaxSize()) {
            item(key = "week") {
                WeekStrip(week, Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 16.dp))
            }
            if (next == null) {
                item(key = "no-next") {
                    Column {
                        LogLabel(idle.programName?.let { "Next · $it" } ?: "Next", Modifier.padding(horizontal = 16.dp))
                        EmptyState(if (idle.programName == null) "No active program" else "The active program has no templates")
                    }
                }
            } else {
                item(key = "next") {
                    RuleBlock(Modifier.fillMaxWidth().padding(end = 16.dp, bottom = 4.dp)) {
                        LogLabel("Next · ${idle.programName.orEmpty()} ${idle.position}/${idle.slotCount}")
                        Text(next.name, style = MaterialTheme.typography.headlineSmall)
                    }
                }
                items(preview, key = { it.templateExercise.id }) { te ->
                    LogRow {
                        Text(te.exercise.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                        MonoText(previewSummary(te, unit), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                item(key = "start") {
                    Column(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 16.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            PrimaryButton("Start workout", onClick = { vm.startTemplate(next.id) }, modifier = Modifier.weight(1f))
                            QuietButton("Skip", onClick = { vm.skip() })
                        }
                        last?.let {
                            MonoText(
                                lastSessionLine(next.name, it, unit),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(top = 8.dp),
                            )
                        }
                    }
                }
            }
            item(key = "other") {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 24.dp, bottom = 16.dp),
                ) {
                    QuietButton(
                        "Choose a template",
                        onClick = { pickingTemplate = true },
                        enabled = idle.others.isNotEmpty(),
                        modifier = Modifier.weight(1f),
                    )
                    QuietButton("Freestyle", onClick = { vm.startFreestyle() }, modifier = Modifier.weight(1f))
                }
            }
        }
    }
    if (pickingTemplate) {
        PickerDialog(
            title = "Start a template",
            items = idle.others.map { PickerItem(it.id, it.name) },
            onPick = { pickingTemplate = false; vm.startTemplate(it) },
            onDismiss = { pickingTemplate = false },
        )
    }
}

// "3 × 5 @ 75% · 97.5 kg" when every set is the same, otherwise the sets one by one.
private fun previewSummary(te: TemplateExerciseWithSets, unit: WeightUnit): String {
    val sets = te.sets
    if (sets.isEmpty()) return "No sets"
    val usesPercent = te.exercise.type == ExerciseType.COMPOUND && sets.any { it.percentOf1rm != null }
    fun one(reps: Int, pct: Double?) =
        if (usesPercent && pct != null) "$reps @ ${Units.formatNumber(pct)}%" else "$reps"
    val first = sets.first()
    val uniform = sets.all { it.reps == first.reps && (!usesPercent || it.percentOf1rm == first.percentOf1rm) }
    if (!uniform) return sets.joinToString(", ") { one(it.reps, it.percentOf1rm) }
    val oneRm = te.exercise.oneRmKg
    val pct = first.percentOf1rm
    val weight = if (usesPercent && oneRm != null && pct != null) {
        " · " + Units.formatWithUnit(Units.roundToStep(oneRm * pct / 100.0, unit), unit)
    } else {
        ""
    }
    return "${sets.size} × ${one(first.reps, pct)}$weight"
}

private val lastDateFormat = DateTimeFormatter.ofPattern("EEE d MMM")

// "Last Upper A · Tue 8 Dec · 52 min · 9.8 t"; duration left out under a minute, volume when nothing was lifted.
private fun lastSessionLine(template: String, s: FinishedSessionSummary, unit: WeightUnit): String {
    val parts = mutableListOf("Last $template", s.localDate.format(lastDateFormat))
    val minutes = Duration.between(s.startedAt, s.finishedAt).toMinutes()
    if (minutes >= 1) parts += if (minutes < 60) "$minutes min" else "${minutes / 60} h ${"%02d".format(minutes % 60)} min"
    if (s.volumeKg > 0.0) parts += Units.formatVolume(s.volumeKg, unit)
    return parts.joinToString(" · ")
}

@Composable
private fun WeekStrip(days: List<WeekDay>, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.extraSmall
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        days.forEach { day ->
            val box = when {
                day.trained -> Modifier.background(colors.primary, shape)
                day.today -> Modifier.border(1.dp, colors.primary, shape)
                else -> Modifier.background(colors.surfaceVariant, shape)
            }
            Box(Modifier.size(32.dp).then(box), contentAlignment = Alignment.Center) {
                Text(
                    day.date.dayOfWeek.getDisplayName(TextStyle.NARROW, Locale.getDefault()),
                    style = MaterialTheme.typography.labelMedium,
                    color = when {
                        day.trained -> colors.onPrimary
                        day.today -> colors.primary
                        else -> colors.onSurfaceVariant
                    },
                )
            }
        }
    }
}

@Composable
private fun ElapsedClock(startedAt: Instant, modifier: Modifier = Modifier) {
    val start = startedAt.toEpochMilli()
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(start) {
        while (true) {
            now = System.currentTimeMillis()
            // Wake on the next whole second since the start so the clock ticks evenly.
            delay(1000L - Math.floorMod(now - start, 1000L))
        }
    }
    val total = ((now - start) / 1000L).coerceAtLeast(0L)
    val h = total / 3600
    val m = total % 3600 / 60
    val s = total % 60
    MonoText(
        if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s),
        style = MaterialTheme.typography.titleMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier,
    )
}

@Composable
private fun ActiveScreen(state: WorkoutUiState.Active, vm: WorkoutViewModel) {
    val unit by vm.unit.collectAsStateWithLifecycle()
    val picker by vm.exercisePicker.collectAsStateWithLifecycle()
    var confirmFinish by remember { mutableStateOf(false) }
    var confirmDiscard by remember { mutableStateOf(false) }
    val restState by vm.restState.collectAsStateWithLifecycle()
    val previous by vm.previousSets.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    LaunchedEffect(vm) {
        vm.notificationPrompt.collect {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || vm.notificationPermissionAsked) return@collect
            val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
            if (!granted) {
                vm.notificationPermissionAsked = true
                permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }
    val session = state.session
    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(
            title = state.templateName ?: "Freestyle",
            actions = {
                ElapsedClock(session.session.startedAt, Modifier.padding(horizontal = 8.dp))
                TextButton(onClick = { confirmDiscard = true }) { Text("Discard") }
                TextButton(onClick = { confirmFinish = true }) { Text("Finish") }
            },
        )
        LazyColumn(Modifier.fillMaxWidth().weight(1f)) {
            if (session.exercises.isEmpty()) item { EmptyState("No exercises yet") }
            sessionEditorItems(
                session.session.id, session.exercises, session.session.notes, unit, picker, vm,
                showCompleted = true, previous = previous,
            )
        }
        RestTimerBar(restState, onAdjust = vm::adjustRest, onSkip = vm::skipRest)
    }
    if (confirmFinish) {
        val open = session.exercises.sumOf { e -> e.sets.count { !it.isCompleted } }
        ConfirmDialog(
            title = "Finish workout",
            text = if (open == 0) "Save this workout to history?"
            else "$open set(s) are not ticked off and will be removed. Finish anyway?",
            confirmLabel = "Finish",
            onConfirm = { confirmFinish = false; vm.finish(session.session.id) },
            onDismiss = { confirmFinish = false },
        )
    }
    if (confirmDiscard) {
        ConfirmDialog(
            title = "Discard workout",
            text = "Delete this workout and everything logged in it?",
            confirmLabel = "Discard",
            onConfirm = { confirmDiscard = false; vm.discard(session.session.id) },
            onDismiss = { confirmDiscard = false },
        )
    }
}
