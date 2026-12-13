package com.stracker.app.ui.settings

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.app.NotificationManagerCompat
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.stracker.app.domain.color.Colors
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.rest.RestDuration
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.DecimalField
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogChip
import com.stracker.app.ui.common.LogChipRow
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.QuietButton
import com.stracker.app.ui.common.RestPickerDialog
import com.stracker.app.ui.common.StrackerTopBar
import java.time.DayOfWeek
import java.time.format.TextStyle
import java.util.Locale

private val PRESETS = listOf("#378ADD", "#1D9E75", "#D85A30", "#D4537E", "#7F77DD", "#BA7517", "#E24B4A", "#888780")
    .map { Colors.parseHex(it)!! }

private val LabelPadding = Modifier.padding(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 6.dp)
private val SwatchShape = RoundedCornerShape(6.dp)

@Composable
fun SettingsScreen(
    onBack: () -> Unit,
    onOpenOneRm: () -> Unit,
    onImportCsv: (Uri) -> Unit,
    csvImportResult: String?,
    onCsvImportResultShown: () -> Unit,
    vm: SettingsViewModel = hiltViewModel(),
) {
    val settings by vm.settings.collectAsStateWithLifecycle()
    val message by vm.message.collectAsStateWithLifecycle()
    val pending by vm.pendingImport.collectAsStateWithLifecycle()
    val busy by vm.busy.collectAsStateWithLifecycle()
    val host = remember { SnackbarHostState() }
    LaunchedEffect(message) {
        message?.let {
            host.showSnackbar(it)
            vm.clearMessage()
        }
    }
    LaunchedEffect(csvImportResult) {
        csvImportResult?.let {
            host.showSnackbar(it)
            onCsvImportResultShown()
        }
    }
    val csvLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let(onImportCsv)
    }
    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri?.let(vm::export)
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let(vm::readImport)
    }

    Scaffold(
        topBar = { StrackerTopBar(title = "Settings", onBack = onBack) },
        snackbarHost = { SnackbarHost(host) },
    ) { padding ->
        val s = settings ?: return@Scaffold
        Column(Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState())) {
            LogLabel("Units and display", LabelPadding)
            LogRow {
                SettingName("Unit", Modifier.weight(1f))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    WeightUnit.entries.forEach { u ->
                        LogChip(text = Units.label(u), selected = s.unit == u, onClick = { vm.setUnit(u) })
                    }
                }
            }
            ChoiceSetting(
                name = "Week starts on",
                options = listOf(DayOfWeek.MONDAY, DayOfWeek.SUNDAY, DayOfWeek.SATURDAY),
                selected = s.weekStart,
                label = { it.getDisplayName(TextStyle.FULL, Locale.ENGLISH) },
                onSelect = vm::setWeekStart,
            )
            ChoiceSetting(
                name = "Estimated 1RM formula",
                options = E1rmFormulaId.entries,
                selected = s.e1rmFormula,
                label = { it.name.lowercase().replaceFirstChar(Char::uppercase) },
                onSelect = vm::setFormula,
            )
            ColorEditor(current = s.highlightColor, onColor = vm::setColor)

            LogLabel("Rest timer", LabelPadding)
            RestTimerSettings(
                enabled = s.restTimerEnabled,
                defaultSeconds = s.defaultRestSeconds,
                onEnabled = vm::setRestTimerEnabled,
                onDefault = vm::setDefaultRest,
            )

            LogLabel("Data", LabelPadding)
            LogRow(onClick = onOpenOneRm) {
                SettingName(
                    "1RM per exercise",
                    Modifier.weight(1f),
                    detail = "Set the 1RM used by template percentages",
                )
                Icon(
                    Icons.AutoMirrored.Filled.KeyboardArrowRight,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Row(
                Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                QuietButton(
                    text = "Export backup",
                    onClick = { exportLauncher.launch(vm.exportFileName()) },
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
                QuietButton(
                    text = "Import backup",
                    onClick = { importLauncher.launch(arrayOf("application/json", "text/plain", "application/octet-stream")) },
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                )
            }
            Note("Import replaces all data and settings with the contents of the file.")
            QuietButton(
                text = "Import workouts from CSV",
                onClick = {
                    csvLauncher.launch(
                        arrayOf("text/*", "text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "*/*"),
                    )
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            )
            Note("Adds workouts from a CSV file to the existing history, after a preview.")
        }
    }

    pending?.let { file ->
        ConfirmDialog(
            title = "Replace all data?",
            text = "The backup from ${file.exportedAt.take(10)} has ${file.sessions.size} sessions and " +
                "${file.exercises.size} exercises. Importing it deletes everything currently in the app.",
            confirmLabel = "Replace",
            onConfirm = vm::confirmImport,
            onDismiss = vm::cancelImport,
        )
    }
}

@Composable
private fun SettingName(name: String, modifier: Modifier = Modifier, detail: String? = null) {
    Column(modifier.padding(vertical = 4.dp)) {
        Text(name, style = MaterialTheme.typography.bodyLarge)
        if (detail != null) {
            Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun Note(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun <T> ChoiceSetting(name: String, options: List<T>, selected: T, label: (T) -> String, onSelect: (T) -> Unit) {
    LogRow {
        Column(Modifier.weight(1f).padding(vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(name, style = MaterialTheme.typography.bodyLarge)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                options.forEach { option ->
                    LogChip(text = label(option), selected = option == selected, onClick = { onSelect(option) })
                }
            }
        }
    }
}

@Composable
private fun RestTimerSettings(
    enabled: Boolean,
    defaultSeconds: Int,
    onEnabled: (Boolean) -> Unit,
    onDefault: (Int) -> Unit,
) {
    val context = LocalContext.current
    var picking by remember { mutableStateOf(false) }
    // Re-read on resume: the user may have changed it in the system settings.
    var notificationsOn by remember { mutableStateOf(true) }
    LifecycleResumeEffect(Unit) {
        notificationsOn = NotificationManagerCompat.from(context).areNotificationsEnabled()
        onPauseOrDispose {}
    }
    LogRow(onClick = { onEnabled(!enabled) }) {
        SettingName("Start a rest timer when a set is done", Modifier.weight(1f))
        Switch(checked = enabled, onCheckedChange = onEnabled)
    }
    LogRow(onClick = { picking = true }) {
        SettingName("Default rest", Modifier.weight(1f), detail = "Used when an exercise has no rest time of its own")
        MonoText(RestDuration.format(defaultSeconds), color = MaterialTheme.colorScheme.primary)
    }
    if (enabled && !notificationsOn) {
        Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                "Notifications are off",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.weight(1f),
            )
            TextButton(onClick = {
                context.startActivity(
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName),
                )
            }) { Text("Open settings") }
        }
    }
    if (picking) {
        RestPickerDialog(
            title = "Default rest",
            current = defaultSeconds,
            defaultSeconds = null,
            onPick = { it?.let(onDefault); picking = false },
            onDismiss = { picking = false },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ColorEditor(current: Int, onColor: (Int) -> Unit) {
    var hex by remember { mutableStateOf(Colors.formatHex(current)) }
    var r by remember { mutableStateOf(Colors.red(current).toString()) }
    var g by remember { mutableStateOf(Colors.green(current).toString()) }
    var b by remember { mutableStateOf(Colors.blue(current).toString()) }
    var hexError by remember { mutableStateOf(false) }
    var rgbError by remember { mutableStateOf(false) }

    // Resync every field when the stored color changes, unless the field already shows it.
    LaunchedEffect(current) {
        if (Colors.parseHex(hex) != current) hex = Colors.formatHex(current)
        r = Colors.red(current).toString()
        g = Colors.green(current).toString()
        b = Colors.blue(current).toString()
        hexError = false
        rgbError = false
    }

    fun applyRgb() {
        val color = Colors.parseComponent(r)?.let { rr ->
            Colors.parseComponent(g)?.let { gg -> Colors.parseComponent(b)?.let { bb -> Colors.fromRgb(rr, gg, bb) } }
        }
        rgbError = color == null
        if (color != null && color != current) onColor(color)
    }

    LogRow {
        Column(Modifier.weight(1f).padding(vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Highlight color", style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
                MonoText(Colors.formatHex(current), color = MaterialTheme.colorScheme.primary)
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PRESETS.forEach { preset ->
                    val selected = preset == current
                    Spacer(
                        Modifier
                            .size(32.dp)
                            .background(Color(preset), SwatchShape)
                            .border(
                                width = if (selected) 2.dp else 0.dp,
                                color = if (selected) MaterialTheme.colorScheme.onSurface else Color.Transparent,
                                shape = SwatchShape,
                            )
                            .clickable { onColor(preset) },
                    )
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Spacer(Modifier.size(32.dp).background(Color(current), SwatchShape))
                Spacer(Modifier.width(12.dp))
                OutlinedTextField(
                    value = hex,
                    onValueChange = { text ->
                        hex = text.take(7)
                        val color = Colors.parseHex(hex)
                        hexError = color == null
                        if (color != null && color != current) onColor(color)
                    },
                    label = { Text("Hex") },
                    isError = hexError,
                    supportingText = if (hexError) ({ Text("Use #RRGGBB") }) else null,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("R" to r, "G" to g, "B" to b).forEachIndexed { i, (label, value) ->
                    OutlinedTextField(
                        value = value,
                        onValueChange = { text ->
                            val t = text.filter(Char::isDigit).take(3)
                            when (i) {
                                0 -> r = t
                                1 -> g = t
                                else -> b = t
                            }
                            applyRgb()
                        },
                        label = { Text(label) },
                        isError = rgbError && Colors.parseComponent(value) == null,
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            if (rgbError) {
                Text("Each value must be 0–255", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            Spacer(Modifier.height(4.dp))
        }
    }
}

@Composable
fun OneRmScreen(onBack: () -> Unit, vm: OneRmViewModel = hiltViewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    var query by remember { mutableStateOf("") }
    var type by rememberSaveable { mutableStateOf(ExerciseType.COMPOUND) }
    val unit = state.unit
    val rows = remember(state, query, type) {
        val q = query.trim()
        state.rows.filter { it.exercise.type == type && (q.isEmpty() || it.exercise.name.contains(q, ignoreCase = true)) }
    }
    // Both actions apply to the rows shown, so the type and a search narrow them.
    val adoptable = rows.count { it.estimateKg != null }
    val clearable = rows.count { it.exercise.oneRmKg != null }
    val scope = " " + type.label.lowercase() + (if (query.isBlank()) "" else " shown")
    var confirmAdoptAll by remember { mutableStateOf(false) }
    var confirmClearAll by remember { mutableStateOf(false) }
    if (confirmAdoptAll) {
        ConfirmDialog(
            title = "Adopt all estimates",
            text = "Set the 1RM of the $adoptable exercises$scope that have an estimate to that estimate? " +
                "Current 1RM values are overwritten.",
            confirmLabel = "Adopt all",
            onConfirm = { vm.adoptAll(rows, unit); confirmAdoptAll = false },
            onDismiss = { confirmAdoptAll = false },
        )
    }
    if (confirmClearAll) {
        ConfirmDialog(
            title = "Clear all 1RM values",
            text = "Remove the 1RM from the $clearable exercises$scope that have one? " +
                "Templates then fall back to the weights of the last session.",
            confirmLabel = "Clear all",
            onConfirm = { vm.clearAll(rows); confirmClearAll = false },
            onDismiss = { confirmClearAll = false },
        )
    }
    Scaffold(topBar = { StrackerTopBar(title = "1RM per exercise", onBack = onBack) }) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            LogChipRow(Modifier.padding(top = 8.dp)) {
                ExerciseType.entries.forEach { t ->
                    LogChip(text = t.label, selected = type == t, onClick = { type = t })
                }
            }
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                placeholder = { Text("Search") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(16.dp),
            )
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                QuietButton(
                    text = "Adopt all",
                    onClick = { confirmAdoptAll = true },
                    enabled = adoptable > 0,
                    modifier = Modifier.weight(1f),
                )
                QuietButton(
                    text = "Clear all",
                    onClick = { confirmClearAll = true },
                    enabled = clearable > 0,
                    modifier = Modifier.weight(1f),
                )
            }
            LogLabel("Exercises", Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 4.dp))
            if (rows.isEmpty()) EmptyState("No exercises")
            LazyColumn {
                items(rows, key = { it.exercise.id }) { row ->
                    val ex = row.exercise
                    LogRow {
                        Column(Modifier.weight(1f)) {
                            Text(ex.name, style = MaterialTheme.typography.bodyLarge)
                            MonoText(
                                row.estimateKg?.let { "Estimate ${Units.formatWithUnit(it, unit)}" } ?: "No estimate yet",
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                        DecimalField(
                            // Rounded to display precision so a value entered in lb shows back unchanged.
                            value = ex.oneRmKg?.let { Units.format(it, unit).toDouble() },
                            onValueChange = { v -> vm.setOneRm(ex.id, v?.let { Units.fromDisplay(it, unit) }) },
                            suffix = Units.label(unit),
                            modifier = Modifier.width(120.dp),
                        )
                        val estimate = row.estimateKg
                        TextButton(
                            onClick = { estimate?.let { vm.setOneRm(ex.id, Units.roundToStep(it, unit)) } },
                            enabled = estimate != null,
                        ) { Text("Adopt") }
                    }
                }
            }
        }
    }
}
