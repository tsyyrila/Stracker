package com.stracker.app.domain.load

import java.time.DayOfWeek
import java.time.LocalDate

/** One exercise in one week; [topWeightKg] is null when no counted set that week had a weight. */
data class ExerciseWeek(val weekStart: LocalDate, val sets: Int, val volumeKg: Double, val topWeightKg: Double?)

object ExerciseWeeklyCalculator {
    /**
     * Every week from the one holding [from] to the one holding [to], oldest first, including empty weeks.
     * Counts completed non-warmup sets only; sets outside the weeks are ignored.
     */
    fun weekly(sets: List<LoadSetInput>, weekStart: DayOfWeek, from: LocalDate, to: LocalDate): List<ExerciseWeek> {
        val first = WeeklyLoadCalculator.weekStartOf(from, weekStart)
        val last = WeeklyLoadCalculator.weekStartOf(to, weekStart)
        if (last.isBefore(first)) return emptyList()
        val byWeek = sets.filter { it.completed && !it.warmup }
            .groupBy { WeeklyLoadCalculator.weekStartOf(it.date, weekStart) }
        return generateSequence(first) { it.plusWeeks(1) }
            .takeWhile { !it.isAfter(last) }
            .map { week ->
                val weekSets = byWeek[week].orEmpty()
                ExerciseWeek(
                    weekStart = week,
                    sets = weekSets.size,
                    volumeKg = weekSets.sumOf { (it.weightKg ?: 0.0) * (it.reps ?: 0) },
                    topWeightKg = weekSets.mapNotNull { it.weightKg }.maxOrNull(),
                )
            }
            .toList()
    }
}
