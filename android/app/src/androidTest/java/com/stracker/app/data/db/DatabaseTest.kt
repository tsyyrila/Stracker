package com.stracker.app.data.db

import android.database.sqlite.SQLiteConstraintException
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import com.stracker.app.data.repo.BodyweightRepository
import com.stracker.app.data.repo.ProgramRepository
import com.stracker.app.data.repo.TemplateRepository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate

@RunWith(AndroidJUnit4::class)
class DatabaseTest {
    private lateinit var db: StrackerDatabase
    private lateinit var programs: ProgramRepository
    private lateinit var templates: TemplateRepository

    @Before
    fun setUp() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        db = Room.inMemoryDatabaseBuilder(context, StrackerDatabase::class.java)
            .addCallback(SeedCallback(context))
            .build()
        programs = ProgramRepository(db, db.programDao())
        templates = TemplateRepository(db, db.templateDao(), programs)
    }

    @After
    fun tearDown() = db.close()

    @Test
    fun seedsLibraryBeforeFirstQuery() = runBlocking {
        val muscles = db.libraryDao().observeMuscles().first()
        val exercises = db.libraryDao().observeExercises().first()
        assertEquals(15, muscles.size)
        assertEquals(43, exercises.size)
        val bench = exercises.single { it.name == "Bench press" }
        val mappings = db.libraryDao().observeAllMappings().first().filter { it.exerciseId == bench.id }
        assertEquals(listOf("Chest"), mappings.filter { it.role.name == "PRIMARY" }.map { it.muscleName })
        assertEquals(setOf("Triceps", "Front delts"), mappings.filter { it.role.name == "SECONDARY" }.map { it.muscleName }.toSet())
    }

    @Test
    fun muscleNameIsUnique() = runBlocking {
        assertConstraint { db.libraryDao().insertMuscle(MuscleGroupEntity(name = "Chest")) }
    }

    @Test
    fun exerciseNameIsUnique() = runBlocking {
        assertConstraint { db.libraryDao().insertExercise(ExerciseEntity(name = "Bench press")) }
    }

    @Test
    fun templateNameIsUnique() = runBlocking {
        db.templateDao().insertTemplate(WorkoutTemplateEntity(name = "Push"))
        assertConstraint { db.templateDao().insertTemplate(WorkoutTemplateEntity(name = "Push")) }
    }

    @Test
    fun bodyweightIsOnePerDay() = runBlocking {
        val repo = BodyweightRepository(db.bodyweightDao())
        val day = LocalDate.of(2026, 3, 1)
        repo.upsert(day, 80.0)
        repo.upsert(day, 79.5)
        val all = repo.observeAll().first()
        assertEquals(1, all.size)
        assertEquals(79.5, all.single().weightKg, 0.0)
    }

    @Test
    fun advanceAndSkipWrapAround() = runBlocking {
        val (programId, _) = programWith("A", "B", "C")
        assertEquals(0, marker(programId))
        programs.advance()
        programs.skip()
        assertEquals(2, marker(programId))
        programs.advance()
        assertEquals(0, marker(programId))
    }

    @Test
    fun onlyOneProgramIsActive() = runBlocking {
        val first = programs.create("First")
        val second = programs.create("Second")
        programs.setActive(second)
        val all = programs.observePrograms().first()
        assertEquals(listOf(second), all.filter { it.active }.map { it.id })
        assertTrue(all.any { it.id == first })
    }

    @Test
    fun reorderKeepsMarkerOnSameTemplate() = runBlocking {
        val (programId, t) = programWith("A", "B", "C")
        programs.advance() // marker on B
        val slots = db.programDao().getSlots(programId)
        programs.reorderSlots(programId, slots.reversed().map { it.id })
        assertEquals(t.getValue("B"), programs.nextTemplateId())
    }

    @Test
    fun removingMarkedSlotPrefersSameTemplateElseSamePosition() = runBlocking {
        val (programId, t) = programWith("A", "B", "C", "B")
        programs.advance() // marker on first B
        programs.removeSlot(db.programDao().getSlots(programId)[1].id)
        assertEquals(t.getValue("B"), programs.nextTemplateId())
        assertEquals(2, marker(programId))

        programs.removeSlot(db.programDao().getSlots(programId)[2].id)
        assertEquals(0, marker(programId)) // removed the last slot: wraps to the first
        assertEquals(t.getValue("A"), programs.nextTemplateId())
    }

    @Test
    fun removingOtherSlotKeepsMarker() = runBlocking {
        val (programId, t) = programWith("A", "B", "C")
        programs.advance()
        programs.advance() // marker on C
        programs.removeSlot(db.programDao().getSlots(programId)[0].id)
        assertEquals(t.getValue("C"), programs.nextTemplateId())
        assertEquals(1, marker(programId))
    }

    @Test
    fun deletingTemplateRemovesItsSlotsAndKeepsMarker() = runBlocking {
        val (programId, t) = programWith("A", "B", "C")
        programs.advance()
        programs.advance() // marker on C
        templates.remove(t.getValue("A"))
        assertEquals(2, db.programDao().getSlots(programId).size)
        assertEquals(t.getValue("C"), programs.nextTemplateId())
    }

    @Test
    fun emptyProgramHasNoNextTemplate() = runBlocking {
        programs.create("Empty")
        programs.advance()
        assertNull(programs.nextTemplateId())
    }

    private suspend fun programWith(vararg names: String): Pair<Long, Map<String, Long>> {
        val ids = names.distinct().associateWith { templates.create(it) }
        val programId = programs.create("Rotation")
        programs.setActive(programId)
        names.forEach { programs.addSlot(programId, ids.getValue(it)) }
        return programId to ids
    }

    private suspend fun marker(programId: Long): Int = db.programDao().getProgram(programId)!!.nextPosition

    private suspend fun assertConstraint(block: suspend () -> Unit) {
        try {
            block()
            fail("Expected a unique constraint violation")
        } catch (_: SQLiteConstraintException) {
        }
    }
}
