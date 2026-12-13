package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.stracker.app.data.db.TemplateWithExercises
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.TemplateExerciseEntity
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface TemplateDao {
    @Query("SELECT * FROM workout_template WHERE archived = 0 OR :includeArchived ORDER BY name COLLATE NOCASE")
    fun observeTemplates(includeArchived: Boolean = false): Flow<List<WorkoutTemplateEntity>>

    @Query("SELECT * FROM workout_template WHERE id = :id")
    suspend fun getTemplate(id: Long): WorkoutTemplateEntity?

    @Query("SELECT name FROM workout_template")
    suspend fun getAllNames(): List<String>

    @Transaction
    @Query("SELECT * FROM workout_template WHERE id = :id")
    fun observeTemplateWithExercises(id: Long): Flow<TemplateWithExercises?>

    @Transaction
    @Query("SELECT * FROM workout_template WHERE id = :id")
    suspend fun getTemplateWithExercises(id: Long): TemplateWithExercises?

    @Insert suspend fun insertTemplate(template: WorkoutTemplateEntity): Long
    @Update suspend fun updateTemplate(template: WorkoutTemplateEntity)
    @Delete suspend fun deleteTemplate(template: WorkoutTemplateEntity)

    @Query("SELECT COUNT(*) FROM workout_session WHERE template_id = :templateId")
    suspend fun countSessionReferences(templateId: Long): Int

    @Query("SELECT * FROM template_exercise WHERE template_id = :templateId ORDER BY position")
    suspend fun getTemplateExercises(templateId: Long): List<TemplateExerciseEntity>

    @Query("SELECT * FROM template_exercise WHERE id = :id")
    suspend fun getTemplateExercise(id: Long): TemplateExerciseEntity?

    @Insert suspend fun insertTemplateExercise(exercise: TemplateExerciseEntity): Long
    @Update suspend fun updateTemplateExercises(exercises: List<TemplateExerciseEntity>)
    @Delete suspend fun deleteTemplateExercise(exercise: TemplateExerciseEntity)

    @Query("SELECT * FROM template_set WHERE template_exercise_id = :templateExerciseId ORDER BY position")
    suspend fun getTemplateSets(templateExerciseId: Long): List<TemplateSetEntity>

    @Query("SELECT * FROM template_set WHERE id = :id")
    suspend fun getTemplateSet(id: Long): TemplateSetEntity?

    @Insert suspend fun insertTemplateSet(set: TemplateSetEntity): Long
    @Insert suspend fun insertTemplateSets(sets: List<TemplateSetEntity>)
    @Update suspend fun updateTemplateSet(set: TemplateSetEntity)
    @Update suspend fun updateTemplateSets(sets: List<TemplateSetEntity>)
    @Delete suspend fun deleteTemplateSet(set: TemplateSetEntity)

    @Query("SELECT * FROM exercise WHERE id = :id")
    suspend fun getExercise(id: Long): ExerciseEntity?

    @Query(
        """UPDATE template_set SET percent_of_1rm = NULL
           WHERE percent_of_1rm IS NOT NULL AND template_exercise_id IN (
             SELECT te.id FROM template_exercise te JOIN exercise e ON e.id = te.exercise_id
             WHERE te.template_id = :templateId AND e.type = 'ISOLATION')""",
    )
    suspend fun clearIsolationPercents(templateId: Long)

    @Query(
        """UPDATE template_exercise SET rest_seconds = NULL
           WHERE template_id = :templateId AND rest_seconds IS NOT NULL
             AND exercise_id IN (SELECT id FROM exercise WHERE type = 'ISOLATION')""",
    )
    suspend fun clearIsolationRest(templateId: Long)
}
