package com.stracker.app.ui.stats

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.foundation.layout.size
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import com.stracker.app.domain.load.WeekPicker
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavHostController
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.domain.load.ExerciseWeek
import com.stracker.app.domain.stats.ChartRange
import com.stracker.app.domain.e1rm.E1rmPoint
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.units.Units
import androidx.compose.ui.graphics.Color
import com.stracker.app.domain.units.WeightUnit
import com.stracker.app.ui.common.ConfirmDialog
import com.stracker.app.ui.common.DecimalField
import com.stracker.app.ui.common.EmptyState
import com.stracker.app.ui.common.LogChip
import com.stracker.app.ui.common.LogChipRow
import com.stracker.app.ui.common.LogLabel
import com.stracker.app.ui.common.LogRow
import com.stracker.app.ui.common.MiniBar
import com.stracker.app.ui.common.MonoText
import com.stracker.app.ui.common.PickerDialog
import com.stracker.app.ui.common.PickerItem
import com.stracker.app.ui.common.PrimaryButton
import com.stracker.app.ui.common.RootActions
import com.stracker.app.ui.common.RuleBlock
import com.stracker.app.ui.common.SectionHeader
import com.stracker.app.ui.common.StrackerTopBar
import java.time.LocalDate
import java.time.format.DateTimeFormatter

private val dayFormat = DateTimeFormatter.ofPattern("EEE d MMM yyyy")
private val rowDate = DateTimeFormatter.ofPattern("dd MMM yyyy")

@Composable
fun StatsScreen(navController: NavHostController, vm: StatsViewModel = hiltViewModel()) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val settings by vm.settings.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        StrackerTopBar(title = "Stats", actions = { RootActions(navController) })
        PrimaryTabRow(selectedTabIndex = tab) {
            Tab(selected = tab == 0, onClick = { tab = 0 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("e1RM") })
            Tab(selected = tab == 1, onClick = { tab = 1 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Weekly load") })
            Tab(selected = tab == 2, onClick = { tab = 2 }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant, text = { Text("Bodyweight") })
        }
        when (tab) {
            0 -> E1rmTab(vm, settings.unit)
            1 -> WeeklyLoadTab(vm, settings.unit)
            else -> BodyweightTab(vm, settings.unit)
        }
    }
}

