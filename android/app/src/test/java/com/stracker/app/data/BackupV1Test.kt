package com.stracker.app.data

import com.stracker.app.data.backup.BackupFile
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BackupV1Test {
    private val json = Json { ignoreUnknownKeys = true }

    private val v1 = """
        {
          "format": "stracker-backup",
          "schemaVersion": 1,
          "exportedAt": "2026-11-01T10:00:00Z",
          "settings": { "unit": "KG", "highlightColor": "#378ADD", "weekStart": "MONDAY", "e1rmFormula": "EPLEY" },
          "templateExercises": [ { "id": 1, "templateId": 1, "exerciseId": 5, "position": 0 } ],
          "sessionExercises": [ { "id": 2, "sessionId": 3, "exerciseId": 5, "position": 0 } ]
        }
    """.trimIndent()

    @Test
    fun v1BackupDecodesWithDefaults() {
        val file = json.decodeFromString(BackupFile.serializer(), v1)
        assertEquals(1, file.schemaVersion)
        assertEquals(120, file.settings.defaultRestSeconds)
        assertTrue(file.settings.restTimerEnabled)
        assertNull(file.templateExercises.single().restSeconds)
        assertNull(file.sessionExercises.single().restSeconds)
    }
}
