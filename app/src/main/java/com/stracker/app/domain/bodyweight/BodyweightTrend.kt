package com.stracker.app.domain.bodyweight

import com.stracker.app.domain.stats.ChartRange
import java.time.LocalDate

data class BodyweightPoint(val date: LocalDate, val weightKg: Double)


object BodyweightTrend {
    const val WINDOW_DAYS = 7L

    /** Average of the entries in the 7 calendar days ending on each entry's date, one value per entry. */
    fun movingAverage(entries: List<BodyweightPoint>): List<BodyweightPoint> {
        val sorted = entries.sortedBy { it.date }
        return sorted.map { p ->
            val from = p.date.minusDays(WINDOW_DAYS - 1)
            val window = sorted.filter { it.date in from..p.date }
            BodyweightPoint(p.date, window.map { it.weightKg }.average())
        }
    }

    fun filter(entries: List<BodyweightPoint>, range: ChartRange, today: LocalDate): List<BodyweightPoint> {
        val months = range.months ?: return entries.sortedBy { it.date }
        val from = today.minusMonths(months)
        return entries.filter { it.date >= from && it.date <= today }.sortedBy { it.date }
    }

    /**
     * Moving average at the end of the range minus at the start. The average is computed over all entries so the
     * first point in range still uses the days before it. Null with fewer than two points in range.
     */
    fun change(entries: List<BodyweightPoint>, range: ChartRange, today: LocalDate): Double? {
        val inRange = filter(entries, range, today).map { it.date }.toSet()
        val avg = movingAverage(entries).filter { it.date in inRange }
        if (avg.size < 2) return null
        return avg.last().weightKg - avg.first().weightKg
    }
}
