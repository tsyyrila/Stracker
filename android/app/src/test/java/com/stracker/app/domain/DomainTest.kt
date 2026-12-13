package com.stracker.app.domain

import com.stracker.app.domain.bodyweight.BodyweightPoint
import com.stracker.app.domain.stats.ChartRange
import com.stracker.app.domain.bodyweight.BodyweightTrend
import com.stracker.app.domain.color.Colors
import com.stracker.app.domain.e1rm.E1rmCalculator
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.e1rm.E1rmFormulas
import com.stracker.app.domain.e1rm.E1rmSetInput
import com.stracker.app.domain.e1rm.Epley
import com.stracker.app.domain.load.LoadSetInput
import com.stracker.app.domain.load.MuscleTarget
import com.stracker.app.domain.load.PlannedExercise
import com.stracker.app.domain.load.WeeklyLoadCalculator
import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import java.time.DayOfWeek
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class UnitsTest {
    @Test fun lbRoundTripHasNoDrift() {
        val kg = Units.parse("225", WeightUnit.LB)!!
        assertEquals("225", Units.format(kg, WeightUnit.LB))
        assertEquals("102.06", Units.format(kg, WeightUnit.KG))
    }

    @Test fun formatDropsTrailingZeros() {
        assertEquals("100", Units.format(100.0, WeightUnit.KG))
        assertEquals("82.5", Units.format(82.5, WeightUnit.KG))
        assertEquals("0", Units.format(0.0, WeightUnit.KG))
    }

    @Test fun parseAcceptsCommaAndRejectsJunk() {
        assertEquals(82.5, Units.parse("82,5", WeightUnit.KG)!!, 1e-9)
        assertNull(Units.parse("abc", WeightUnit.KG))
        assertNull(Units.parse("-5", WeightUnit.KG))
    }

    @Test fun stepsAndRounding() {
        assertEquals(2.5, Units.step(WeightUnit.KG), 0.0)
        assertEquals(5.0, Units.step(WeightUnit.LB), 0.0)
        assertEquals(82.5, Units.roundToStep(81.4, WeightUnit.KG), 1e-9)
        assertEquals(80.0, Units.roundToStep(81.2, WeightUnit.KG), 1e-9)
        val kg = Units.roundToStep(100.0, WeightUnit.LB) // 220.46 lb -> 220 lb
        assertEquals("220", Units.format(kg, WeightUnit.LB))
    }
}

class E1rmTest {
    private val d1 = LocalDate.of(2026, 1, 1)
    private val d2 = LocalDate.of(2026, 1, 5)

    @Test fun epley() {
        assertEquals(100.0, Epley.estimate(100.0, 1), 1e-9)
        assertEquals(133.3333, Epley.estimate(100.0, 10), 1e-3)
        assertEquals(Epley, E1rmFormulas.of(E1rmFormulaId.EPLEY))
    }

    @Test fun onePointPerSessionExcludingWarmupsAndHighReps() {
        val sets = listOf(
            E1rmSetInput(1, d1, 100.0, 5, warmup = false),
            E1rmSetInput(1, d1, 110.0, 3, warmup = false),
            E1rmSetInput(1, d1, 200.0, 5, warmup = true),
            E1rmSetInput(2, d2, 150.0, 15, warmup = false),
            E1rmSetInput(2, d2, 90.0, 1, warmup = false),
            E1rmSetInput(2, d2, 300.0, 1, warmup = false, completed = false),
        )
        val points = E1rmCalculator.points(sets, Epley)
        assertEquals(2, points.size)
        assertEquals(121.0, points[0].e1rmKg, 1e-9)
        assertEquals(90.0, points[1].e1rmKg, 1e-9)
        assertEquals(121.0, E1rmCalculator.best(sets, Epley)!!, 1e-9)
    }

    @Test fun pointReportsTheSetThatProducedTheBestValue() {
        val sets = listOf(
            E1rmSetInput(1, d1, 100.0, 5, warmup = false),
            E1rmSetInput(1, d1, 110.0, 3, warmup = false),
            E1rmSetInput(1, d1, 105.0, 1, warmup = false),
        )
        val point = E1rmCalculator.points(sets, Epley).single()
        assertEquals(110.0, point.weightKg, 1e-9)
        assertEquals(3, point.reps)
    }
}

class WeeklyLoadTest {
    private val muscles = mapOf(
        1L to listOf(MuscleTarget(10, primary = true), MuscleTarget(20, primary = false)),
        2L to listOf(MuscleTarget(20, primary = true)),
    )

