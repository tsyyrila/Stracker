package com.stracker.app.ui.workout

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.stracker.app.domain.rest.RestDuration
import com.stracker.app.domain.rest.RestTimerState
import com.stracker.app.ui.common.MonoText
import kotlinx.coroutines.delay

/** Shown only while [state] is set and not yet finished; the alarm receiver clears the state shortly after zero. */
@Composable
fun RestTimerBar(
    state: RestTimerState?,
    onAdjust: (Int) -> Unit,
    onSkip: () -> Unit,
) {
    if (state == null) return
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(state) {
        while (true) {
            now = System.currentTimeMillis()
            if (state.isFinished(now)) break
            // Wake at the next whole second of the remaining time so the display never skips a second.
            delay((state.remaining(now) % 1000L).coerceAtLeast(50L))
        }
    }
    if (state.isFinished(now)) return
    val remainingMs = state.remaining(now)
    val progress = if (state.totalMs > 0L) (remainingMs.toFloat() / state.totalMs).coerceIn(0f, 1f) else 0f
    val colors = MaterialTheme.colorScheme
    Surface(
        color = colors.surfaceContainerHigh,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(0.5.dp, colors.outlineVariant),
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
    ) {
        Column(Modifier.fillMaxWidth()) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 16.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        state.label,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    // Round up so the bar shows 0:01 rather than 0:00 during the last second.
                    MonoText(
                        RestDuration.format(((remainingMs + 999L) / 1000L).toInt()),
                        style = MaterialTheme.typography.titleLarge,
                        color = colors.primary,
                    )
                }
                TextButton(onClick = { onAdjust(-15) }) { Text("−15 s") }
                TextButton(onClick = { onAdjust(15) }) { Text("+15 s") }
                TextButton(onClick = onSkip) { Text("Skip") }
            }
            Box(Modifier.fillMaxWidth().height(2.dp).background(colors.surfaceVariant)) {
                Box(Modifier.fillMaxWidth(progress).fillMaxHeight().background(colors.primary))
            }
        }
    }
}
