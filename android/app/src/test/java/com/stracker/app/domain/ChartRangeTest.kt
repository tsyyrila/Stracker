package com.stracker.app.domain

import com.stracker.app.domain.stats.ChartRange
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class ChartRangeTest {
    private val today = LocalDate.of(2026, 3, 31)

    @Test fun allKeepsEverything() {
        assertNull(ChartRange.ALL.startDate(today))
        assertTrue(ChartRange.ALL.includes(LocalDate.of(2000, 1, 1), today))
    }

    @Test fun yearStartIsInclusive() {
        val start = LocalDate.of(2025, 3, 31)
        assertEquals(start, ChartRange.ONE_YEAR.startDate(today))
        assertTrue(ChartRange.ONE_YEAR.includes(start, today))
        assertFalse(ChartRange.ONE_YEAR.includes(start.minusDays(1), today))
    }

    @Test fun monthStartClampsToMonthEnd() {
        // Feb has no 31st, so minusMonths clamps to the 28th.
        assertEquals(LocalDate.of(2026, 2, 28), ChartRange.ONE_MONTH.startDate(today))
    }

    @Test fun threeAndSixMonths() {
        assertEquals(LocalDate.of(2025, 12, 31), ChartRange.THREE_MONTHS.startDate(today))
        assertEquals(LocalDate.of(2025, 9, 30), ChartRange.SIX_MONTHS.startDate(today))
    }
}
