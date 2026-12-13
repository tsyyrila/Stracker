package com.stracker.app.domain

import com.stracker.app.domain.load.WeekPicker
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.util.TimeZone

class WeekPickerTest {
    private val today = LocalDate.of(2026, 12, 12)

    @Test
    fun millisRoundTripIgnoresDefaultZone() {
        val saved = TimeZone.getDefault()
        try {
            for (zone in listOf("Pacific/Kiritimati", "Pacific/Pago_Pago", "Europe/Helsinki")) {
                TimeZone.setDefault(TimeZone.getTimeZone(zone))
                for (date in listOf(LocalDate.of(2016, 1, 1), LocalDate.of(2024, 2, 29), LocalDate.of(2026, 3, 29))) {
                    assertEquals(date, WeekPicker.fromPickerMillis(WeekPicker.toPickerMillis(date)))
                }
            }
        } finally {
            TimeZone.setDefault(saved)
        }
    }

    @Test
    fun millisAreUtcMidnight() {
        assertEquals(0L, WeekPicker.toPickerMillis(LocalDate.of(1970, 1, 1)))
        assertEquals(86_400_000L, WeekPicker.toPickerMillis(LocalDate.of(1970, 1, 2)))
        assertEquals(LocalDate.of(1970, 1, 2), WeekPicker.fromPickerMillis(86_400_000L + 3_600_000L))
    }

    @Test
    fun clampKeepsPastAndTodayAndCutsFuture() {
        assertEquals(LocalDate.of(2016, 5, 3), WeekPicker.clampToToday(LocalDate.of(2016, 5, 3), today))
        assertEquals(today, WeekPicker.clampToToday(today, today))
        assertEquals(today, WeekPicker.clampToToday(today.plusDays(1), today))
    }

    @Test
    fun futureDaysAreNotSelectable() {
        assertTrue(WeekPicker.isSelectable(WeekPicker.toPickerMillis(today), today))
        assertTrue(WeekPicker.isSelectable(WeekPicker.toPickerMillis(today.minusYears(10)), today))
        assertFalse(WeekPicker.isSelectable(WeekPicker.toPickerMillis(today.plusDays(1)), today))
    }
}
