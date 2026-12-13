package com.stracker.app.ui.workout

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.db.SessionExerciseWithSets
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.SessionRepository
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.rest.RestDuration
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import com.stracker.app.ui.common.DecimalField
import com.stracker.app.ui.common.IntField
import com.stracker.app.ui.common.LogChip
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.RestPickerDialog
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.StepperField
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.math.RoundingMode

/** Edit operations shared by the active workout and a past session; every call writes at once. */
abstract class SessionEditViewModel(
    protected val sessions: SessionRepository,
    library: LibraryRepository,
    settings: SettingsRepository,
) : ViewModel() {
    val unit: StateFlow<WeightUnit> = settings.settings.map { it.unit }
        .stateIn(viewModelScope, SharingStarted.Eagerly, WeightUnit.KG)

    val defaultRestSeconds: StateFlow<Int> = settings.settings.map { it.defaultRestSeconds }
        .stateIn(viewModelScope, SharingStarted.Eagerly, 120)

    val exercisePicker: StateFlow<List<PickerItem>> = library.observeExercises()
        .map { list -> list.map { PickerItem(it.id, it.name) } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private fun launch(block: suspend () -> Unit) {
        viewModelScope.launch { block() }
    }

    fun updateSet(set: SetEntryEntity) = launch { sessions.updateSet(set) }
    fun addSet(sessionExerciseId: Long) = launch { sessions.addSet(sessionExerciseId) }
    fun removeSet(setId: Long) = launch { sessions.removeSet(setId) }
    fun moveSet(setId: Long, delta: Int) = launch { sessions.moveSet(setId, delta) }
    fun addExercise(sessionId: Long, exerciseId: Long) = launch { sessions.addExercise(sessionId, exerciseId) }
    fun replaceExercise(sessionExerciseId: Long, exerciseId: Long) =
        launch { sessions.replaceExercise(sessionExerciseId, exerciseId) }
    fun removeExercise(sessionExerciseId: Long) = launch { sessions.removeExercise(sessionExerciseId) }
    fun moveExercise(sessionExerciseId: Long, delta: Int) = launch { sessions.moveExercise(sessionExerciseId, delta) }
    fun setNotes(sessionId: Long, notes: String) = launch { sessions.setNotes(sessionId, notes) }
    fun setRestSeconds(sessionExerciseId: Long, seconds: Int?) =
        launch { sessions.setRestSeconds(sessionExerciseId, seconds) }

    fun setCompleted(exercise: SessionExerciseWithSets, set: SetEntryEntity, completed: Boolean) {
        updateSet(set.copy(isCompleted = completed))
        if (completed && !set.isCompleted) onSetCompleted(exercise, set)
    }

    open fun onSetCompleted(exercise: SessionExerciseWithSets, set: SetEntryEntity) {}
}

// Rounded so the field shows the same number it was given, e.g. 225 lb stays 225 after the kg round trip.
private fun displayWeight(kg: Double?, unit: WeightUnit): Double? = kg?.let {
    BigDecimal.valueOf(Units.toDisplay(it, unit)).setScale(2, RoundingMode.HALF_UP).toDouble()
}

/**
 * Adds the exercises of a session as list items, followed by an "Add exercise" button.
 * [previous] holds, per exercise ID, the completed sets of its last finished session, shown as "Last:" per set.
 */
fun LazyListScope.sessionEditorItems(
    sessionId: Long,
    exercises: List<SessionExerciseWithSets>,
    notes: String,
    unit: WeightUnit,
    picker: List<PickerItem>,
    vm: SessionEditViewModel,
    showCompleted: Boolean,
    previous: Map<Long, List<SetEntryEntity>> = emptyMap(),
) {
    items(exercises, key = { it.sessionExercise.id }) { ex ->
        ExerciseBlock(
            ex, unit, picker, vm, showCompleted, previous[ex.exercise.id].orEmpty(),
            isFirst = ex === exercises.first(), isLast = ex === exercises.last(),
        )
    }
    item(key = "add-exercise") {
        var picking by remember { mutableStateOf(false) }
        TextButton(onClick = { picking = true }, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)) {
            Icon(Icons.Filled.Add, contentDescription = null)
            Text("Add exercise")
        }
        if (picking) {
            PickerDialog(
                title = "Add exercise", items = picker,
                onPick = { vm.addExercise(sessionId, it); picking = false },
                onDismiss = { picking = false },
            )
        }
    }
    item(key = "notes") {
        // Local state keyed to the session only, so the database echo of each keystroke does not reset the cursor.
        var text by remember(sessionId) { mutableStateOf(notes) }
        OutlinedTextField(
            value = text,
            onValueChange = { text = it; vm.setNotes(sessionId, it) },
            label = { Text("Notes") },
            minLines = 3,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
        )
    }
}