@Composable
private fun E1rmTab(vm: StatsViewModel, unit: WeightUnit) {
    val state by vm.e1rm.collectAsStateWithLifecycle()
    val exercises by vm.exercises.collectAsStateWithLifecycle()
    val period by vm.period.collectAsStateWithLifecycle()
    var picking by remember { mutableStateOf(false) }
    var pickType by rememberSaveable { mutableStateOf(ExerciseType.COMPOUND) }
    var selectedId by remember(state.exercise?.id) { mutableStateOf<Long?>(null) }
    val selected = state.points.firstOrNull { it.sessionId == selectedId }
    val rows = state.points.reversed()
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            ExerciseSelector(state.exercise?.name) { picking = true }
            when {
                state.exercise == null -> EmptyState("Pick an exercise to see its estimated 1RM over time.")
                !state.hasAnyData -> EmptyState("No completed working sets of 12 reps or fewer yet.")
                state.points.isEmpty() -> {
                    EmptyState("No sessions in this period.")
                    // Stays visible so the period can be widened again.
                    RangeChips(period) { vm.period.value = it }
                }
                else -> {
                    val best = state.points.maxBy { it.e1rmKg }
                    RuleBlock(Modifier.padding(end = 16.dp)) {
                        LogLabel("Best · ${best.date.format(dayFormat)}")
                        MonoText(
                            Units.formatWithUnit(best.e1rmKg, unit),
                            color = MaterialTheme.colorScheme.primary,
                            style = MaterialTheme.typography.headlineMedium,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    DateLineChart(
                        state.points.map { it.date to Units.toDisplay(it.e1rmKg, unit) },
                        Modifier.padding(16.dp),
                        selected = selected?.date,
                        onPointPressed = { date ->
                            // Several sessions can share a date; the list shows the latest first, so pick that one.
                            // No scrolling to the row: it would move the graph away from under the finger.
                            rows.firstOrNull { it.date == date }?.let { selectedId = it.sessionId }
                        },
                    )
                    RangeChips(period) { vm.period.value = it }
                    if (selected != null) {
                        RuleBlock(Modifier.padding(top = 12.dp, end = 16.dp), active = false) {
                            MonoText(
                                "${selected.date.format(dayFormat)} · ${Units.formatWithUnit(selected.e1rmKg, unit)} " +
                                    "from ${sourceSet(selected, unit)}",
                            )
                        }
                    }
                    SectionHeader("Sessions")
                }
            }
        }
        items(rows, key = { it.sessionId }) { p ->
            val isSelected = p.sessionId == selectedId
            LogRow(
                Modifier.background(if (isSelected) MaterialTheme.colorScheme.secondaryContainer else Color.Transparent),
                onClick = { selectedId = p.sessionId },
            ) {
                MonoText(p.date.format(rowDate))
                MonoText(
                    sourceSet(p, unit),
                    Modifier.weight(1f).padding(start = 12.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                MonoText(Units.formatWithUnit(p.e1rmKg, unit), color = MaterialTheme.colorScheme.primary)
            }
        }
    }
    if (picking) {
        ExercisePickerDialog(
            exercises = exercises,
            type = pickType,
            onTypeChange = { pickType = it },
            onPick = { picking = false; vm.selectExercise(it) },
            onDismiss = { picking = false },
        )
    }
}

@Composable
private fun ExercisePickerDialog(
    exercises: List<ExerciseEntity>,
    type: ExerciseType,
    onTypeChange: (ExerciseType) -> Unit,
    onPick: (Long) -> Unit,
    onDismiss: () -> Unit,
) {
    var showArchived by rememberSaveable { mutableStateOf(false) }
    PickerDialog(
        title = "Exercise",
        items = exercises.filter { it.type == type && (showArchived || !it.archived) }
            .map { PickerItem(it.id, it.name, if (it.archived) "Archived" else null) },
        onPick = onPick,
        onDismiss = onDismiss,
        header = {
            LogChipRow(Modifier.padding(bottom = 8.dp)) {
                ExerciseType.entries.forEach { t ->
                    LogChip(t.label, selected = t == type, onClick = { onTypeChange(t) })
                }
                LogChip("Show archived", selected = showArchived, onClick = { showArchived = !showArchived })
            }
        },
    )
}

/** Outlined row naming the chosen exercise; opens the picker. */
@Composable
private fun ExerciseSelector(name: String?, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(16.dp)
            .clip(MaterialTheme.shapes.small)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.small)
            .clickable(onClick = onClick)
            .heightIn(min = 48.dp)
            .padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(name ?: "Pick an exercise", Modifier.weight(1f))
        Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null)
    }
}

@Composable
private fun RangeChips(range: ChartRange, onPick: (ChartRange) -> Unit) {
    LogChipRow {
        ChartRange.entries.forEach { r ->
            LogChip(r.label, selected = r == range, onClick = { onPick(r) })
        }
    }
}

private fun sourceSet(p: E1rmPoint, unit: WeightUnit) = "${Units.formatWithUnit(p.weightKg, unit)} × ${p.reps}"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WeekPickerDialog(weekStart: LocalDate, firstYear: Int, onPick: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    val today = LocalDate.now()
    val pickerState = rememberDatePickerState(
        initialSelectedDateMillis = WeekPicker.toPickerMillis(weekStart),
        yearRange = minOf(firstYear, weekStart.year)..today.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long) = WeekPicker.isSelectable(utcTimeMillis, today)
            override fun isSelectableYear(year: Int) = year <= today.year
        },
    )
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                onClick = {
                    pickerState.selectedDateMillis?.let { onPick(WeekPicker.fromPickerMillis(it)) }
                    onDismiss()
                },
                enabled = pickerState.selectedDateMillis != null,
            ) { Text("OK") }
        },
        dismissButton = {
            Row {
                TextButton(onClick = { onPick(today); onDismiss() }) { Text("This week") }
                TextButton(onClick = onDismiss) { Text("Cancel") }
            }
        },
    ) {
        DatePicker(pickerState)
    }
}

