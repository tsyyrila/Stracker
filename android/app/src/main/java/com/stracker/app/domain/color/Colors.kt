package com.stracker.app.domain.color

import kotlin.math.pow

object Colors {
    private val HEX = Regex("^#?([0-9a-fA-F]{6})$")

    /** Parses `#RRGGBB` (the `#` is optional) into opaque ARGB, or null. */
    fun parseHex(text: String): Int? {
        val m = HEX.matchEntire(text.trim()) ?: return null
        return m.groupValues[1].toInt(16) or OPAQUE
    }

    fun formatHex(argb: Int): String = "#%06X".format(argb and 0xFFFFFF)

    fun red(argb: Int): Int = (argb shr 16) and 0xFF
    fun green(argb: Int): Int = (argb shr 8) and 0xFF
    fun blue(argb: Int): Int = argb and 0xFF

    fun isValidComponent(value: Int?): Boolean = value != null && value in 0..255

    /** Parses a 0–255 component field, or null. */
    fun parseComponent(text: String): Int? = text.trim().toIntOrNull()?.takeIf { it in 0..255 }

    /** Opaque ARGB from components, or null if any is outside 0–255. */
    fun fromRgb(r: Int, g: Int, b: Int): Int? {
        if (r !in 0..255 || g !in 0..255 || b !in 0..255) return null
        return OPAQUE or (r shl 16) or (g shl 8) or b
    }

    /** WCAG relative luminance, 0..1. */
    fun luminance(argb: Int): Double {
        fun lin(c: Int): Double {
            val s = c / 255.0
            return if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * lin(red(argb)) + 0.7152 * lin(green(argb)) + 0.0722 * lin(blue(argb))
    }

    /** Black or white, whichever contrasts more with [argb]. */
    fun contentColorFor(argb: Int): Int {
        val l = luminance(argb)
        val contrastWhite = 1.05 / (l + 0.05)
        val contrastBlack = (l + 0.05) / 0.05
        return if (contrastBlack > contrastWhite) BLACK else WHITE
    }

    const val OPAQUE = 0xFF000000.toInt()
    const val BLACK = 0xFF000000.toInt()
    const val WHITE = 0xFFFFFFFF.toInt()
}
