package com.stracker.app.ui.program

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.stracker.app.data.db.TemplateExerciseWithSets
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.repo.RemoveResult
import com.stracker.app.data.repo.TemplateRepository
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.rest.RestDuration
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.DecimalField
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.IntField
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.QuietButton
import com.stracker.app.ui.common.RestPickerDialog
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.StrackerTopBar
import com.stracker.app.ui.common.TextInputDialog

private sealed interface ExercisePick {
    data object Add : ExercisePick
    data class Replace(val templateExerciseId: Long) : ExercisePick
}

@Composable
fun TemplateEditorScreen(
    onBack: () -> Unit,
    onOpenTemplate: (Long) -> Unit,
    vm: TemplateEditorViewModel = hiltViewModel(),
) {
    val template by vm.template.collectAsStateWithLifecycle()
    val exercises by vm.exercises.collectAsStateWithLifecycle()
    val settings by vm.settings.collectAsStateWithLifecycle()
    var renaming by rememberSaveable { mutableStateOf(false) }
    var removing by rememberSaveable { mutableStateOf(false) }
    var pick by remember { mutableStateOf<ExercisePick?>(null) }
    val t = template

    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(
            title = t?.template?.name ?: "Template",
            onBack = onBack,
            actions = {
                IconButton(onClick = { renaming = true }) { Icon(Icons.Filled.Edit, contentDescription = "Rename") }
                IconButton(onClick = { vm.duplicate(onOpenTemplate) }) {
                    Icon(Icons.Filled.ContentCopy, contentDescription = "Duplicate")
                }
                IconButton(onClick = { removing = true }) { Icon(Icons.Filled.Delete, contentDescription = "Delete") }
            },
        )
        if (t == null) return@Column
        LazyColumn(
            Modifier.fillMaxSize(),
            contentPadding = PaddingValues(top = 8.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (t.template.archived) {
                item {
                    Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "Archived: hidden from pickers.",
                            Modifier.weight(1f),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        TextButton(onClick = vm::restore) { Text("Restore") }
                    }
                }
            }
            if (t.exercises.isEmpty()) item { EmptyState("No exercises yet.") }
            itemsIndexed(t.exercises, key = { _, e -> e.templateExercise.id }) { index, te ->
                ExerciseBlock(
                    te = te,
                    unit = settings.unit,
                    defaultRestSeconds = settings.defaultRestSeconds,
                    canMoveUp = index > 0,
                    canMoveDown = index < t.exercises.lastIndex,
                    onMove = { vm.moveExercise(index, it) },
                    onReplace = { pick = ExercisePick.Replace(te.templateExercise.id) },
                    onRemove = { vm.removeExercise(te.templateExercise.id) },
                    vm = vm,
                )
            }
            item {
                QuietButton(
                    "Add exercise",
                    onClick = { pick = ExercisePick.Add },
                    modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp).fillMaxWidth(),
                )
            }
        }
    }

    if (renaming && t != null) {
        TextInputDialog(
            title = "Rename template",
            initial = t.template.name,
            label = "Name",
            onConfirm = { renaming = false; if (it.isNotBlank()) vm.rename(it) },
            onDismiss = { renaming = false },
        )
    }
    if (removing) {
        ConfirmDialog(
            title = "Delete template",
            text = "If a workout was started from this template it is archived instead. Otherwise it is deleted and removed from every program rotation.",
            confirmLabel = "Delete",
            onConfirm = {
                removing = false
                vm.remove { result -> if (result == RemoveResult.DELETED) onBack() }
            },
            onDismiss = { removing = false },
        )
    }
    pick?.let { p ->
        PickerDialog(
            title = if (p is ExercisePick.Add) "Add exercise" else "Replace exercise",
            items = exercises.map { PickerItem(it.id, it.name) },
            onPick = { id ->
                pick = null
                when (p) {
                    ExercisePick.Add -> vm.addExercise(id)
                    is ExercisePick.Replace -> vm.replaceExercise(p.templateExerciseId, id)
                }
            },
            onDismiss = { pick = null },
        )
    }
}

