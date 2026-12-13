package com.stracker.app.domain.rest

data class RestTimerState(
    val endEpochMs: Long,
    val label: String,
    val totalMs: Long = 0L,
) {
    fun remaining(nowMs: Long): Long = (endEpochMs - nowMs).coerceAtLeast(0L)

    fun isFinished(nowMs: Long): Boolean = nowMs >= endEpochMs

    fun adjust(deltaSec: Int, nowMs: Long): RestTimerState {
        val newEnd = (endEpochMs + deltaSec * 1000L).coerceAtLeast(nowMs)
        // Keep the total at least the new remaining time so progress never exceeds 100 %.
        val newTotal = (totalMs + deltaSec * 1000L).coerceAtLeast(newEnd - nowMs)
        return copy(endEpochMs = newEnd, totalMs = newTotal)
    }

    companion object {
        fun start(seconds: Int, label: String, nowMs: Long): RestTimerState =
            RestTimerState(nowMs + seconds * 1000L, label, seconds * 1000L)
    }
}
