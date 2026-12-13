package com.stracker.app.domain.stats

import java.time.LocalDate

/** The time ranges every chart offers. */
enum class ChartRange(val months: Long?, val label: String) {
    ONE_MONTH(1, "1M"), THREE_MONTHS(3, "3M"), SIX_MONTHS(6, "6M"), ONE_YEAR(12, "1Y"), ALL(null, "All");

    /** First included date, or null when nothing is cut off. */
    fun startDate(today: LocalDate): LocalDate? = months?.let { today.minusMonths(it) }

    fun includes(date: LocalDate, today: LocalDate): Boolean = startDate(today)?.let { !date.isBefore(it) } ?: true
}