@Composable
private fun ExerciseBlock(
    te: TemplateExerciseWithSets,
    unit: WeightUnit,
    defaultRestSeconds: Int,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onMove: (Int) -> Unit,
    onReplace: () -> Unit,
    onRemove: () -> Unit,
    vm: TemplateEditorViewModel,
) {
    val oneRm = te.exercise.oneRmKg
    val rest = te.templateExercise.restSeconds
    val isolation = te.exercise.type == ExerciseType.ISOLATION
    val teId = te.templateExercise.id
    var expanded by rememberSaveable { mutableStateOf(false) }
    val newlyAdded by vm.newlyAdded.collectAsStateWithLifecycle()
    val isNew = teId in newlyAdded
    LaunchedEffect(isNew) {
        if (isNew) {
            expanded = true
            vm.consumeNewlyAdded(teId)
        }
    }
    var pickingRest by remember { mutableStateOf(false) }
    if (pickingRest) {
        RestPickerDialog(
            title = "Rest time",
            current = rest,
            defaultSeconds = defaultRestSeconds,
            onPick = { vm.setRestSeconds(te.templateExercise.id, it); pickingRest = false },
            onDismiss = { pickingRest = false },
        )
    }
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    val small = MaterialTheme.typography.bodySmall
    RuleBlock(Modifier.fillMaxWidth(), active = !isolation) {
        LogRow(divider = false) {
            Text(te.exercise.name, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            IconButton(onClick = { onMove(-1) }, enabled = canMoveUp) {
                Icon(Icons.Filled.KeyboardArrowUp, contentDescription = "Move up")
            }
            IconButton(onClick = { onMove(1) }, enabled = canMoveDown) {
                Icon(Icons.Filled.KeyboardArrowDown, contentDescription = "Move down")
            }
            IconButton(onClick = onReplace) { Icon(Icons.Filled.SwapHoriz, contentDescription = "Replace") }
            IconButton(onClick = onRemove) { Icon(Icons.Filled.Close, contentDescription = "Remove exercise") }
        }
        if (!isolation) {
            Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                if (oneRm != null) {
                    Text("1RM ", color = muted, style = small)
                    MonoText(Units.formatWithUnit(oneRm, unit), color = muted, style = small)
                } else {
                    Text("No 1RM set", color = muted, style = small)
                }
                Row(
                    Modifier.clickable { pickingRest = true }.padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(" · rest ", color = muted, style = small)
                    MonoText(
                        RestDuration.format(rest ?: defaultRestSeconds),
                        color = muted,
                        style = small.copy(fontStyle = if (rest == null) FontStyle.Italic else FontStyle.Normal),
                    )
                }
    }
        }
        if (isolation) {
            IsolationSets(te, onChange = { count, reps -> vm.setIsolationSets(teId, count, reps) })
            return@RuleBlock
        }
        LogRow(onClick = { expanded = !expanded }) {
            MonoText(setSummary(te.sets), Modifier.weight(1f).padding(vertical = 6.dp))
            uniformWeight(te.sets, oneRm, unit)?.let {
                MonoText(
                    it,
                    Modifier.padding(horizontal = 8.dp),
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                )
            }
            Icon(
                if (expanded) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                contentDescription = if (expanded) "Fold sets" else "Show sets",
            )
        }
        if (expanded) {
            val setIds = te.sets.map { it.id }
            te.sets.forEachIndexed { index, set ->
                SetRow(
                    number = index + 1,
                    set = set,
                    oneRmKg = oneRm,
                    unit = unit,
                    onChange = vm::updateSet,
                    onRemove = { vm.removeSet(set.id) },
                    onMoveUp = if (index > 0) ({ vm.moveSet(teId, setIds, index, -1) }) else null,
                )
            }
            TextButton(onClick = { vm.addSet(teId, te.sets.lastOrNull()) }, modifier = Modifier.padding(horizontal = 4.dp)) {
                Icon(Icons.Filled.Add, contentDescription = null)
                Spacer(Modifier.width(4.dp))
                Text("Add set")
            }
        }
    }
}

/**
 * "3 × 5 @ 75%" when every set is the same, otherwise e.g. "3 sets · 5 @ 65%, 5 @ 75%, 3 @ 85%";
 * a set without a percentage shows its reps only.
 */
