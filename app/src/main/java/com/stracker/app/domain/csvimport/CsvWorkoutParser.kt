package com.stracker.app.domain.csvimport

import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import java.time.DateTimeException
import java.time.LocalDate

class CsvFormatException(message: String) : Exception(message)

data class CsvSet(val weightKg: Double?, val reps: Int, val rpe: Double?, val isWarmup: Boolean)

data class CsvExercise(val name: String, val sets: List<CsvSet>)

/** One imported session; [exercises] holds only exercises with sets and may be empty. */
data class CsvSession(
    val date: LocalDate,
    val workout: String,
    val exercises: List<CsvExercise>,
    val notes: String,
)

data class CsvNoteRow(val line: Int, val date: LocalDate, val workout: String, val exercise: String, val text: String)

data class CsvRejectedRow(val line: Int, val reason: String)

data class CsvParseResult(
    val sessions: List<CsvSession>,
    val noteRows: List<CsvNoteRow>,
    val rejected: List<CsvRejectedRow>,
)

object CsvWorkoutParser {
    private val SEPARATORS = listOf(';', ',', '\t')
    private val WARMUP_TRUE = setOf("1", "true", "yes", "x")
    private val ISO_DATE = Regex("""(\d{4})-(\d{1,2})-(\d{1,2})""")
    private val FI_DATE = Regex("""(\d{1,2})\.(\d{1,2})\.(\d{4})""")

    private class Row(
        val line: Int,
        val date: LocalDate,
        val workout: String,
        val exercise: String,
        val weightKg: Double?,
        val weightText: String?,
        val reps: Int?,
        val rpe: Double?,
        val warmup: Boolean,
        val note: String,
    )

    private class RowError(val reason: String) : Exception(reason)

    fun parse(text: String): CsvParseResult {
        val body = text.removePrefix("﻿")
        val headerEnd = body.indexOf('\n').let { if (it < 0) body.length else it }
        val headerLine = body.substring(0, headerEnd)
        if (headerLine.isBlank()) throw CsvFormatException("The file is empty")
        val separator = SEPARATORS.maxBy { sep -> headerLine.count { it == sep } }
        val records = splitRecords(body, separator)
        val header = records.first().second.map { it.trim().lowercase() }
        val columns = header.withIndex().associate { (i, name) -> name to i }
        for (required in listOf("date", "exercise")) {
            if (required !in columns) throw CsvFormatException("Column \"$required\" is missing from the header")
        }

        val rows = mutableListOf<Row>()
        val rejected = mutableListOf<CsvRejectedRow>()
        for ((line, fields) in records.drop(1)) {
            if (fields.all { it.isBlank() }) continue
            fun field(name: String): String = columns[name]?.let { fields.getOrNull(it) }?.trim().orEmpty()
            try {
                rows += parseRow(line, ::field)
            } catch (e: RowError) {
                rejected += CsvRejectedRow(line, e.reason)
            }
        }
        val (sessions, noteRows) = group(rows)
        return CsvParseResult(sessions, noteRows, rejected)
    }

    private fun parseRow(line: Int, field: (String) -> String): Row {
        val dateText = field("date")
        if (dateText.isEmpty()) throw RowError("Date is missing")
        val date = parseDate(dateText) ?: throw RowError("Invalid date \"$dateText\"")
        val exercise = field("exercise")
        if (exercise.isEmpty()) throw RowError("Exercise is missing")

        val unit = when (field("unit").lowercase()) {
            "", "kg" -> WeightUnit.KG
            "lb", "lbs" -> WeightUnit.LB
            else -> throw RowError("Invalid unit \"${field("unit")}\"")
        }
        val weightText = field("weight")
        val weightKg = if (weightText.isEmpty()) {
            null
        } else {
            Units.parse(weightText, unit) ?: throw RowError("Invalid weight \"$weightText\"")
        }
        val repsText = field("reps")
        val reps = if (repsText.isEmpty()) {
            null
        } else {
            repsText.toIntOrNull()?.takeIf { it in 1..999 } ?: throw RowError("Invalid reps \"$repsText\"")
        }
        val rpeText = field("rpe")
        val rpe = if (rpeText.isEmpty()) {
            null
        } else {
            rpeText.replace(',', '.').toDoubleOrNull()?.takeIf { it in 1.0..10.0 }
                ?: throw RowError("Invalid RPE \"$rpeText\"")
        }
        return Row(
            line = line,
            date = date,
            workout = field("workout"),
            exercise = exercise,
            weightKg = weightKg,
            weightText = weightKg?.let { "${Units.format(it, unit)} ${Units.label(unit)}" },
            reps = reps,
            rpe = rpe,
            warmup = field("warmup").lowercase() in WARMUP_TRUE,
            note = field("note"),
        )
    }

