package com.stracker.app.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.PrimaryButton
import com.stracker.app.ui.common.QuietButton
import com.stracker.app.ui.common.StrackerTopBar

private const val MAX_REJECTED_SHOWN = 50

private val LabelPadding = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 6.dp)

@Composable
fun CsvImportScreen(onBack: () -> Unit, onDone: (String) -> Unit, vm: CsvImportViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    var picking by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(state.doneMessage) { state.doneMessage?.let(onDone) }

    Scaffold(topBar = { StrackerTopBar(title = "Import workouts", onBack = onBack) }) { padding ->
        val plan = state.plan
        val preview = state.preview
        when {
            state.loading -> Box(Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            plan == null || preview == null -> Column(Modifier.padding(padding).fillMaxSize()) {
                EmptyState(state.error ?: "Cannot read the file")
                QuietButton(text = "Back", onClick = onBack, modifier = Modifier.padding(16.dp))
            }
            else -> Column(Modifier.padding(padding).fillMaxSize()) {
                val rejected = plan.parsed.rejected
                val byId = remember(plan) { plan.exercises.associateBy { it.id } }
                LazyColumn(Modifier.weight(1f)) {
                    item {
                        LogLabel("File", LabelPadding)
                        Summary("File", plan.fileName, mono = false)
                        Summary(
                            "Dates",
                            if (preview.from == null) "No sessions" else "${preview.from} – ${preview.to}",
                            mono = preview.from != null,
                        )
                        Summary("Sessions to add", preview.sessionsToAdd.toString(), accent = true)
                        Summary("Duplicates skipped", preview.duplicates.toString())
                        Summary("Sessions without sets", preview.withoutSets.toString())
                        Summary("Sets", preview.setCount.toString(), divider = false)
                    }
                    if (plan.unmatched.isNotEmpty()) {
                        item { LogLabel("New exercise names", LabelPadding) }
                        items(plan.unmatched, key = { "u-$it" }) { name ->
                            val target = state.mapping[name.lowercase()]?.let(byId::get)
                            LogRow {
                                Column(Modifier.weight(1f).padding(vertical = 4.dp)) {
                                    Text(name, style = MaterialTheme.typography.bodyLarge)
                                    Text(
                                        target?.let { "Use ${it.name}" } ?: "Create new exercise",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                if (target != null) {
                                    TextButton(onClick = { vm.setMapping(name, null) }) { Text("New") }
                                }
                                TextButton(onClick = { picking = name }) { Text("Change") }
                            }
                        }
                    }
                    if (rejected.isNotEmpty()) {
                        item { LogLabel("Rejected rows (${rejected.size})", LabelPadding) }
                        items(rejected.take(MAX_REJECTED_SHOWN), key = { "r-${it.line}" }) { row ->
                            LogRow {
                                MonoText(
                                    row.line.toString(),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.width(48.dp).padding(vertical = 6.dp),
                                )
                                Text(
                                    row.reason,
                                    style = MaterialTheme.typography.bodyMedium,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                        if (rejected.size > MAX_REJECTED_SHOWN) {
                            item {
                                Text(
                                    "${rejected.size - MAX_REJECTED_SHOWN} more not shown",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(16.dp),
                                )
                            }
                        }
                    }
                }
                Row(
                    Modifier.fillMaxWidth().padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    QuietButton(
                        text = "Cancel",
                        onClick = onBack,
                        enabled = !state.importing,
                        modifier = Modifier.weight(1f),
                    )
                    PrimaryButton(
                        text = "Import",
                        onClick = vm::import,
                        enabled = !state.importing && preview.sessionsToAdd > 0,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }

    picking?.let { name ->
        val items = remember(state.plan) {
            state.plan?.exercises.orEmpty()
                .sortedBy { it.name.lowercase() }
                .map { PickerItem(it.id, it.name, if (it.archived) "Archived" else null) }
        }
        PickerDialog(
            title = "Use exercise for \"$name\"",
            items = items,
            onPick = { id ->
                vm.setMapping(name, id)
                picking = null
            },
            onDismiss = { picking = null },
        )
    }
}

@Composable
private fun Summary(label: String, value: String, mono: Boolean = true, accent: Boolean = false, divider: Boolean = true) {
    LogRow(divider = divider) {
        Text(
            label,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.weight(1f).padding(vertical = 6.dp),
        )
        Spacer(Modifier.width(12.dp))
        val color = if (accent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
        if (mono) {
            MonoText(value, color = color)
        } else {
            Text(
                value,
                style = MaterialTheme.typography.bodyMedium,
                color = color,
                textAlign = TextAlign.End,
                modifier = Modifier.weight(1f, fill = false),
            )
        }
    }
}
