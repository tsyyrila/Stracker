package com.stracker.app.domain.load

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/** Material 3 date pickers use UTC midnight millis; the phone's zone would shift the day by one. */
object WeekPicker {
    fun toPickerMillis(date: LocalDate): Long = date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()

    fun fromPickerMillis(millis: Long): LocalDate = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate()

    fun clampToToday(date: LocalDate, today: LocalDate): LocalDate = if (date.isAfter(today)) today else date

    fun isSelectable(millis: Long, today: LocalDate): Boolean = !fromPickerMillis(millis).isAfter(today)
}