@Composable
private fun WeeklyLoadTab(vm: StatsViewModel, unit: WeightUnit) {
    var exerciseMode by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        LogChipRow(Modifier.padding(top = 8.dp)) {
            LogChip("Muscle groups", selected = !exerciseMode, onClick = { exerciseMode = false })
            LogChip("Exercise", selected = exerciseMode, onClick = { exerciseMode = true })
        }
        if (exerciseMode) ExerciseLoadContent(vm, unit) else MuscleLoadContent(vm, unit)
    }
}

@Composable
private fun ExerciseLoadContent(vm: StatsViewModel, unit: WeightUnit) {
    val state by vm.exerciseLoad.collectAsStateWithLifecycle()
    val exercises by vm.exercises.collectAsStateWithLifecycle()
    val metric by vm.loadMetric.collectAsStateWithLifecycle()
    val loadRange by vm.loadRange.collectAsStateWithLifecycle()
    var picking by remember { mutableStateOf(false) }
    var pickType by rememberSaveable { mutableStateOf(ExerciseType.COMPOUND) }
    val recent = if (state.hasAnyData) {
        state.weeks.asReversed().filter { it.sets > 0 }
    } else {
        emptyList()
    }
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            ExerciseSelector(state.exercise?.name) { picking = true }
            when {
                state.exercise == null -> EmptyState("Pick an exercise to see its weekly sets and volume.")
                !state.hasAnyData -> EmptyState("No completed working sets of this exercise yet.")
                else -> {
                    LogChipRow {
                        ExerciseMetric.entries.forEach { m ->
                            LogChip(m.label, selected = m == metric, onClick = { vm.loadMetric.value = m })
                        }
                    }
                    when (metric) {
                        ExerciseMetric.SETS -> DateLineChart(
                            state.weeks.map { it.weekStart to it.sets.toDouble() },
                            Modifier.padding(16.dp),
                            integerTicks = true,
                        )
                        ExerciseMetric.VOLUME -> DateLineChart(
                            state.weeks.map { it.weekStart to Units.toDisplay(it.volumeKg, unit) },
                            Modifier.padding(16.dp),
                        )
                    }
                    RangeChips(loadRange) { vm.loadRange.value = it }
                    SectionHeader("Recent weeks")
                }
            }
        }
        items(recent, key = { it.weekStart.toEpochDay() }) { w -> ExerciseWeekRow(w, unit) }
    }
    if (picking) {
        ExercisePickerDialog(
            exercises = exercises,
            type = pickType,
            onTypeChange = { pickType = it },
            onPick = { picking = false; vm.selectLoadExercise(it) },
            onDismiss = { picking = false },
        )
    }
}

