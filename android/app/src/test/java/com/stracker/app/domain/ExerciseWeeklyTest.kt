package com.stracker.app.domain

import com.stracker.app.domain.load.ExerciseWeeklyCalculator
import com.stracker.app.domain.load.LoadSetInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.DayOfWeek
import java.time.LocalDate

class ExerciseWeeklyTest {
    // 2026-12-07 is a Monday, 2026-12-06 a Sunday.
    private fun set(date: LocalDate, kg: Double?, reps: Int, warmup: Boolean = false, completed: Boolean = true) =
        LoadSetInput(date, exerciseId = 1, weightKg = kg, reps = reps, warmup = warmup, completed = completed)

    @Test
    fun weeksSplitOnConfiguredStartDay() {
        val sets = listOf(
            set(LocalDate.of(2026, 12, 6), 100.0, 5),
            set(LocalDate.of(2026, 12, 7), 110.0, 3),
        )
        val monday = ExerciseWeeklyCalculator.weekly(
            sets, DayOfWeek.MONDAY, LocalDate.of(2026, 12, 6), LocalDate.of(2026, 12, 7),
        )
        assertEquals(listOf(LocalDate.of(2026, 11, 30), LocalDate.of(2026, 12, 7)), monday.map { it.weekStart })
        assertEquals(listOf(1, 1), monday.map { it.sets })

        val sunday = ExerciseWeeklyCalculator.weekly(
            sets, DayOfWeek.SUNDAY, LocalDate.of(2026, 12, 6), LocalDate.of(2026, 12, 7),
        )
        assertEquals(1, sunday.size)
        assertEquals(LocalDate.of(2026, 12, 6), sunday[0].weekStart)
        assertEquals(2, sunday[0].sets)
        assertEquals(830.0, sunday[0].volumeKg, 1e-9)
        assertEquals(110.0, sunday[0].topWeightKg!!, 1e-9)
    }

    @Test
    fun warmupsAndUncompletedSetsAreExcluded() {
        val d = LocalDate.of(2026, 12, 8)
        val sets = listOf(
            set(d, 60.0, 5, warmup = true),
            set(d, 200.0, 1, completed = false),
            set(d, 100.0, 5),
            set(d, 100.0, 4),
        )
        val week = ExerciseWeeklyCalculator.weekly(sets, DayOfWeek.MONDAY, d, d).single()
        assertEquals(2, week.sets)
        assertEquals(900.0, week.volumeKg, 1e-9)
        assertEquals(100.0, week.topWeightKg!!, 1e-9)
    }

    @Test
    fun emptyWeeksAreZeroWithNoTopWeight() {
        val sets = listOf(
            set(LocalDate.of(2026, 11, 23), 100.0, 5),
            set(LocalDate.of(2026, 12, 9), 105.0, 5),
            set(LocalDate.of(2026, 12, 9), 60.0, 10, warmup = true),
        )
        val weeks = ExerciseWeeklyCalculator.weekly(
            sets, DayOfWeek.MONDAY, LocalDate.of(2026, 11, 23), LocalDate.of(2026, 12, 12),
        )
        assertEquals(3, weeks.size)
        val empty = weeks[1]
        assertEquals(LocalDate.of(2026, 11, 30), empty.weekStart)
        assertEquals(0, empty.sets)
        assertEquals(0.0, empty.volumeKg, 1e-9)
        assertNull(empty.topWeightKg)
        assertEquals(1, weeks[2].sets)
    }

    @Test
    fun setsOutsideTheRangeAreIgnored() {
        val sets = listOf(
            set(LocalDate.of(2026, 10, 1), 150.0, 5),
            set(LocalDate.of(2026, 12, 8), 100.0, 5),
        )
        val weeks = ExerciseWeeklyCalculator.weekly(
            sets, DayOfWeek.MONDAY, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 12),
        )
        assertEquals(2, weeks.size)
        assertEquals(1, weeks.sumOf { it.sets })
        assertEquals(100.0, weeks.mapNotNull { it.topWeightKg }.max(), 1e-9)
    }

    @Test
    fun setWithoutWeightCountsButHasNoTopWeight() {
        val d = LocalDate.of(2026, 12, 8)
        val week = ExerciseWeeklyCalculator.weekly(listOf(set(d, null, 8)), DayOfWeek.MONDAY, d, d).single()
        assertEquals(1, week.sets)
        assertEquals(0.0, week.volumeKg, 1e-9)
        assertNull(week.topWeightKg)
    }
}
