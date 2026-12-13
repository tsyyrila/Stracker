package com.stracker.app.ui.common

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.stracker.app.domain.rest.RestDuration

/**
 * Picks a rest length in seconds. With [defaultSeconds] set, a "Use default" button stores null;
 * leave it null for the Settings default itself.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RestPickerDialog(
    title: String,
    current: Int?,
    defaultSeconds: Int?,
    onPick: (Int?) -> Unit,
    onDismiss: () -> Unit,
) {
    var text by remember { mutableStateOf(current?.let(RestDuration::format) ?: "") }
    val parsed = RestDuration.parse(text)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    RestDuration.PRESETS.forEach { s ->
                        LogChip(
                            text = RestDuration.format(s),
                            selected = parsed == s,
                            onClick = { text = RestDuration.format(s) },
                        )
                    }
                }
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    label = { Text("Rest (m:ss)") },
                    isError = text.isNotBlank() && parsed == null,
                    supportingText = if (text.isNotBlank() && parsed == null) {
                        { Text("Use m:ss, up to 60:00") }
                    } else null,
                    singleLine = true,
                    shape = MaterialTheme.shapes.small,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Text),
                )
                if (defaultSeconds != null) {
                    TextButton(onClick = { onPick(null) }) {
                        Text("Use default (${RestDuration.format(defaultSeconds)})")
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { parsed?.let(onPick) }, enabled = parsed != null) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
