package com.stracker.app.ui.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogChip
import com.stracker.app.ui.common.LogChipRow
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.StrackerTopBar
import com.stracker.app.ui.common.TextInputDialog

private val LabelPadding = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 6.dp)

@Composable
private fun MessageSnackbar(vm: LibraryViewModel, host: SnackbarHostState) {
    val message by vm.message.collectAsStateWithLifecycle()
    LaunchedEffect(message) {
        message?.let {
            host.showSnackbar(it)
            vm.clearMessage()
        }
    }
}

@Composable
private fun NameWithStatus(name: String, archived: Boolean, modifier: Modifier = Modifier) {
    Column(modifier.padding(vertical = 4.dp)) {
        Text(name, style = MaterialTheme.typography.bodyLarge)
        if (archived) {
            Text("Archived", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
fun LibraryScreen(onBack: () -> Unit, onOpenExercise: (Long) -> Unit, vm: LibraryViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableStateOf(0) }
    var type by rememberSaveable { mutableStateOf(ExerciseType.COMPOUND) }
    var showArchived by rememberSaveable { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    var creating by remember { mutableStateOf(false) }
    val host = remember { SnackbarHostState() }
    MessageSnackbar(vm, host)
    val exercises = state.exercises.filter { it.type == type && (showArchived || !it.archived) }
    val muscles = state.muscles.filter { showArchived || !it.archived }

    Scaffold(
        topBar = {
            StrackerTopBar(title = "Library", onBack = onBack) {
                Box {
                    IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, contentDescription = "More") }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(
                            text = { Text("Show archived") },
                            trailingIcon = { Checkbox(checked = showArchived, onCheckedChange = null) },
                            onClick = { showArchived = !showArchived; menu = false },
                        )
                    }
                }
            }
        },
        snackbarHost = { SnackbarHost(host) },
        floatingActionButton = {
            FloatingActionButton(onClick = { creating = true }, shape = MaterialTheme.shapes.medium) {
                Icon(Icons.Filled.Add, contentDescription = if (tab == 0) "New exercise" else "New muscle")
            }
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            TabRow(selectedTabIndex = tab) {
                Tab(selected = tab == 0, onClick = { tab = 0 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Exercises") })
                Tab(selected = tab == 1, onClick = { tab = 1 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Muscles") })
            }
            if (tab == 0) {
                LogChipRow(Modifier.padding(vertical = 8.dp)) {
                    ExerciseType.entries.forEach { t ->
                        LogChip(text = t.label, selected = type == t, onClick = { type = t })
                    }
                }
                if (exercises.isEmpty()) EmptyState("No exercises")
                LazyColumn {
                    items(exercises, key = { it.id }) { ex ->
                        val primary = state.mappings[ex.id].orEmpty()
                            .filter { it.role == MuscleRole.PRIMARY }
                            .joinToString { it.muscleName }
                        LogRow(onClick = { onOpenExercise(ex.id) }) {
                            NameWithStatus(ex.name, ex.archived, Modifier.weight(1f))
                            if (primary.isNotEmpty()) {
                                Spacer(Modifier.width(12.dp))
                                MonoText(
                                    primary,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    style = MaterialTheme.typography.bodySmall,
                                    modifier = Modifier.weight(0.8f, fill = false),
                                )
                            }
                        }
                    }
                }
            } else {
                if (muscles.isEmpty()) EmptyState("No muscles")
                LazyColumn {
                    items(muscles, key = { it.id }) { m ->
                        MuscleRow(
                            name = m.name,
                            archived = m.archived,
                            onRename = { vm.renameMuscle(m.id, it) },
                            onArchive = { vm.setMuscleArchived(m.id, !m.archived) },
                            onDelete = { vm.removeMuscle(m.id) },
                        )
                    }
                }
            }
        }
    }

    if (creating) {
        TextInputDialog(
            title = if (tab == 0) "New exercise" else "New muscle",
            initial = "",
            label = "Name",
            onConfirm = {
                if (tab == 0) {
                    vm.createExercise(it)
                    // The repository tags a new exercise by its name; follow it so the new row is in view.
                    type = ExerciseType.guess(it)
                } else {
                    vm.createMuscle(it)
                }
                creating = false
            },
            onDismiss = { creating = false },
        )
    }
}

@Composable
private fun MuscleRow(name: String, archived: Boolean, onRename: (String) -> Unit, onArchive: () -> Unit, onDelete: () -> Unit) {
    var menu by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    LogRow {
        NameWithStatus(name, archived, Modifier.weight(1f))
        Box {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, contentDescription = "More") }
            DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                DropdownMenuItem(text = { Text("Rename") }, onClick = { menu = false; renaming = true })
                DropdownMenuItem(text = { Text(if (archived) "Restore" else "Archive") }, onClick = { menu = false; onArchive() })
                DropdownMenuItem(text = { Text("Delete") }, onClick = { menu = false; deleting = true })
            }
        }
    }
    if (renaming) {
        TextInputDialog("Rename muscle", name, "Name", { onRename(it); renaming = false }, { renaming = false })
    }
    if (deleting) {
        ConfirmDialog(
            "Delete muscle",
            "Delete $name? If exercises use it, it is archived instead.",
            "Delete",
            { onDelete(); deleting = false },
            { deleting = false },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExerciseDetailScreen(exerciseId: Long, onBack: () -> Unit, vm: LibraryViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    val exercise = state.exercises.firstOrNull { it.id == exerciseId }
    var renaming by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    val host = remember { SnackbarHostState() }
    MessageSnackbar(vm, host)

    Scaffold(
        topBar = { StrackerTopBar(title = exercise?.name ?: "Exercise", onBack = onBack) },
        snackbarHost = { SnackbarHost(host) },
    ) { padding ->
        if (exercise == null) {
            EmptyState("Exercise not found", Modifier.padding(padding))
            return@Scaffold
        }
        val roles = state.mappings[exercise.id].orEmpty().associate { it.muscleGroupId to it.role }
        var notes by remember(exercise.id) { mutableStateOf(exercise.notes) }
        Column(Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState())) {
            if (exercise.archived) {
                Text(
                    "Archived: hidden from pickers",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                )
            }
            OutlinedTextField(
                value = notes,
                onValueChange = { notes = it; vm.setNotes(exercise.id, it) },
                label = { Text("Notes") },
                modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 8.dp),
            )
            LogLabel("Type", LabelPadding)
            LogChipRow {
                ExerciseType.entries.forEach { type ->
                    LogChip(
                        text = type.label,
                        selected = exercise.type == type,
                        onClick = { vm.setExerciseType(exercise.id, type) },
                    )
                }
            }
            LogLabel("Muscles · tap: primary, again: secondary, again: none", LabelPadding)
            // Wraps instead of scrolling like LogChipRow, so every muscle stays in view.
            FlowRow(
                Modifier.padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                state.muscles.filter { !it.archived || roles.containsKey(it.id) }.forEach { m ->
                    val role = roles[m.id]
                    LogChip(
                        text = when (role) {
                            MuscleRole.PRIMARY -> "${m.name} · primary"
                            MuscleRole.SECONDARY -> "${m.name} · secondary"
                            null -> m.name
                        },
                        selected = role != null,
                        onClick = {
                            val next = when (role) {
                                null -> MuscleRole.PRIMARY
                                MuscleRole.PRIMARY -> MuscleRole.SECONDARY
                                MuscleRole.SECONDARY -> null
                            }
                            vm.setMuscleRole(exercise.id, m.id, next)
                        },
                    )
                }
            }
            LogLabel("Actions", LabelPadding)
            ActionRow("Rename") { renaming = true }
            ActionRow(if (exercise.archived) "Restore" else "Archive") {
                vm.setExerciseArchived(exercise.id, !exercise.archived)
            }
            ActionRow("Delete", destructive = true, divider = false) { deleting = true }
        }
        if (renaming) {
            TextInputDialog(
                "Rename exercise",
                exercise.name,
                "Name",
                { vm.renameExercise(exercise.id, it); renaming = false },
                { renaming = false },
            )
        }
        if (deleting) {
            ConfirmDialog(
                "Delete exercise",
                "Delete ${exercise.name}? If history or templates use it, it is archived instead.",
                "Delete",
                { deleting = false; vm.removeExercise(exercise.id, onDeleted = onBack) },
                { deleting = false },
            )
        }
    }
}

@Composable
private fun ActionRow(text: String, destructive: Boolean = false, divider: Boolean = true, onClick: () -> Unit) {
    LogRow(divider = divider, onClick = onClick) {
        Text(
            text,
            style = MaterialTheme.typography.bodyLarge,
            color = if (destructive) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f).padding(vertical = 8.dp),
        )
    }
}
