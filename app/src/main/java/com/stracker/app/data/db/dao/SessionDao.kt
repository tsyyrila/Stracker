package com.stracker.app.data.db.dao

import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Embedded
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.stracker.app.data.db.SessionWithExercises
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import kotlinx.coroutines.flow.Flow
import java.time.Instant
import java.time.LocalDate

@Dao
interface SessionDao {
    @Transaction
    @Query("SELECT * FROM workout_session WHERE finished_at IS NULL ORDER BY started_at DESC LIMIT 1")
    fun observeInProgress(): Flow<SessionWithExercises?>

    @Query("SELECT * FROM workout_session WHERE finished_at IS NULL ORDER BY started_at DESC LIMIT 1")
    suspend fun getInProgress(): WorkoutSessionEntity?

    @Query("SELECT * FROM workout_session WHERE finished_at IS NOT NULL ORDER BY local_date DESC, started_at DESC")
    fun observeFinished(): Flow<List<WorkoutSessionEntity>>

    @Transaction
    @Query("SELECT * FROM workout_session WHERE finished_at IS NOT NULL ORDER BY local_date DESC, started_at DESC")
    fun observeFinishedWithExercises(): Flow<List<SessionWithExercises>>

    @Transaction
    @Query("SELECT * FROM workout_session WHERE id = :id")
    fun observeSession(id: Long): Flow<SessionWithExercises?>

    @Transaction
    @Query("SELECT * FROM workout_session WHERE id = :id")
    suspend fun getSessionWithExercises(id: Long): SessionWithExercises?

    @Query("SELECT * FROM workout_session WHERE id = :id")
    suspend fun getSession(id: Long): WorkoutSessionEntity?

    @Transaction
    @Query("SELECT * FROM workout_session WHERE finished_at IS NOT NULL AND local_date BETWEEN :from AND :to")
    suspend fun getFinishedWithExercisesBetween(from: LocalDate, to: LocalDate): List<SessionWithExercises>

    @Insert suspend fun insertSession(session: WorkoutSessionEntity): Long
    @Update suspend fun updateSession(session: WorkoutSessionEntity)
    @Delete suspend fun deleteSession(session: WorkoutSessionEntity)

    @Query("SELECT * FROM session_exercise WHERE session_id = :sessionId ORDER BY position")
    suspend fun getSessionExercises(sessionId: Long): List<SessionExerciseEntity>

    @Insert suspend fun insertSessionExercise(exercise: SessionExerciseEntity): Long
    @Update suspend fun updateSessionExercise(exercise: SessionExerciseEntity)
    @Update suspend fun updateSessionExercises(exercises: List<SessionExerciseEntity>)
    @Delete suspend fun deleteSessionExercise(exercise: SessionExerciseEntity)

    @Query("SELECT * FROM set_entry WHERE session_exercise_id = :sessionExerciseId ORDER BY position")
    suspend fun getSets(sessionExerciseId: Long): List<SetEntryEntity>

    @Insert suspend fun insertSet(set: SetEntryEntity): Long
    @Insert suspend fun insertSets(sets: List<SetEntryEntity>)
    @Update suspend fun updateSet(set: SetEntryEntity)
    @Update suspend fun updateSets(sets: List<SetEntryEntity>)
    @Delete suspend fun deleteSet(set: SetEntryEntity)

    @Query("SELECT * FROM session_exercise WHERE id = :id")
    suspend fun getSessionExercise(id: Long): SessionExerciseEntity?

    @Query("SELECT * FROM set_entry WHERE id = :id")
    suspend fun getSet(id: Long): SetEntryEntity?

    @Query(
        "DELETE FROM set_entry WHERE is_completed = 0 AND session_exercise_id IN " +
            "(SELECT id FROM session_exercise WHERE session_id = :sessionId)",
    )
    suspend fun deleteUncompletedSets(sessionId: Long)

    @Query(
        "DELETE FROM session_exercise WHERE session_id = :sessionId AND id NOT IN " +
            "(SELECT session_exercise_id FROM set_entry)",
    )
    suspend fun deleteEmptyExercises(sessionId: Long)

    /** Completed sets of [exerciseId] in the most recent finished session that has any. */
    @Query(
        """
        SELECT s.* FROM set_entry s
        WHERE s.is_completed = 1 AND s.session_exercise_id = (
            SELECT x.id FROM session_exercise x
            JOIN workout_session w ON w.id = x.session_id
            WHERE x.exercise_id = :exerciseId AND w.finished_at IS NOT NULL
              AND EXISTS (SELECT 1 FROM set_entry c WHERE c.session_exercise_id = x.id AND c.is_completed = 1)
            ORDER BY w.local_date DESC, w.started_at DESC, x.position DESC
            LIMIT 1
        )
        ORDER BY s.position
        """,
    )
    suspend fun getLastCompletedSets(exerciseId: Long): List<SetEntryEntity>

    /** [getLastCompletedSets] for several exercises at once, tagged with the exercise ID. */
    @Query(
        """
        SELECT x.exercise_id AS exercise_id, s.* FROM set_entry s
        JOIN session_exercise x ON x.id = s.session_exercise_id
        WHERE s.is_completed = 1 AND x.exercise_id IN (:exerciseIds) AND x.id = (
            SELECT y.id FROM session_exercise y
            JOIN workout_session w ON w.id = y.session_id
            WHERE y.exercise_id = x.exercise_id AND w.finished_at IS NOT NULL
              AND EXISTS (SELECT 1 FROM set_entry c WHERE c.session_exercise_id = y.id AND c.is_completed = 1)
            ORDER BY w.local_date DESC, w.started_at DESC, y.position DESC
            LIMIT 1
        )
        ORDER BY x.exercise_id, s.position
        """,
    )
    fun observeLastCompletedSets(exerciseIds: List<Long>): Flow<List<PreviousSetRow>>

    @Query("SELECT * FROM exercise WHERE id = :id")
    suspend fun getExercise(id: Long): ExerciseEntity?

    @Query(
        "SELECT DISTINCT local_date FROM workout_session " +
            "WHERE finished_at IS NOT NULL AND local_date BETWEEN :from AND :to",
    )
    fun observeFinishedDatesBetween(from: LocalDate, to: LocalDate): Flow<List<LocalDate>>

    /** The most recent finished session started from [templateId], with its completed working-set volume. */
    @Query(
        """
        SELECT w.local_date AS local_date, w.started_at AS started_at, w.finished_at AS finished_at,
            COALESCE((
                SELECT SUM(COALESCE(s.weight_kg, 0) * s.reps) FROM set_entry s
                JOIN session_exercise x ON x.id = s.session_exercise_id
                WHERE x.session_id = w.id AND s.is_completed = 1 AND s.is_warmup = 0
            ), 0) AS volume_kg
        FROM workout_session w
        WHERE w.template_id = :templateId AND w.finished_at IS NOT NULL
        ORDER BY w.local_date DESC, w.started_at DESC
        LIMIT 1
        """,
    )
    fun observeLastFinishedFromTemplate(templateId: Long): Flow<FinishedSessionSummary?>
}

data class PreviousSetRow(
    @ColumnInfo(name = "exercise_id") val exerciseId: Long,
    @Embedded val set: SetEntryEntity,
)

data class FinishedSessionSummary(
    @ColumnInfo(name = "local_date") val localDate: LocalDate,
    @ColumnInfo(name = "started_at") val startedAt: Instant,
    @ColumnInfo(name = "finished_at") val finishedAt: Instant,
    @ColumnInfo(name = "volume_kg") val volumeKg: Double,
)
