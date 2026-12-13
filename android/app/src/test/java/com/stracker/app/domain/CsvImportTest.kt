package com.stracker.app.domain

import com.stracker.app.domain.csvimport.CsvFormatException
import com.stracker.app.domain.csvimport.CsvWorkoutParser
import com.stracker.app.domain.units.Units
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CsvImportTest {
    private fun single(text: String) = CsvWorkoutParser.parse(text).sessions.single()

    @Test
    fun semicolonWithDecimalComma() {
        val s = single("date;exercise;weight;reps;rpe\n2025-03-01;Squat;102,5;5;7,5\n")
        val set = s.exercises.single().sets.single()
        assertEquals(102.5, set.weightKg!!, 1e-9)
        assertEquals(5, set.reps)
        assertEquals(7.5, set.rpe!!, 1e-9)
    }

    @Test
    fun commaAndTabSeparators() {
        val comma = single("date,exercise,weight,reps\n2025-03-01,Squat,100.5,5")
        assertEquals(100.5, comma.exercises.single().sets.single().weightKg!!, 1e-9)
        val tab = single("date\texercise\treps\n2025-03-01\tSquat\t8")
        assertEquals(8, tab.exercises.single().sets.single().reps)
    }

    @Test
    fun bothDateFormsAndBom() {
        val r = CsvWorkoutParser.parse("﻿Date;Exercise;Reps\n2025-03-01;Squat;5\n1.3.2025;Bench;5\n5.12.2024;Row;5")
        assertTrue(r.rejected.isEmpty())
        assertEquals(listOf(LocalDate.of(2025, 3, 1), LocalDate.of(2024, 12, 5)), r.sessions.map { it.date })
        assertEquals(listOf("Squat", "Bench"), r.sessions[0].exercises.map { it.name })
    }

    @Test
    fun quotedFieldsAndColumnOrder() {
        val s = single("reps,note,exercise,date,extra\n5,\"tight, \"\"paused\"\"\",Squat,2025-03-01,x")
        assertEquals("Squat: tight, \"paused\"", s.notes)
    }

    @Test
    fun poundsAreConvertedAndWarmupParsed() {
        val s = single("date;exercise;weight;unit;reps;warmup\n2025-03-01;Squat;225;lb;5;x\n2025-03-01;Squat;100;kg;5;")
        val sets = s.exercises.single().sets
        assertEquals(225 * Units.KG_PER_LB, sets[0].weightKg!!, 1e-9)
        assertTrue(sets[0].isWarmup)
        assertEquals(false, sets[1].isWarmup)
    }

    @Test
    fun rowWithoutRepsOnlyAddsNote() {
        val r = CsvWorkoutParser.parse(
            "date;workout;exercise;weight;unit;reps;note\n" +
                "2025-03-01;Legs;Squat;100;kg;5;belted\n" +
                "2025-03-01;legs;Squat;100;kg;5;belted\n" +
                "2025-03-01;Legs;Calf raise;80;kg;;reps not logged\n" +
                "2025-03-01;Legs;Squat;110;kg;3;top set\n",
        )
        val s = r.sessions.single()
        assertEquals(listOf("Squat"), s.exercises.map { it.name })
        assertEquals(3, s.exercises.single().sets.size)
        assertEquals("Legs\nSquat: belted\nCalf raise: 80 kg reps not logged\nSquat: top set", s.notes)
        assertEquals(1, r.noteRows.size)
        assertEquals(4, r.noteRows.single().line)
    }

    @Test
    fun sessionWithOnlyNoteRowsHasNoExercises() {
        val s = single("date;exercise;reps;note\n2025-03-01;Note;;felt tired")
        assertTrue(s.exercises.isEmpty())
        assertEquals("Note: felt tired", s.notes)
    }

    @Test
    fun invalidRowsAreRejectedWithLineNumbers() {
        val r = CsvWorkoutParser.parse(
            "date;exercise;weight;unit;reps;rpe\n" +
                "2025-03-01;Squat;100;kg;5;\n" +
                "2025-02-30;Squat;100;kg;5;\n" +
                "2025-03-01;;100;kg;5;\n" +
                "2025-03-01;Squat;abc;kg;5;\n" +
                "2025-03-01;Squat;100;st;5;\n" +
                "2025-03-01;Squat;100;kg;0;\n" +
                "2025-03-01;Squat;100;kg;5;11\n" +
                "\n" +
                "x;Squat;100;kg;5;\n",
        )
        assertEquals(listOf(3, 4, 5, 6, 7, 8, 10), r.rejected.map { it.line })
        assertEquals(1, r.sessions.single().exercises.single().sets.size)
    }

    @Test
    fun groupingByDateAndWorkout() {
        val r = CsvWorkoutParser.parse(
            "date;workout;exercise;reps\n" +
                "2025-03-01;;Squat;5\n" +
                "2025-03-01;Session 2;Bench;5\n" +
                "2025-03-01;;Row;5\n" +
                "2025-03-01;;Squat;3\n" +
                "2025-03-02;;Squat;5\n",
        )
        assertEquals(3, r.sessions.size)
        val first = r.sessions[0]
        assertEquals(listOf("Squat", "Row"), first.exercises.map { it.name })
        assertEquals(listOf(5, 3), first.exercises[0].sets.map { it.reps })
        assertEquals("Session 2", r.sessions[1].notes)
        assertEquals("", first.notes)
        assertNull(first.exercises[0].sets[0].weightKg)
    }

    @Test(expected = CsvFormatException::class)
    fun missingRequiredColumnFails() {
        CsvWorkoutParser.parse("date;weight;reps\n2025-03-01;100;5")
    }
}
