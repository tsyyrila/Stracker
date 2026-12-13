package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Query
import com.stracker.app.data.db.CompletedSetRow
import kotlinx.coroutines.flow.Flow
import java.time.LocalDate

@Dao
interface StatsDao {
    @Query(
        "SELECT s.id AS session_id, s.local_date, se.exercise_id, e.weight_kg, e.reps, e.is_warmup " +
            "FROM set_entry e JOIN session_exercise se ON se.id = e.session_exercise_id " +
            "JOIN workout_session s ON s.id = se.session_id " +
            "WHERE e.is_completed = 1 AND s.finished_at IS NOT NULL AND se.exercise_id = :exerciseId " +
            "ORDER BY s.local_date, s.started_at",
    )
    fun observeCompletedSetsForExercise(exerciseId: Long): Flow<List<CompletedSetRow>>

    @Query(
        "SELECT s.id AS session_id, s.local_date, se.exercise_id, e.weight_kg, e.reps, e.is_warmup " +
            "FROM set_entry e JOIN session_exercise se ON se.id = e.session_exercise_id " +
            "JOIN workout_session s ON s.id = se.session_id " +
            "WHERE e.is_completed = 1 AND s.finished_at IS NOT NULL " +
            "AND s.local_date BETWEEN :from AND :to ORDER BY s.local_date",
    )
    fun observeCompletedSetsInRange(from: LocalDate, to: LocalDate): Flow<List<CompletedSetRow>>

    @Query("SELECT MIN(local_date) FROM workout_session WHERE finished_at IS NOT NULL")
    fun observeOldestCompletedSessionDate(): Flow<LocalDate?>
}
