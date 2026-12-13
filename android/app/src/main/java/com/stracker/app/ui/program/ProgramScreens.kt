package com.stracker.app.ui.program

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavHostController
import com.stracker.app.domain.units.Units
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogChip
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MiniBar
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.QuietButton
import com.stracker.app.ui.common.RootActions
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.StrackerTopBar
import com.stracker.app.ui.common.TextInputDialog

@Composable
fun ProgramsRootScreen(
    navController: NavHostController,
    onOpenProgram: (Long) -> Unit,
    onOpenTemplate: (Long) -> Unit,
    vm: ProgramsRootViewModel = hiltViewModel(),
) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    var creating by rememberSaveable { mutableStateOf(false) }
    val programs by vm.programList.collectAsStateWithLifecycle()
    val templates by vm.templateList.collectAsStateWithLifecycle()
    val muted = MaterialTheme.colorScheme.onSurfaceVariant

    Scaffold(
        topBar = {
            Column {
                StrackerTopBar(title = "Programs", actions = { RootActions(navController) })
                PrimaryTabRow(selectedTabIndex = tab) {
                    Tab(selected = tab == 0, onClick = { tab = 0 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Rotation") })
                    Tab(selected = tab == 1, onClick = { tab = 1 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Templates") })
                }
            }
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { creating = true }) {
                Icon(Icons.Filled.Add, contentDescription = if (tab == 0) "New program" else "New template")
            }
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            if (tab == 0) {
                if (programs.isEmpty()) EmptyState("No programs yet. Create one and add templates to its rotation.")
                LazyColumn {
                    items(programs, key = { it.program.id }) { p ->
                        LogRow(onClick = { onOpenProgram(p.program.id) }) {
                            Column(Modifier.weight(1f).padding(vertical = 4.dp)) {
                                Text(p.program.name)
                                Row {
                                    MonoText("${p.slots.size}", color = muted, style = MaterialTheme.typography.bodySmall)
                                    Text(
                                        " workout${if (p.slots.size == 1) "" else "s"} in rotation",
                                        color = muted,
                                        style = MaterialTheme.typography.bodySmall,
                                    )
                                }
                            }
                            if (p.program.active) {
                                LogChip("Active", selected = true, onClick = { onOpenProgram(p.program.id) })
                            } else {
                                TextButton(onClick = { vm.setActive(p.program.id) }) { Text("Make active") }
                            }
                        }
                    }
                }
            } else {
                if (templates.isEmpty()) EmptyState("No templates yet.")
                LazyColumn {
                    items(templates, key = { it.id }) { t ->
                        LogRow(onClick = { onOpenTemplate(t.id) }) {
                            Text(t.name, Modifier.weight(1f).padding(vertical = 8.dp))
                        }
                    }
                }
            }
        }
    }

    if (creating) {
        TextInputDialog(
            title = if (tab == 0) "New program" else "New template",
            initial = "",
            label = "Name",
            onConfirm = { name ->
                creating = false
                if (name.isNotBlank()) {
                    if (tab == 0) vm.createProgram(name, onOpenProgram) else vm.createTemplate(name, onOpenTemplate)
                }
            },
            onDismiss = { creating = false },
        )
    }
}

@Composable
fun ProgramDetailScreen(onBack: () -> Unit, vm: ProgramDetailViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    val pickable by vm.pickableTemplates.collectAsStateWithLifecycle()
    var renaming by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    var adding by rememberSaveable { mutableStateOf(false) }
    val program = state.program
    val muted = MaterialTheme.colorScheme.onSurfaceVariant

    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(
            title = program?.program?.name ?: "Program",
            onBack = onBack,
            actions = {
                IconButton(onClick = { renaming = true }) { Icon(Icons.Filled.Edit, contentDescription = "Rename") }
                IconButton(onClick = { deleting = true }) { Icon(Icons.Filled.Delete, contentDescription = "Delete") }
            },
        )
        if (program == null) return@Column
        val maxPlanned = state.planned.maxOfOrNull { it.sets } ?: 0.0
        LazyColumn(Modifier.fillMaxSize()) {
            item {
                RuleBlock(Modifier.fillMaxWidth().padding(top = 8.dp, end = 16.dp), active = program.program.active) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            program.program.name,
                            Modifier.weight(1f).padding(start = 12.dp),
                            style = MaterialTheme.typography.titleLarge,
                        )
                        if (program.program.active) {
                            LogChip("Active", selected = true, onClick = {})
                        } else {
                            QuietButton("Make active", onClick = { vm.setActive() })
                        }
                    }
                }
                Row(
                    Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp, top = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LogLabel("Rotation", Modifier.weight(1f))
                    TextButton(onClick = { adding = true }) {
                        Icon(Icons.Filled.Add, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Add workout")
                    }
                }
                if (program.slots.isEmpty()) EmptyState("Add templates to build the rotation.")
            }
            itemsIndexed(program.slots, key = { _, s -> s.id }) { index, slot ->
                val isNext = index == program.program.nextPosition
                RuleBlock(Modifier.fillMaxWidth(), active = isNext) {
                    LogRow(onClick = { vm.setNext(index) }) {
                        MonoText(
                            "${index + 1}",
                            Modifier.width(28.dp),
                            color = if (isNext) MaterialTheme.colorScheme.primary else muted,
                            fontWeight = FontWeight.Bold,
                        )
                        Column(Modifier.weight(1f)) {
                            Text(state.templateNames[slot.templateId] ?: "?")
                            if (isNext) {
                                Text(
                                    "Next",
                                    color = MaterialTheme.colorScheme.primary,
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.Bold,
                                )
                            } else {
                                Text("Tap to make next", color = muted, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                        IconButton(onClick = { vm.moveSlot(index, -1) }, enabled = index > 0) {
                            Icon(Icons.Filled.KeyboardArrowUp, contentDescription = "Move up")
                        }
                        IconButton(onClick = { vm.moveSlot(index, 1) }, enabled = index < program.slots.lastIndex) {
                            Icon(Icons.Filled.KeyboardArrowDown, contentDescription = "Move down")
                        }
                        IconButton(onClick = { vm.removeSlot(slot.id) }) {
                            Icon(Icons.Filled.Close, contentDescription = "Remove")
                        }
                    }
                }
            }
            item {
                LogLabel(
                    "Planned sets per muscle, one full cycle",
                    Modifier.padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 4.dp),
                )
                if (state.planned.isEmpty()) EmptyState("No planned working sets.")
            }
            items(state.planned, key = { it.name }) { m ->
                LogRow {
                    Text(m.name, Modifier.weight(1f).padding(vertical = 6.dp))
                    MiniBar(
                        fraction = if (maxPlanned > 0) (m.sets / maxPlanned).toFloat() else 0f,
                        modifier = Modifier.weight(1f).padding(horizontal = 12.dp),
                    )
                    MonoText(Units.formatNumber(m.sets), Modifier.width(40.dp), fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    if (renaming && program != null) {
        TextInputDialog(
            title = "Rename program",
            initial = program.program.name,
            label = "Name",
            onConfirm = { renaming = false; if (it.isNotBlank()) vm.rename(it) },
            onDismiss = { renaming = false },
        )
    }
    if (deleting) {
        ConfirmDialog(
            title = "Delete program",
            text = "The program and its rotation are deleted. Templates and history are kept.",
            confirmLabel = "Delete",
            onConfirm = { deleting = false; vm.delete(onBack) },
            onDismiss = { deleting = false },
        )
    }
    if (adding) {
        PickerDialog(
            title = "Add workout",
            items = pickable.map { PickerItem(it.id, it.name) },
            onPick = { adding = false; vm.addSlot(it) },
            onDismiss = { adding = false },
        )
    }
}
