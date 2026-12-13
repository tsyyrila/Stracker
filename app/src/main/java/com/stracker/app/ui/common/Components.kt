package com.stracker.app.ui.common

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.window.DialogProperties
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.stracker.app.ui.library.LibraryRoutes
import com.stracker.app.ui.settings.SettingsRoutes

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StrackerTopBar(title: String, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}) {
    TopAppBar(
        title = { Text(title) },
        navigationIcon = {
            if (onBack != null) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                }
            }
        },
        actions = actions,
    )
}

@Composable
fun RootActions(navController: NavHostController) {
    IconButton(onClick = { navController.navigate(LibraryRoutes.ROOT) { launchSingleTop = true } }) {
        Icon(Icons.Filled.MenuBook, contentDescription = "Library")
    }
    IconButton(onClick = { navController.navigate(SettingsRoutes.ROOT) { launchSingleTop = true } }) {
        Icon(Icons.Filled.Settings, contentDescription = "Settings")
    }
}

data class PickerItem(val id: Long, val name: String, val detail: String? = null)

@Composable
fun PickerDialog(
    title: String,
    items: List<PickerItem>,
    onPick: (Long) -> Unit,
    onDismiss: () -> Unit,
    /** Shown above the search field, e.g. chips that narrow [items]. */
    header: (@Composable () -> Unit)? = null,
) {
    var query by remember { mutableStateOf("") }
    val filtered = remember(items, query) {
        val q = query.trim()
        if (q.isEmpty()) items else items.filter { it.name.contains(q, ignoreCase = true) }
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        // The platform default width leaves long exercise names and the header chips cramped.
        properties = DialogProperties(usePlatformDefaultWidth = false),
        modifier = Modifier.fillMaxWidth(0.94f),
        title = { Text(title) },
        text = {
            Column {
                header?.invoke()
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    placeholder = { Text("Search") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                if (filtered.isEmpty()) {
                    EmptyState("No matches")
                } else {
                    LazyColumn(modifier = Modifier.heightIn(max = 400.dp)) {
                        items(filtered, key = { it.id }) { item ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onPick(item.id) }
                                    .padding(vertical = 8.dp),
                            ) {
                                Text(item.name, style = MaterialTheme.typography.bodyLarge)
                                if (item.detail != null) {
                                    Text(
                                        item.detail,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outlineVariant)
                        }
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
fun ConfirmDialog(title: String, text: String, confirmLabel: String, onConfirm: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = { TextButton(onClick = onConfirm) { Text(confirmLabel) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
fun TextInputDialog(title: String, initial: String, label: String, onConfirm: (String) -> Unit, onDismiss: () -> Unit) {
    var text by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                label = { Text(label) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
        },
        confirmButton = {
            TextButton(onClick = { onConfirm(text.trim()) }, enabled = text.isNotBlank()) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

private fun formatDecimal(value: Double?): String {
    if (value == null) return ""
    return if (value == Math.floor(value) && !value.isInfinite()) value.toLong().toString()
    else value.toBigDecimal().stripTrailingZeros().toPlainString()
}

// Keeps the raw text while typing so "12." or "0.0" are not rewritten under the cursor.
@Composable
fun DecimalField(
    value: Double?,
    onValueChange: (Double?) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    suffix: String? = null,
) {
    var text by remember { mutableStateOf(formatDecimal(value)) }
    val parsed = text.replace(',', '.').toDoubleOrNull()
    // The value comes back late when it round-trips through the database. Rewriting the text from a stale
    // value, or from the echo of an earlier keystroke, would move the cursor to the start.
    val pending = remember { mutableListOf<Double?>() }
    val seen = remember { arrayOf(value) }
    if (parsed == value) {
        pending.clear()
        seen[0] = value
    } else if (value != seen[0]) {
        seen[0] = value
        if (value !in pending) {
            pending.clear()
            text = formatDecimal(value)
        }
    }
    OutlinedTextField(
        value = text,
        onValueChange = { raw ->
            val cleaned = raw.filter { it.isDigit() || it == '.' || it == ',' }
            if (cleaned.count { it == '.' || it == ',' } > 1) return@OutlinedTextField
            text = cleaned
            val typed = cleaned.replace(',', '.').toDoubleOrNull()
            pending.add(typed)
            onValueChange(typed)
        },
        label = label?.let { { Text(it) } },
        suffix = suffix?.let { { Text(it) } },
        singleLine = true,
        shape = MaterialTheme.shapes.small,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        modifier = modifier,
    )
}

@Composable
fun IntField(value: Int?, onValueChange: (Int?) -> Unit, modifier: Modifier = Modifier, label: String? = null) {
    OutlinedTextField(
        value = value?.toString() ?: "",
        onValueChange = { raw ->
            val digits = raw.filter { it.isDigit() }.take(6)
            onValueChange(digits.toIntOrNull())
        },
        label = label?.let { { Text(it) } },
        singleLine = true,
        shape = MaterialTheme.shapes.small,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = modifier,
    )
}

@Composable
fun StepperField(
    value: Double?,
    step: Double,
    onValueChange: (Double?) -> Unit,
    modifier: Modifier = Modifier,
    suffix: String? = null,
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { onValueChange(((value ?: 0.0) - step).coerceAtLeast(0.0)) }) {
            Icon(Icons.Filled.Remove, contentDescription = "Decrease")
        }
        DecimalField(value = value, onValueChange = onValueChange, suffix = suffix, modifier = Modifier.weight(1f))
        IconButton(onClick = { onValueChange((value ?: 0.0) + step) }) {
            Icon(Icons.Filled.Add, contentDescription = "Increase")
        }
    }
}

@Composable
fun EmptyState(text: String, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
fun SectionHeader(text: String, modifier: Modifier = Modifier) {
    LogLabel(text = text, modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp))
}
