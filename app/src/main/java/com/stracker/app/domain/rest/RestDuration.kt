package com.stracker.app.domain.rest

object RestDuration {
    const val MAX_SECONDS = 3600
    val PRESETS = listOf(30, 60, 90, 120, 180, 300)

    fun parse(text: String): Int? {
        val t = text.trim()
        if (t.isEmpty()) return null
        val seconds = if (':' in t) {
            val parts = t.split(':')
            if (parts.size != 2 || parts[1].length != 2) return null
            val m = parts[0].toIntOrNull() ?: return null
            val s = parts[1].toIntOrNull() ?: return null
            if (m < 0 || s !in 0..59) return null
            m * 60 + s
        } else {
            t.toIntOrNull() ?: return null
        }
        return seconds.takeIf { it in 0..MAX_SECONDS }
    }

    fun format(seconds: Int): String {
        val s = seconds.coerceAtLeast(0)
        return "%d:%02d".format(s / 60, s % 60)
    }
}
