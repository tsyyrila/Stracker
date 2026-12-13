package com.stracker.app.data

import com.stracker.app.data.backup.BackupFile
import com.stracker.app.data.backup.upgradeV2ToV3
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Test

class BackupV2Test {
    private val json = Json { ignoreUnknownKeys = true }

    private val v2 = """
        {
          "format": "stracker-backup",
          "schemaVersion": 2,
          "exportedAt": "2026-12-01T10:00:00Z",
          "settings": { "unit": "KG", "highlightColor": "#378ADD", "weekStart": "MONDAY", "e1rmFormula": "EPLEY" },
          "exercises": [
            { "id": 1, "name": "Bench press" },
            { "id": 2, "name": "Barbell curl" }
          ]
        }
    """.trimIndent()

    @Test
    fun v2BackupGetsTypesFromNames() {
        val file = upgradeV2ToV3(json.decodeFromString(BackupFile.serializer(), v2))
        assertEquals(3, file.schemaVersion)
        assertEquals(listOf(ExerciseType.COMPOUND, ExerciseType.ISOLATION), file.exercises.map { it.type })
    }
}