    fun parseDate(text: String): LocalDate? {
        val match = ISO_DATE.matchEntire(text)?.let { m -> Triple(m.groupValues[1], m.groupValues[2], m.groupValues[3]) }
            ?: FI_DATE.matchEntire(text)?.let { m -> Triple(m.groupValues[3], m.groupValues[2], m.groupValues[1]) }
            ?: return null
        return try {
            LocalDate.of(match.first.toInt(), match.second.toInt(), match.third.toInt())
        } catch (e: DateTimeException) {
            null
        }
    }

    private fun group(rows: List<Row>): Pair<List<CsvSession>, List<CsvNoteRow>> {
        val byKey = LinkedHashMap<Pair<LocalDate, String>, MutableList<Row>>()
        rows.forEach { byKey.getOrPut(it.date to it.workout.lowercase()) { mutableListOf() } += it }
        val noteRows = mutableListOf<CsvNoteRow>()
        val sessions = byKey.values.map { sessionRows ->
            val first = sessionRows.first()
            val exercises = LinkedHashMap<String, Pair<String, MutableList<CsvSet>>>()
            val noteLines = LinkedHashSet<String>()
            if (first.workout.isNotEmpty()) noteLines += first.workout
            for (row in sessionRows) {
                val reps = row.reps
                if (reps == null) {
                    val text = listOfNotNull(row.weightText, row.note.ifEmpty { null }).joinToString(" ")
                    noteRows += CsvNoteRow(row.line, row.date, first.workout, row.exercise, text)
                    noteLines += if (text.isEmpty()) row.exercise else "${row.exercise}: $text"
                    continue
                }
                val entry = exercises.getOrPut(row.exercise.lowercase()) { row.exercise to mutableListOf() }
                entry.second += CsvSet(row.weightKg, reps, row.rpe, row.warmup)
                if (row.note.isNotEmpty()) noteLines += "${entry.first}: ${row.note}"
            }
            CsvSession(
                date = first.date,
                workout = first.workout,
                exercises = exercises.values.map { (name, sets) -> CsvExercise(name, sets) },
                notes = noteLines.joinToString("\n"),
            )
        }
        return sessions to noteRows
    }

    /** Splits into records of fields, each paired with the 1-based line it starts on; quoted fields may span lines. */
    private fun splitRecords(text: String, separator: Char): List<Pair<Int, List<String>>> {
        val records = mutableListOf<Pair<Int, List<String>>>()
        var fields = mutableListOf<String>()
        val current = StringBuilder()
        var line = 1
        var recordLine = 1
        var inQuotes = false
        var i = 0
        fun endField() {
            fields += current.toString()
            current.clear()
        }
        fun endRecord() {
            endField()
            records += recordLine to fields
            fields = mutableListOf()
        }
        while (i < text.length) {
            val c = text[i]
            if (inQuotes) {
                when {
                    c == '"' && text.getOrNull(i + 1) == '"' -> { current.append('"'); i++ }
                    c == '"' -> inQuotes = false
                    else -> {
                        if (c == '\n') line++
                        current.append(c)
                    }
                }
            } else {
                when (c) {
                    '"' -> if (current.isBlank()) { current.clear(); inQuotes = true } else current.append(c)
                    separator -> endField()
                    '\r' -> {}
                    '\n' -> {
                        endRecord()
                        line++
                        recordLine = line
                    }
                    else -> current.append(c)
                }
            }
            i++
        }
        if (current.isNotEmpty() || fields.isNotEmpty()) endRecord()
        return records
    }
}
