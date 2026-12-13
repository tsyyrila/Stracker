package com.stracker.app.data.db

import androidx.room.Room
import androidx.room.testing.MigrationTestHelper
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.stracker.app.data.repo.ProgramRepository
import com.stracker.app.data.repo.SessionRepository
import com.stracker.app.data.repo.TemplateRepository
import com.stracker.app.data.settings.Settings
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.units.WeightUnit
import java.time.DayOfWeek
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RestSecondsTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()

    @get:Rule
    val helper = MigrationTestHelper(instrumentation, StrackerDatabase::class.java)

    @Test
    fun migrate1To2KeepsRowsAndAddsNullRest() {
        val name = "migration-test.db"
        helper.createDatabase(name, 1).apply {
            execSQL("INSERT INTO workout_template (id, name, archived) VALUES (1, 'Push', 0)")
            execSQL("INSERT INTO exercise (id, name, notes, archived) VALUES (1, 'Bench press', '', 0)")
            execSQL("INSERT INTO template_exercise (id, template_id, exercise_id, position) VALUES (1, 1, 1, 0)")
            close()
        }
        val db = helper.runMigrationsAndValidate(name, 2, true)
        db.query("SELECT exercise_id, position, rest_seconds FROM template_exercise WHERE id = 1").use {
            it.moveToFirst()
            assertEquals(1L, it.getLong(0))
            assertEquals(0, it.getInt(1))
            assertEquals(true, it.isNull(2))
        }
        db.close()
    }

    @Test
    fun startFromTemplateCopiesRestAndDuplicateKeepsIt() = runBlocking {
        val db = Room.inMemoryDatabaseBuilder(instrumentation.targetContext, StrackerDatabase::class.java)
            .addCallback(SeedCallback(instrumentation.targetContext))
            .build()
        try {
            val programs = ProgramRepository(db, db.programDao())
            val templates = TemplateRepository(db, db.templateDao(), programs)
            val sessions = SessionRepository(db, db.sessionDao(), templates, programs, FakeSettings())
            val exerciseId = db.backupDao().allExercises().first { it.type == ExerciseType.COMPOUND }.id

            val templateId = templates.create("Push")
            val withRest = templates.addExercise(templateId, exerciseId)
            templates.addExercise(templateId, exerciseId)
            templates.setRestSeconds(withRest, 90)

            val copyId = templates.duplicate(templateId)
            val copied = templates.getTemplate(copyId)!!.exercises.map { it.templateExercise.restSeconds }
            assertEquals(listOf(90, null), copied)

            val sessionId = sessions.startFromTemplate(templateId)
            val rests = sessions.getSession(sessionId)!!.exercises.map { it.sessionExercise.restSeconds }
            assertEquals(listOf(90, null), rests)

            val added = sessions.addExercise(sessionId, exerciseId)
            assertNull(db.sessionDao().getSessionExercise(added)!!.restSeconds)
        } finally {
            db.close()
        }
    }

    private class FakeSettings : SettingsRepository {
        override val settings: Flow<Settings> = MutableStateFlow(Settings())
        override suspend fun setUnit(unit: WeightUnit) {}
        override suspend fun setHighlightColor(argb: Int) {}
        override suspend fun setWeekStart(day: DayOfWeek) {}
        override suspend fun setE1rmFormula(formula: E1rmFormulaId) {}
        override suspend fun setDefaultRestSeconds(seconds: Int) {}
        override suspend fun setRestTimerEnabled(enabled: Boolean) {}
        override suspend fun replaceAll(settings: Settings) {}
    }
}