    @Test fun weightedSetsAndVolume() {
        val mon = LocalDate.of(2026, 12, 7)
        val sets = listOf(
            LoadSetInput(mon, 1, 100.0, 5, warmup = false),
            LoadSetInput(mon, 1, 50.0, 5, warmup = true),
            LoadSetInput(mon.plusDays(2), 2, 20.0, 10, warmup = false),
            LoadSetInput(mon.plusDays(7), 2, 20.0, 10, warmup = false),
        )
        val weeks = WeeklyLoadCalculator.weekly(sets, muscles, DayOfWeek.MONDAY)
        assertEquals(2, weeks.size)
        val w = weeks[0].muscles
        assertEquals(1.0, w.getValue(10).weightedSets, 1e-9)
        assertEquals(500.0, w.getValue(10).volumeKg, 1e-9)
        assertEquals(1.5, w.getValue(20).weightedSets, 1e-9)
        assertEquals(450.0, w.getValue(20).volumeKg, 1e-9)
    }

    @Test fun weekStartDay() {
        val sat = LocalDate.of(2026, 12, 12)
        assertEquals(LocalDate.of(2026, 12, 7), WeeklyLoadCalculator.weekStartOf(sat, DayOfWeek.MONDAY))
        assertEquals(LocalDate.of(2026, 12, 6), WeeklyLoadCalculator.weekStartOf(sat, DayOfWeek.SUNDAY))
        assertEquals(sat, WeeklyLoadCalculator.weekStartOf(sat, DayOfWeek.SATURDAY))
    }

    @Test fun plannedSets() {
        val planned = WeeklyLoadCalculator.plannedSets(
            listOf(PlannedExercise(1, 3), PlannedExercise(2, 2)), muscles,
        )
        assertEquals(3.0, planned.getValue(10), 1e-9)
        assertEquals(3.5, planned.getValue(20), 1e-9)
    }
}

class BodyweightTrendTest {
    private val today = LocalDate.of(2026, 12, 12)

    @Test fun movingAverageUsesSevenDayWindow() {
        val entries = listOf(
            BodyweightPoint(today.minusDays(10), 90.0),
            BodyweightPoint(today.minusDays(6), 80.0),
            BodyweightPoint(today, 82.0),
        )
        val avg = BodyweightTrend.movingAverage(entries)
        assertEquals(90.0, avg[0].weightKg, 1e-9)
        assertEquals(85.0, avg[1].weightKg, 1e-9)
        assertEquals(81.0, avg[2].weightKg, 1e-9)
    }

    @Test fun rangeFilterAndChange() {
        val entries = listOf(
            BodyweightPoint(today.minusMonths(2), 90.0),
            BodyweightPoint(today.minusDays(20), 85.0),
            BodyweightPoint(today, 83.0),
        )
        assertEquals(2, BodyweightTrend.filter(entries, ChartRange.ONE_MONTH, today).size)
        assertEquals(3, BodyweightTrend.filter(entries, ChartRange.ALL, today).size)
        assertEquals(-2.0, BodyweightTrend.change(entries, ChartRange.ONE_MONTH, today)!!, 1e-9)
        assertEquals(-7.0, BodyweightTrend.change(entries, ChartRange.ALL, today)!!, 1e-9)
        assertNull(BodyweightTrend.change(entries.take(1), ChartRange.ALL, today))
    }
}

class ColorsTest {
    @Test fun parseAndFormatHex() {
        assertEquals(0xFF378ADD.toInt(), Colors.parseHex("#378ADD"))
        assertEquals(0xFF378ADD.toInt(), Colors.parseHex("378add"))
        assertNull(Colors.parseHex("#378AD"))
        assertNull(Colors.parseHex("#GGGGGG"))
        assertEquals("#378ADD", Colors.formatHex(0xFF378ADD.toInt()))
    }

    @Test fun components() {
        val c = Colors.fromRgb(55, 138, 221)!!
        assertEquals(0xFF378ADD.toInt(), c)
        assertEquals(138, Colors.green(c))
        assertNull(Colors.fromRgb(256, 0, 0))
        assertNull(Colors.parseComponent("-1"))
        assertEquals(255, Colors.parseComponent(" 255 "))
    }

    @Test fun contentColor() {
        assertEquals(Colors.BLACK, Colors.contentColorFor(0xFFFFEB3B.toInt()))
        assertEquals(Colors.WHITE, Colors.contentColorFor(0xFF1A237E.toInt()))
    }
}
