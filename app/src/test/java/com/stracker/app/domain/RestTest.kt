package com.stracker.app.domain

import com.stracker.app.domain.rest.RestDuration
import com.stracker.app.domain.rest.RestTimerState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RestTest {

    @Test
    fun parseAcceptsMinutesSecondsAndPlainSeconds() {
        assertEquals(90, RestDuration.parse("1:30"))
        assertEquals(90, RestDuration.parse(" 90 "))
        assertEquals(0, RestDuration.parse("0"))
        assertEquals(3600, RestDuration.parse("60:00"))
    }

    @Test
    fun parseRejectsInvalidAndOutOfRange() {
        assertNull(RestDuration.parse(""))
        assertNull(RestDuration.parse("abc"))
        assertNull(RestDuration.parse("1:60"))
        assertNull(RestDuration.parse("1:5"))
        assertNull(RestDuration.parse("-5"))
        assertNull(RestDuration.parse("3601"))
        assertNull(RestDuration.parse("60:01"))
    }

    @Test
    fun formatAndPresets() {
        assertEquals("0:00", RestDuration.format(0))
        assertEquals("2:05", RestDuration.format(125))
        assertEquals("60:00", RestDuration.format(3600))
        assertEquals(listOf(30, 60, 90, 120, 180, 300), RestDuration.PRESETS)
        RestDuration.PRESETS.forEach { assertEquals(it, RestDuration.parse(RestDuration.format(it))) }
    }

    @Test
    fun remainingAndFinished() {
        val s = RestTimerState.start(60, "Bench", nowMs = 1_000)
        assertEquals(60_000L, s.totalMs)
        assertEquals(30_000L, s.remaining(31_000))
        assertEquals(0L, s.remaining(100_000))
        assertFalse(s.isFinished(60_999))
        assertTrue(s.isFinished(61_000))
    }

    @Test
    fun adjustMovesEndButNeverBeforeNow() {
        val s = RestTimerState(endEpochMs = 20_000, label = "Row", totalMs = 20_000)
        assertEquals(35_000L, s.adjust(15, nowMs = 10_000).endEpochMs)
        assertEquals(10_000L, s.adjust(-15, nowMs = 10_000).endEpochMs)
        assertTrue(s.adjust(-60, nowMs = 10_000).isFinished(10_000))
        val shorter = s.adjust(-5, nowMs = 10_000)
        assertTrue(shorter.totalMs >= shorter.remaining(10_000))
    }
}
