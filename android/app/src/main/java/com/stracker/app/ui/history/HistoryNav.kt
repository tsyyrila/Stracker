package com.stracker.app.ui.history

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.composable
import androidx.navigation.navArgument
import com.stracker.app.data.db.SessionWithExercises
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.SessionRepository
import com.stracker.app.data.repo.TemplateRepository
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.RootActions
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.StatTile
import com.stracker.app.ui.common.StrackerTopBar
import com.stracker.app.ui.workout.SessionEditViewModel
import com.stracker.app.ui.workout.sessionEditorItems
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import javax.inject.Inject

object HistoryRoutes {
    const val ROOT = "history"
    const val SESSION = "history/session/{id}"
    fun session(id: Long) = "history/session/$id"
}

fun NavGraphBuilder.historyGraph(navController: NavHostController) {
    composable(HistoryRoutes.ROOT) { HistoryListScreen(navController) }
    composable(
        HistoryRoutes.SESSION,
        arguments = listOf(navArgument("id") { type = NavType.LongType }),
    ) { SessionDetailScreen(navController) }
}

private val dateFormat = DateTimeFormatter.ofPattern("EEE d MMM yyyy")
private val rowDateFormat = DateTimeFormatter.ofPattern("dd MMM EEE")
private val timeFormat = DateTimeFormatter.ofPattern("HH:mm")

data class HistoryRow(
    val id: Long,
    val title: String,
    val date: LocalDate,
    val sets: Int,
    val volume: String,
    val notesLine: String?,
)

data class HistoryYear(val year: Int, val rows: List<HistoryRow>)

private fun title(s: SessionWithExercises, names: Map<Long, String>): String =
    s.session.templateId?.let { names[it] } ?: if (s.session.templateId == null) "Freestyle" else "Workout"

private fun firstNotesLine(notes: String): String? =
    notes.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }

private fun workSets(s: SessionWithExercises) =
    s.exercises.flatMap { it.sets }.filter { it.isCompleted && !it.isWarmup }

private fun volumeKg(s: SessionWithExercises): Double = workSets(s).sumOf { (it.weightKg ?: 0.0) * it.reps }

// CSV imports carry no real times (start and finish coincide), so under a minute counts as no duration.
private fun minutes(s: SessionWithExercises): Long? {
    val finished = s.session.finishedAt ?: return null
    return Duration.between(s.session.startedAt, finished).toMinutes().takeIf { it >= 1 }
}

private fun setsLabel(n: Int) = if (n == 1) "1 set" else "$n sets"

private fun row(s: SessionWithExercises, names: Map<Long, String>, unit: WeightUnit): HistoryRow = HistoryRow(
    id = s.session.id,
    title = title(s, names),
    date = s.session.localDate,
    sets = workSets(s).size,
    volume = Units.formatVolume(volumeKg(s), unit),
    notesLine = firstNotesLine(s.session.notes),
)

