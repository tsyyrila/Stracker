package com.stracker.app.ui.common.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp

const val DefaultHighlightArgb: Int = 0xFF378ADD.toInt()

private val StrackerShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(6.dp),
    medium = RoundedCornerShape(6.dp),
    large = RoundedCornerShape(8.dp),
    extraLarge = RoundedCornerShape(10.dp),
)

private fun contentOn(background: Color): Color =
    if (background.luminance() > 0.5f) Color.Black else Color.White

// Dark only: the system light/dark setting is ignored on purpose.
@Composable
fun StrackerTheme(highlightArgb: Int = DefaultHighlightArgb, content: @Composable () -> Unit) {
    val scheme = remember(highlightArgb) {
        val primary = Color(highlightArgb or 0xFF000000.toInt())
        // Containers sit between the highlight and the dark surface so they read as tinted surfaces.
        val container = lerp(primary, Color.Black, 0.55f)
        darkColorScheme(
            primary = primary,
            onPrimary = contentOn(primary),
            primaryContainer = container,
            onPrimaryContainer = contentOn(container),
            inversePrimary = lerp(primary, Color.White, 0.4f),
            secondary = primary,
            onSecondary = contentOn(primary),
            secondaryContainer = container,
            onSecondaryContainer = contentOn(container),
            surfaceTint = primary,
        )
    }
    MaterialTheme(colorScheme = scheme, shapes = StrackerShapes, content = content)
}
