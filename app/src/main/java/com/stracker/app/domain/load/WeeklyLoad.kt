package com.stracker.app.domain.load

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

data class MuscleTarget(val muscleId: Long, val primary: Boolean)

data class LoadSetInput(
    val date: LocalDate,
    val exerciseId: Long,
    val weightKg: Double?,
    val reps: Int?,
    val warmup: Boolean,
    val completed: Boolean = true,
)

data class MuscleLoad(val muscleId: Long, val weightedSets: Double, val volumeKg: Double)

data class WeekLoad(val weekStart: LocalDate, val muscles: Map<Long, MuscleLoad>)

data class PlannedExercise(val exerciseId: Long, val setCount: Int)

object WeeklyLoadCalculator {
    const val PRIMARY_FACTOR = 1.0
    const val SECONDARY_FACTOR = 0.5

    fun factor(target: MuscleTarget): Double = if (target.primary) PRIMARY_FACTOR else SECONDARY_FACTOR

    fun weekStartOf(date: LocalDate, weekStart: DayOfWeek): LocalDate =
        date.with(TemporalAdjusters.previousOrSame(weekStart))

    /** Weeks ordered oldest first; only weeks with at least one counted set appear. */
    fun weekly(
        sets: List<LoadSetInput>,
        muscles: Map<Long, List<MuscleTarget>>,
        weekStart: DayOfWeek,
    ): List<WeekLoad> =
        sets.filter { it.completed && !it.warmup }
            .groupBy { weekStartOf(it.date, weekStart) }
            .toSortedMap()
            .map { (week, weekSets) -> WeekLoad(week, perMuscle(weekSets, muscles)) }

    fun perMuscle(sets: List<LoadSetInput>, muscles: Map<Long, List<MuscleTarget>>): Map<Long, MuscleLoad> {
        val count = HashMap<Long, Double>()
        val volume = HashMap<Long, Double>()
        for (set in sets) {
            if (!set.completed || set.warmup) continue
            val setVolume = (set.weightKg ?: 0.0) * (set.reps ?: 0)
            for (t in muscles[set.exerciseId].orEmpty()) {
                val f = factor(t)
                count.merge(t.muscleId, f, Double::plus)
                volume.merge(t.muscleId, setVolume * f, Double::plus)
            }
        }
        return count.keys.associateWith { MuscleLoad(it, count.getValue(it), volume[it] ?: 0.0) }
    }

    /** Weighted planned sets per muscle for a list of template exercises (e.g. one full program cycle). */
    fun plannedSets(exercises: List<PlannedExercise>, muscles: Map<Long, List<MuscleTarget>>): Map<Long, Double> {
        val result = HashMap<Long, Double>()
        for (e in exercises) {
            for (t in muscles[e.exerciseId].orEmpty()) {
                result.merge(t.muscleId, e.setCount * factor(t), Double::plus)
            }
        }
        return result
    }
}