@Composable
private fun ExerciseWeekRow(week: ExerciseWeek, unit: WeightUnit) {
    LogRow {
        MonoText(week.weekStart.format(rowDate))
        MonoText(
            if (week.sets == 1) "1 set" else "${week.sets} sets",
            Modifier.weight(1f).padding(start = 12.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        MonoText(
            if (week.sets > 0) Units.formatVolume(week.volumeKg, unit) else "–",
            color = MaterialTheme.colorScheme.primary,
        )
    }
}

@Composable
private fun MuscleLoadContent(vm: StatsViewModel, unit: WeightUnit) {
    val state by vm.weeklyLoad.collectAsStateWithLifecycle()
    val trendRange by vm.trendRange.collectAsStateWithLifecycle()
    val maxSets = state.bars.maxOfOrNull { it.sets } ?: 0.0
    var pickingWeek by remember { mutableStateOf(false) }
    if (pickingWeek) {
        WeekPickerDialog(state.weekStart, state.firstYear, onPick = vm::selectWeek, onDismiss = { pickingWeek = false })
    }
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { vm.shiftWeek(-1) }) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = "Previous week")
                }
                Row(
                    Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).clickable { pickingWeek = true }.padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Week of ${state.weekStart.format(dayFormat)}", style = MaterialTheme.typography.titleMedium)
                    Icon(
                        Icons.Filled.DateRange,
                        contentDescription = "Pick a week",
                        Modifier.padding(start = 8.dp).size(18.dp),
                    )
                }
                IconButton(onClick = { vm.shiftWeek(1) }, enabled = !state.isCurrentWeek) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = "Next week")
                }
            }
            SectionHeader("Weighted sets per muscle")
            if (state.bars.isEmpty()) EmptyState("No completed working sets this week.")
        }
        items(state.bars, key = { it.muscleId }) { bar ->
            val selected = state.trendMuscle == bar.name
            LogRow(onClick = { vm.selectTrendMuscle(bar.muscleId) }) {
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            bar.name,
                            Modifier.weight(1f),
                            color = if (selected) MaterialTheme.colorScheme.primary else Color.Unspecified,
                            fontWeight = if (selected) FontWeight.Bold else null,
                        )
                        MonoText("${Units.formatNumber(bar.sets)} sets · ${Units.formatVolume(bar.volumeKg, unit)}")
                    }
                    MiniBar(
                        if (maxSets > 0) (bar.sets / maxSets).toFloat() else 0f,
                        Modifier.fillMaxWidth().padding(top = 4.dp),
                    )
                }
            }
        }
        item {
            SectionHeader("Trend, ${state.trendMuscle ?: "all muscles"} (tap a muscle to switch)")
            WeekColumnChart(state.trend, Modifier.padding(16.dp))
            RangeChips(trendRange) { vm.trendRange.value = it }
        }
    }
}

