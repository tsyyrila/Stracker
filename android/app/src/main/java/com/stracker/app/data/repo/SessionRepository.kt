package com.stracker.app.data.repo

import androidx.room.withTransaction
import com.stracker.app.data.db.SessionWithExercises
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.FinishedSessionSummary
import com.stracker.app.data.db.dao.SessionDao
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.domain.units.Units
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import java.time.Instant
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SessionRepository @Inject constructor(
    private val db: StrackerDatabase,
    private val dao: SessionDao,
    private val templates: TemplateRepository,
    private val programs: ProgramRepository,
    private val settings: SettingsRepository,
) {
    fun observeInProgress(): Flow<SessionWithExercises?> = dao.observeInProgress().map { it?.sorted() }
    fun observeFinished(): Flow<List<WorkoutSessionEntity>> = dao.observeFinished()
    fun observeFinishedWithExercises(): Flow<List<SessionWithExercises>> =
        dao.observeFinishedWithExercises().map { list -> list.map { it.sorted() } }
    fun observeSession(id: Long): Flow<SessionWithExercises?> = dao.observeSession(id).map { it?.sorted() }

    suspend fun getSession(id: Long): SessionWithExercises? = dao.getSessionWithExercises(id)?.sorted()

    suspend fun insertSession(session: WorkoutSessionEntity): Long = dao.insertSession(session)
    suspend fun updateSession(session: WorkoutSessionEntity) = dao.updateSession(session)
    suspend fun deleteSession(id: Long) {
        dao.getSession(id)?.let { dao.deleteSession(it) }
    }

    suspend fun insertExercise(exercise: SessionExerciseEntity): Long = dao.insertSessionExercise(exercise)
    suspend fun updateExercise(exercise: SessionExerciseEntity) = dao.updateSessionExercise(exercise)
    suspend fun deleteExercise(exercise: SessionExerciseEntity) = dao.deleteSessionExercise(exercise)

    suspend fun insertSet(set: SetEntryEntity): Long = dao.insertSet(set)
    suspend fun updateSet(set: SetEntryEntity) = dao.updateSet(set)
    suspend fun deleteSet(set: SetEntryEntity) = dao.deleteSet(set)

    /** Starts a freestyle session, or returns the session already in progress. */
    suspend fun startFreestyle(): Long = db.withTransaction {
        dao.getInProgress()?.id ?: dao.insertSession(newSession(null))
    }

    /** Instantiates [templateId] as a new session, or returns the session already in progress. */
    suspend fun startFromTemplate(templateId: Long): Long {
        val unit = settings.settings.first().unit
        return db.withTransaction {
            dao.getInProgress()?.let { return@withTransaction it.id }
            val template = templates.getTemplate(templateId)
            val sessionId = dao.insertSession(newSession(template?.template?.id))
            template?.exercises?.forEachIndexed { exIndex, te ->
                // Isolation exercises take no rest and no 1RM percentage, even from an old template row that has one.
                val compound = te.exercise.type == ExerciseType.COMPOUND
                val seId = dao.insertSessionExercise(
                    SessionExerciseEntity(
                        sessionId = sessionId,
                        exerciseId = te.exercise.id,
                        position = exIndex,
                        restSeconds = te.templateExercise.restSeconds.takeIf { compound },
                    ),
                )
                val oneRm = te.exercise.oneRmKg
                val last = dao.getLastCompletedSets(te.exercise.id)
                dao.insertSets(
                    te.sets.mapIndexed { i, ts ->
                        val pct = ts.percentOf1rm
                        val weight = if (compound && oneRm != null && pct != null) {
                            Units.roundToStep(oneRm * pct / 100.0, unit)
                        } else {
                            (last.getOrNull(i) ?: last.lastOrNull())?.weightKg
                        }
                        SetEntryEntity(
                            sessionExerciseId = seId, position = i, weightKg = weight,
                            reps = ts.reps, isWarmup = ts.isWarmup,
                        )
                    },
                )
            }
            sessionId
        }
    }

    /** Deletes uncompleted sets, marks the session finished and advances the rotation if it was the next slot. */
    suspend fun finish(sessionId: Long) = db.withTransaction {
        val session = dao.getSession(sessionId) ?: return@withTransaction
        if (session.finishedAt != null) return@withTransaction
        dao.deleteUncompletedSets(sessionId)
        dao.deleteEmptyExercises(sessionId)
        dao.updateSession(session.copy(finishedAt = Instant.now()))
        if (session.templateId != null && session.templateId == programs.nextTemplateId()) programs.advance()
    }

    suspend fun discard(sessionId: Long) = deleteSession(sessionId)

    suspend fun setNotes(sessionId: Long, notes: String) {
        dao.getSession(sessionId)?.let { dao.updateSession(it.copy(notes = notes)) }
    }

    suspend fun addExercise(sessionId: Long, exerciseId: Long): Long = db.withTransaction {
        val session = dao.getSession(sessionId)
        val position = dao.getSessionExercises(sessionId).size
        val seId = dao.insertSessionExercise(
            SessionExerciseEntity(sessionId = sessionId, exerciseId = exerciseId, position = position),
        )
        val last = dao.getLastCompletedSets(exerciseId).lastOrNull()
        dao.insertSet(
            SetEntryEntity(
                sessionExerciseId = seId, position = 0, weightKg = last?.weightKg, reps = last?.reps ?: 0,
                isCompleted = session?.finishedAt != null,
            ),
        )
        seId
    }

    /** Swaps the exercise; an isolation exercise drops the rest time. */
    suspend fun replaceExercise(sessionExerciseId: Long, exerciseId: Long) = db.withTransaction {
        val se = dao.getSessionExercise(sessionExerciseId) ?: return@withTransaction
        val isolation = dao.getExercise(exerciseId)?.type == ExerciseType.ISOLATION
        dao.updateSessionExercise(se.copy(exerciseId = exerciseId, restSeconds = se.restSeconds.takeUnless { isolation }))
    }

    /** Completed sets of each exercise in its last finished session, by exercise ID, in set order. */
    fun observePreviousSets(exerciseIds: List<Long>): Flow<Map<Long, List<SetEntryEntity>>> =
        if (exerciseIds.isEmpty()) {
            flowOf(emptyMap())
        } else {
            dao.observeLastCompletedSets(exerciseIds).map { rows -> rows.groupBy({ it.exerciseId }, { it.set }) }
        }

    fun observeFinishedDates(from: LocalDate, to: LocalDate): Flow<Set<LocalDate>> =
        dao.observeFinishedDatesBetween(from, to).map { it.toSet() }

    fun observeLastFinishedFromTemplate(templateId: Long): Flow<FinishedSessionSummary?> =
        dao.observeLastFinishedFromTemplate(templateId)

    suspend fun setRestSeconds(sessionExerciseId: Long, seconds: Int?) {
        dao.getSessionExercise(sessionExerciseId)?.let { dao.updateSessionExercise(it.copy(restSeconds = seconds)) }
    }

    suspend fun removeExercise(sessionExerciseId: Long) = db.withTransaction {
        val se = dao.getSessionExercise(sessionExerciseId) ?: return@withTransaction
        dao.deleteSessionExercise(se)
        dao.updateSessionExercises(
            dao.getSessionExercises(se.sessionId).mapIndexed { i, e -> e.copy(position = i) },
        )
    }

    suspend fun moveExercise(sessionExerciseId: Long, delta: Int) = db.withTransaction {
        val se = dao.getSessionExercise(sessionExerciseId) ?: return@withTransaction
        val list = dao.getSessionExercises(se.sessionId).toMutableList()
        val from = list.indexOfFirst { it.id == sessionExerciseId }
        val to = from + delta
        if (from < 0 || to !in list.indices) return@withTransaction
        list.add(to, list.removeAt(from))
        dao.updateSessionExercises(list.mapIndexed { i, e -> e.copy(position = i) })
    }

    /** Adds a set copying the last one; sets added to a finished session count as completed. */
    suspend fun addSet(sessionExerciseId: Long): Long = db.withTransaction {
        val se = dao.getSessionExercise(sessionExerciseId) ?: return@withTransaction 0L
        val finished = dao.getSession(se.sessionId)?.finishedAt != null
        val sets = dao.getSets(sessionExerciseId)
        val last = sets.lastOrNull()
        dao.insertSet(
            SetEntryEntity(
                sessionExerciseId = sessionExerciseId, position = sets.size,
                weightKg = last?.weightKg, reps = last?.reps ?: 0, isCompleted = finished,
            ),
        )
    }

    suspend fun removeSet(setId: Long) = db.withTransaction {
        val set = dao.getSet(setId) ?: return@withTransaction
        dao.deleteSet(set)
        dao.updateSets(dao.getSets(set.sessionExerciseId).mapIndexed { i, s -> s.copy(position = i) })
    }

    suspend fun moveSet(setId: Long, delta: Int) = db.withTransaction {
        val set = dao.getSet(setId) ?: return@withTransaction
        val list = dao.getSets(set.sessionExerciseId).toMutableList()
        val from = list.indexOfFirst { it.id == setId }
        val to = from + delta
        if (from < 0 || to !in list.indices) return@withTransaction
        list.add(to, list.removeAt(from))
        dao.updateSets(list.mapIndexed { i, s -> s.copy(position = i) })
    }

    private fun newSession(templateId: Long?) = WorkoutSessionEntity(
        templateId = templateId,
        startedAt = Instant.now(),
        localDate = LocalDate.now(),
    )
}
