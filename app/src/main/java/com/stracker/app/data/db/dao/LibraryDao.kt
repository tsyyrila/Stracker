package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.stracker.app.data.db.ExerciseMuscleRow
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.ExerciseMuscleEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface LibraryDao {
    @Query("SELECT * FROM muscle_group WHERE archived = 0 OR :includeArchived ORDER BY name COLLATE NOCASE")
    fun observeMuscles(includeArchived: Boolean = false): Flow<List<MuscleGroupEntity>>

    @Query("SELECT * FROM muscle_group WHERE id = :id")
    suspend fun getMuscle(id: Long): MuscleGroupEntity?

    @Insert suspend fun insertMuscle(muscle: MuscleGroupEntity): Long
    @Update suspend fun updateMuscle(muscle: MuscleGroupEntity)
    @Delete suspend fun deleteMuscle(muscle: MuscleGroupEntity)

    @Query("SELECT COUNT(*) FROM exercise_muscle WHERE muscle_group_id = :muscleId")
    suspend fun countMuscleReferences(muscleId: Long): Int

    @Query("SELECT * FROM exercise WHERE archived = 0 OR :includeArchived ORDER BY name COLLATE NOCASE")
    fun observeExercises(includeArchived: Boolean = false): Flow<List<ExerciseEntity>>

    @Query("SELECT * FROM exercise WHERE id = :id")
    fun observeExercise(id: Long): Flow<ExerciseEntity?>

    @Query("SELECT * FROM exercise WHERE id = :id")
    suspend fun getExercise(id: Long): ExerciseEntity?

    @Insert suspend fun insertExercise(exercise: ExerciseEntity): Long
    @Update suspend fun updateExercise(exercise: ExerciseEntity)
    @Delete suspend fun deleteExercise(exercise: ExerciseEntity)

    @Query(
        "SELECT (SELECT COUNT(*) FROM session_exercise WHERE exercise_id = :exerciseId) + " +
            "(SELECT COUNT(*) FROM template_exercise WHERE exercise_id = :exerciseId)",
    )
    suspend fun countExerciseReferences(exerciseId: Long): Int

    @Query(
        "SELECT em.exercise_id, em.muscle_group_id, m.name AS muscle_name, em.role FROM exercise_muscle em " +
            "JOIN muscle_group m ON m.id = em.muscle_group_id ORDER BY em.role, m.name COLLATE NOCASE",
    )
    fun observeAllMappings(): Flow<List<ExerciseMuscleRow>>

    @Query("SELECT * FROM exercise_muscle WHERE exercise_id = :exerciseId")
    suspend fun getMappings(exerciseId: Long): List<ExerciseMuscleEntity>

    @Query("DELETE FROM exercise_muscle WHERE exercise_id = :exerciseId")
    suspend fun deleteMappings(exerciseId: Long)

    @Insert suspend fun insertMappings(mappings: List<ExerciseMuscleEntity>)

    @Transaction
    suspend fun replaceMappings(exerciseId: Long, mappings: List<ExerciseMuscleEntity>) {
        deleteMappings(exerciseId)
        insertMappings(mappings.map { it.copy(exerciseId = exerciseId) })
    }
}