@Composable
private fun BodyweightTab(vm: StatsViewModel, unit: WeightUnit) {
    val state by vm.bodyweightState.collectAsStateWithLifecycle()
    val range by vm.range.collectAsStateWithLifecycle()
    val fromZero by vm.fromZero.collectAsStateWithLifecycle()
    val today = LocalDate.now()
    var logDate by remember { mutableStateOf(today) }
    var pickingLogDate by remember { mutableStateOf(false) }
    val logEntry = state.entries.firstOrNull { it.localDate == logDate }
    var input by remember(logEntry?.weightKg, unit, logDate) {
        mutableStateOf(logEntry?.let { Units.toDisplay(it.weightKg, unit) })
    }
    var editing by remember { mutableStateOf<BodyweightEntryEntity?>(null) }
    var deleting by remember { mutableStateOf<BodyweightEntryEntity?>(null) }

    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                DecimalField(
                    value = input,
                    onValueChange = { input = it },
                    label = if (logDate == today) "Today" else logDate.format(dayFormat),
                    suffix = Units.label(unit),
                    modifier = Modifier.weight(1f),
                )
                IconButton(onClick = { pickingLogDate = true }) {
                    Icon(Icons.Filled.DateRange, contentDescription = "Pick the day to log for")
                }
                PrimaryButton(
                    text = if (logEntry == null) "Log" else "Update",
                    onClick = { input?.let { vm.logBodyweight(logDate, Units.fromDisplay(it, unit)) } },
                    enabled = (input ?: 0.0) > 0.0,
                )
            }
            if (state.points.isNotEmpty()) {
                state.changeKg?.let { c ->
                    val sign = if (c > 0) "+" else if (c < 0) "−" else ""
                    RuleBlock(Modifier.padding(end = 16.dp, bottom = 12.dp)) {
                        LogLabel("Change · 7-day average")
                        MonoText(
                            "$sign${Units.formatWithUnit(kotlin.math.abs(c), unit)}",
                            color = MaterialTheme.colorScheme.primary,
                            style = MaterialTheme.typography.headlineMedium,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
            LogChipRow {
                LogChip("Fit", selected = !fromZero, onClick = { vm.fromZero.value = false })
                LogChip("From zero", selected = fromZero, onClick = { vm.fromZero.value = true })
            }
            if (state.points.isEmpty()) {
                EmptyState("No entries in this range.")
            } else {
                BodyweightChart(
                    points = state.points.map { it.date to it.weightKg },
                    average = state.average.map { it.date to it.weightKg },
                    fromZero = fromZero,
                    format = { Units.format(it, unit) },
                    modifier = Modifier.padding(16.dp),
                )
            }
            RangeChips(range) { vm.range.value = it }
            SectionHeader("Entries")
        }
        items(state.entries, key = { it.id }) { e ->
            LogRow(onClick = { editing = e }) {
                MonoText(
                    e.localDate.format(rowDate),
                    Modifier.weight(1f),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                MonoText(Units.formatWithUnit(e.weightKg, unit))
                IconButton(onClick = { deleting = e }) { Icon(Icons.Filled.Delete, contentDescription = "Delete") }
            }
        }
    }

    editing?.let { e ->
        BodyweightEntryDialog(
            entry = e,
            unit = unit,
            takenDates = state.entries.map { it.localDate }.toSet(),
            onConfirm = { date, kg -> editing = null; vm.editBodyweight(e.id, date, kg) },
            onDismiss = { editing = null },
        )
    }
    if (pickingLogDate) {
        DayPickerDialog(logDate, onPick = { logDate = it }, onDismiss = { pickingLogDate = false })
    }
    deleting?.let { e ->
        ConfirmDialog(
            title = "Delete entry",
            text = "Delete the entry for ${e.localDate.format(dayFormat)}?",
            confirmLabel = "Delete",
            onConfirm = { deleting = null; vm.deleteBodyweight(e.id) },
            onDismiss = { deleting = null },
        )
    }
}

/** Weight and day of one entry. Moving it onto a day that already has an entry replaces that entry. */
@Composable
private fun BodyweightEntryDialog(
    entry: BodyweightEntryEntity,
    unit: WeightUnit,
    takenDates: Set<LocalDate>,
    onConfirm: (LocalDate, Double) -> Unit,
    onDismiss: () -> Unit,
) {
    var text by remember { mutableStateOf(Units.format(entry.weightKg, unit)) }
    var date by remember { mutableStateOf(entry.localDate) }
    var pickingDate by remember { mutableStateOf(false) }
    val kg = Units.parse(text.trim(), unit)?.takeIf { it > 0 }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit entry") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedButton(onClick = { pickingDate = true }, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Filled.DateRange, contentDescription = null, Modifier.padding(end = 8.dp).size(18.dp))
                    Text(date.format(dayFormat))
                }
                if (date != entry.localDate && date in takenDates) {
                    Text(
                        "This day already has an entry; it will be replaced.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error,
                    )
                }
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    label = { Text(Units.label(unit)) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { kg?.let { onConfirm(date, it) } }, enabled = kg != null) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
    if (pickingDate) {
        DayPickerDialog(date, onPick = { date = it }, onDismiss = { pickingDate = false })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DayPickerDialog(initial: LocalDate, onPick: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    val today = LocalDate.now()
    val pickerState = rememberDatePickerState(
        initialSelectedDateMillis = WeekPicker.toPickerMillis(initial),
        yearRange = minOf(initial.year, today.year - 10)..today.year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long) = WeekPicker.isSelectable(utcTimeMillis, today)
            override fun isSelectableYear(year: Int) = year <= today.year
        },
    )
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                onClick = {
                    pickerState.selectedDateMillis?.let { onPick(WeekPicker.fromPickerMillis(it)) }
                    onDismiss()
                },
                enabled = pickerState.selectedDateMillis != null,
            ) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    ) {
        DatePicker(pickerState)
    }
}