@Composable
private fun ExerciseBlock(
    ex: SessionExerciseWithSets,
    unit: WeightUnit,
    picker: List<PickerItem>,
    vm: SessionEditViewModel,
    showCompleted: Boolean,
    previous: List<SetEntryEntity>,
    isFirst: Boolean,
    isLast: Boolean,
) {
    var menu by remember { mutableStateOf(false) }
    var replacing by remember { mutableStateOf(false) }
    var pickingRest by remember { mutableStateOf(false) }
    val defaultRest by vm.defaultRestSeconds.collectAsStateWithLifecycle()
    val rest = ex.sessionExercise.restSeconds
    val seId = ex.sessionExercise.id
    val compound = ex.exercise.type == ExerciseType.COMPOUND
    var showRpe by rememberSaveable(seId) { mutableStateOf(ex.sets.any { it.rpe != null }) }
    RuleBlock(
        modifier = Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 4.dp, end = 8.dp),
        active = compound,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Column(Modifier.weight(1f)) {
                Text(ex.exercise.name, style = MaterialTheme.typography.titleMedium)
                if (compound) {
                    // Italic marks the default rest from Settings rather than one set for this exercise.
                    MonoText(
                        "Rest ${RestDuration.format(rest ?: defaultRest)}",
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontStyle = if (rest == null) FontStyle.Italic else FontStyle.Normal,
                        ),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            LogChip("RPE", selected = showRpe, onClick = { showRpe = !showRpe })
            Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Exercise options") }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    if (!isFirst) DropdownMenuItem({ Text("Move up") }, { menu = false; vm.moveExercise(seId, -1) })
                    if (!isLast) DropdownMenuItem({ Text("Move down") }, { menu = false; vm.moveExercise(seId, 1) })
                    if (compound) DropdownMenuItem({ Text("Rest time") }, { menu = false; pickingRest = true })
                    DropdownMenuItem({ Text("Replace exercise") }, { menu = false; replacing = true })
                    DropdownMenuItem({ Text("Remove exercise") }, { menu = false; vm.removeExercise(seId) })
                }
            }
        }
        Row(
            Modifier.padding(start = 8.dp, end = 8.dp, top = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            LogLabel("Set", Modifier.width(40.dp))
            LogLabel("Weight (${Units.label(unit)})", Modifier.weight(1.6f))
            LogLabel("Reps", Modifier.weight(0.7f))
            if (showRpe) LogLabel("RPE", Modifier.weight(0.6f))
            if (showCompleted) LogLabel("Done")
        }
        ex.sets.forEachIndexed { i, set ->
            SetRow(i, set, ex.sets.size, unit, vm, showCompleted, showRpe, previous.getOrNull(i)) {
                vm.setCompleted(ex, set, it)
            }
        }
        TextButton(onClick = { vm.addSet(seId) }, contentPadding = PaddingValues(horizontal = 8.dp)) {
            Icon(Icons.Filled.Add, contentDescription = null)
            Text("Add set")
        }
    }
    if (pickingRest) {
        RestPickerDialog(
            title = "Rest time",
            current = rest,
            defaultSeconds = defaultRest,
            onPick = { vm.setRestSeconds(seId, it); pickingRest = false },
            onDismiss = { pickingRest = false },
        )
    }
    if (replacing) {
        PickerDialog(
            title = "Replace exercise", items = picker,
            onPick = { vm.replaceExercise(seId, it); replacing = false },
            onDismiss = { replacing = false },
        )
    }
}

@Composable
private fun SetRow(
    index: Int,
    set: SetEntryEntity,
    count: Int,
    unit: WeightUnit,
    vm: SessionEditViewModel,
    showCompleted: Boolean,
    showRpe: Boolean,
    previous: SetEntryEntity?,
    onCompletedChange: (Boolean) -> Unit,
) {
    var menu by remember { mutableStateOf(false) }
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
    ) {
        Box(Modifier.width(48.dp)) {
            TextButton(onClick = { menu = true }, contentPadding = PaddingValues(0.dp)) {
                MonoText(
                    if (set.isWarmup) "W" else "${index + 1}",
                    style = MaterialTheme.typography.bodyLarge,
                    color = if (set.isWarmup) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.primary,
                )
            }
            DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                DropdownMenuItem(
                    { Text(if (set.isWarmup) "Mark as working set" else "Mark as warmup") },
                    { menu = false; vm.updateSet(set.copy(isWarmup = !set.isWarmup)) },
                )
                if (index > 0) DropdownMenuItem({ Text("Move up") }, { menu = false; vm.moveSet(set.id, -1) })
                if (index < count - 1) DropdownMenuItem({ Text("Move down") }, { menu = false; vm.moveSet(set.id, 1) })
                DropdownMenuItem({ Text("Delete set") }, { menu = false; vm.removeSet(set.id) })
            }
        }
        StepperField(
            value = displayWeight(set.weightKg, unit),
            step = Units.step(unit),
            onValueChange = { v -> vm.updateSet(set.copy(weightKg = v?.let { Units.fromDisplay(it, unit) })) },
            modifier = Modifier.weight(1.6f),
        )
        IntField(
            value = set.reps.takeIf { it > 0 },
            onValueChange = { vm.updateSet(set.copy(reps = it ?: 0)) },
            modifier = Modifier.weight(0.7f),
        )
        if (showRpe) {
            DecimalField(
                value = set.rpe,
                onValueChange = { vm.updateSet(set.copy(rpe = it?.coerceIn(1.0, 10.0))) },
                modifier = Modifier.weight(0.6f),
            )
        }
        if (showCompleted) {
            Checkbox(checked = set.isCompleted, onCheckedChange = onCompletedChange)
        }
    }
    if (previous != null) {
        MonoText(
            "Last: ${formatPrevious(previous, unit)}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(start = 56.dp, bottom = 4.dp),
        )
    }
    HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outlineVariant)
}

private fun formatPrevious(set: SetEntryEntity, unit: WeightUnit): String {
    val load = set.weightKg?.let { "${Units.formatWithUnit(it, unit)} × ${set.reps}" } ?: "${set.reps} reps"
    return set.rpe?.let { "$load · RPE ${Units.formatNumber(it)}" } ?: load
}