@HiltViewModel
class HistoryViewModel @Inject constructor(
    sessions: SessionRepository,
    templates: TemplateRepository,
    settings: SettingsRepository,
) : ViewModel() {
    // The DAO returns sessions newest first, so years and the rows within them keep that order.
    val years: StateFlow<List<HistoryYear>?> = combine(
        sessions.observeFinishedWithExercises(),
        templates.observeTemplates(includeArchived = true),
        settings.settings,
    ) { list, ts, st ->
        val names = ts.associate { it.id to it.name }
        list.map { row(it, names, st.unit) }
            .groupBy { it.date.year }
            .map { (year, rows) -> HistoryYear(year, rows) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)
}

@Composable
private fun HistoryListScreen(navController: NavHostController, vm: HistoryViewModel = hiltViewModel()) {
    val years by vm.years.collectAsStateWithLifecycle()
    // IntArray keeps the open years Bundle-saveable, so they survive rotation and the trip to a session detail.
    var openYears by rememberSaveable { mutableStateOf(intArrayOf()) }
    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(title = "History", actions = { RootActions(navController) })
        val list = years ?: return@Column
        if (list.isEmpty()) {
            EmptyState("No finished workouts yet")
            return@Column
        }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 16.dp)) {
            list.forEach { y ->
                val open = y.year in openYears
                item(key = "year-${y.year}") {
                    YearHeader(y.year, y.rows.size, open) {
                        openYears = if (open) openYears.filter { it != y.year }.toIntArray() else openYears + y.year
                    }
                }
                if (open) {
                    items(y.rows, key = { it.id }) { row ->
                        SessionRow(row) { navController.navigate(HistoryRoutes.session(row.id)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun YearHeader(year: Int, count: Int, open: Boolean, onClick: () -> Unit) {
    RuleBlock(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 4.dp), active = open) {
        Row(
            Modifier.fillMaxWidth().clickable(onClick = onClick).padding(start = 12.dp, end = 16.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(year.toString(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Spacer(Modifier.weight(1f))
            MonoText(
                if (count == 1) "1 workout" else "$count workouts",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall,
            )
            Spacer(Modifier.width(8.dp))
            Icon(
                if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                contentDescription = if (open) "Collapse $year" else "Expand $year",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun SessionRow(row: HistoryRow, onClick: () -> Unit) {
    LogRow(onClick = onClick) {
        Column(Modifier.weight(1f).padding(vertical = 2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                MonoText(row.date.format(rowDateFormat), color = MaterialTheme.colorScheme.primary)
                Spacer(Modifier.width(12.dp))
                Text(
                    row.title,
                    style = MaterialTheme.typography.bodyMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
            }
            row.notesLine?.let {
                Text(
                    it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Spacer(Modifier.width(8.dp))
        MonoText(
            "${setsLabel(row.sets)} · ${row.volume}",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodySmall,
        )
    }
}

@HiltViewModel
class SessionDetailViewModel @Inject constructor(
    savedState: SavedStateHandle,
    sessions: SessionRepository,
    library: LibraryRepository,
    settings: SettingsRepository,
    templates: TemplateRepository,
) : SessionEditViewModel(sessions, library, settings) {
    val id: Long = checkNotNull(savedState.get<Long>("id"))

    val session: StateFlow<SessionWithExercises?> = sessions.observeSession(id)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val title: StateFlow<String> = combine(session, templates.observeTemplates(includeArchived = true)) { s, ts ->
        s?.let { title(it, ts.associate { t -> t.id to t.name }) } ?: ""
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), "")

    fun delete(onDone: () -> Unit) = viewModelScope.launch {
        sessions.deleteSession(id)
        onDone()
    }
}

private fun whenLine(s: SessionWithExercises): String {
    val date = s.session.localDate.format(dateFormat)
    val finished = s.session.finishedAt
    if (finished == null || minutes(s) == null) return date
    val zone = ZoneId.systemDefault()
    return "$date · ${s.session.startedAt.atZone(zone).format(timeFormat)}–${finished.atZone(zone).format(timeFormat)}"
}

@Composable
private fun SessionSummary(s: SessionWithExercises, unit: WeightUnit) {
    RuleBlock(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 8.dp, end = 16.dp)) {
        MonoText(whenLine(s), color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile(minutes(s)?.toString() ?: "–", "minutes", Modifier.weight(1f))
            StatTile(workSets(s).size.toString(), "sets", Modifier.weight(1f))
            StatTile(Units.formatVolume(volumeKg(s), unit), "volume", Modifier.weight(1f))
        }
    }
}

@Composable
private fun SessionDetailScreen(navController: NavHostController, vm: SessionDetailViewModel = hiltViewModel()) {
    val session by vm.session.collectAsStateWithLifecycle()
    val title by vm.title.collectAsStateWithLifecycle()
    val unit by vm.unit.collectAsStateWithLifecycle()
    val picker by vm.exercisePicker.collectAsStateWithLifecycle()
    var confirmDelete by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(
            title = title,
            onBack = { navController.popBackStack() },
            actions = {
                IconButton(onClick = { confirmDelete = true }) { Icon(Icons.Filled.Delete, "Delete session") }
            },
        )
        val s = session ?: return@Column
        LazyColumn(Modifier.fillMaxSize()) {
            item(key = "summary") { SessionSummary(s, unit) }
            sessionEditorItems(s.session.id, s.exercises, s.session.notes, unit, picker, vm, showCompleted = true)
        }
    }
    if (confirmDelete) {
        ConfirmDialog(
            title = "Delete workout",
            text = "Delete this workout from history? This cannot be undone.",
            confirmLabel = "Delete",
            onConfirm = { confirmDelete = false; vm.delete { navController.popBackStack() } },
            onDismiss = { confirmDelete = false },
        )
    }
}