private fun setSummary(sets: List<TemplateSetEntity>): String {
    if (sets.isEmpty()) return "No sets"
    val first = sets.first()
    if (sets.size > 1 && sets.all { it.reps == first.reps && it.percentOf1rm == first.percentOf1rm }) {
        return "${sets.size} × ${first.reps}" + (first.percentOf1rm?.let { " @ ${formatPercent(it)}%" } ?: "")
    }
    val count = if (sets.size == 1) "1 set" else "${sets.size} sets"
    val detail = sets.joinToString(", ") { s ->
        s.percentOf1rm?.let { "${s.reps} @ ${formatPercent(it)}%" } ?: "${s.reps}"
    }
    return "$count · $detail"
}

/** The working weight when every set has the same percentage and a 1RM is set, else null. */
private fun uniformWeight(sets: List<TemplateSetEntity>, oneRmKg: Double?, unit: WeightUnit): String? {
    val pct = sets.firstOrNull()?.percentOf1rm ?: return null
    if (oneRmKg == null || sets.any { it.percentOf1rm != pct }) return null
    return Units.formatWithUnit(Units.roundToStep(oneRmKg * pct / 100.0, unit), unit)
}

private fun formatPercent(p: Double): String =
    if (p == p.toLong().toDouble()) p.toLong().toString() else p.toString()

@Composable
private fun IsolationSets(te: TemplateExerciseWithSets, onChange: (count: Int, reps: Int) -> Unit) {
    val savedCount = te.sets.size
    val savedReps = te.sets.firstOrNull()?.reps ?: DEFAULT_REPS
    // Local copies so a cleared field can be retyped; only valid values are written.
    var count by remember(te.templateExercise.id, savedCount) { mutableStateOf<Int?>(savedCount) }
    var reps by remember(te.templateExercise.id, savedReps) { mutableStateOf<Int?>(savedReps) }
    Row(
        Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        IntField(
            value = count,
            onValueChange = { v ->
                count = v
                if (v != null && v in 1..TemplateRepository.MAX_ISOLATION_SETS) onChange(v, reps ?: savedReps)
            },
            label = "Sets",
            modifier = Modifier.weight(1f),
        )
        IntField(
            value = reps,
            onValueChange = { v ->
                reps = v
                val sets = (count ?: savedCount).coerceIn(1, TemplateRepository.MAX_ISOLATION_SETS)
                if (v != null && v > 0) onChange(sets, v)
            },
            label = "Reps",
            modifier = Modifier.weight(1f),
        )
    }
}

private const val DEFAULT_REPS = 5

@Composable
private fun SetRow(
    number: Int,
    set: TemplateSetEntity,
    oneRmKg: Double?,
    unit: WeightUnit,
    onChange: (TemplateSetEntity) -> Unit,
    onRemove: () -> Unit,
    onMoveUp: (() -> Unit)?,
) {
    // Local copies so a cleared field can be retyped; only valid values are written.
    var reps by remember(set.id, set.reps) { mutableStateOf<Int?>(set.reps) }
    var pct by remember(set.id, set.percentOf1rm) { mutableStateOf(set.percentOf1rm) }
    val weight = if (oneRmKg != null && pct != null) Units.roundToStep(oneRmKg * pct!! / 100.0, unit) else null

    LogRow(Modifier.padding(vertical = 2.dp)) {
        MonoText(
            "$number",
            Modifier.width(20.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontWeight = FontWeight.Bold,
        )
        Spacer(Modifier.width(6.dp))
        IntField(
            value = reps,
            onValueChange = { v ->
                reps = v
                if (v != null && v > 0) onChange(set.copy(reps = v, percentOf1rm = pct, isWarmup = false))
            },
            label = "Reps",
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(6.dp))
        DecimalField(
            value = pct,
            onValueChange = { v ->
                pct = v
                onChange(set.copy(reps = reps ?: set.reps, percentOf1rm = v, isWarmup = false))
            },
            label = "% 1RM",
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(6.dp))
        MonoText(
            weight?.let { Units.formatWithUnit(it, unit) } ?: "–",
            Modifier.width(64.dp),
            style = MaterialTheme.typography.bodySmall,
        )
        if (onMoveUp != null) {
            IconButton(onClick = onMoveUp, modifier = Modifier.width(32.dp)) {
                Icon(Icons.Filled.KeyboardArrowUp, contentDescription = "Move set up")
            }
        } else {
            Spacer(Modifier.width(32.dp))
        }
        IconButton(onClick = onRemove, modifier = Modifier.width(32.dp)) {
            Icon(Icons.Filled.Close, contentDescription = "Remove set")
        }
    }
}
