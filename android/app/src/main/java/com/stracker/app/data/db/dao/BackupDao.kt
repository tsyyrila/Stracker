package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.ExerciseMuscleEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import com.stracker.app.data.db.entity.ProgramEntity
import com.stracker.app.data.db.entity.ProgramSlotEntity
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.TemplateExerciseEntity
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity

@Dao
interface BackupDao {
    @Query("SELECT * FROM muscle_group") suspend fun allMuscleGroups(): List<MuscleGroupEntity>
    @Query("SELECT * FROM exercise") suspend fun allExercises(): List<ExerciseEntity>
    @Query("SELECT * FROM exercise_muscle") suspend fun allExerciseMuscles(): List<ExerciseMuscleEntity>
    @Query("SELECT * FROM workout_template") suspend fun allTemplates(): List<WorkoutTemplateEntity>
    @Query("SELECT * FROM template_exercise") suspend fun allTemplateExercises(): List<TemplateExerciseEntity>
    @Query("SELECT * FROM template_set") suspend fun allTemplateSets(): List<TemplateSetEntity>
    @Query("SELECT * FROM program") suspend fun allPrograms(): List<ProgramEntity>
    @Query("SELECT * FROM program_slot") suspend fun allProgramSlots(): List<ProgramSlotEntity>
    @Query("SELECT * FROM workout_session") suspend fun allSessions(): List<WorkoutSessionEntity>
    @Query("SELECT * FROM session_exercise") suspend fun allSessionExercises(): List<SessionExerciseEntity>
    @Query("SELECT * FROM set_entry") suspend fun allSetEntries(): List<SetEntryEntity>
    @Query("SELECT * FROM bodyweight_entry") suspend fun allBodyweightEntries(): List<BodyweightEntryEntity>

    // Children before parents so restrict foreign keys never fire.
    @Query("DELETE FROM set_entry") suspend fun deleteSetEntries()
    @Query("DELETE FROM session_exercise") suspend fun deleteSessionExercises()
    @Query("DELETE FROM workout_session") suspend fun deleteSessions()
    @Query("DELETE FROM program_slot") suspend fun deleteProgramSlots()
    @Query("DELETE FROM program") suspend fun deletePrograms()
    @Query("DELETE FROM template_set") suspend fun deleteTemplateSets()
    @Query("DELETE FROM template_exercise") suspend fun deleteTemplateExercises()
    @Query("DELETE FROM workout_template") suspend fun deleteTemplates()
    @Query("DELETE FROM exercise_muscle") suspend fun deleteExerciseMuscles()
    @Query("DELETE FROM exercise") suspend fun deleteExercises()
    @Query("DELETE FROM muscle_group") suspend fun deleteMuscleGroups()
    @Query("DELETE FROM bodyweight_entry") suspend fun deleteBodyweightEntries()

    suspend fun deleteAll() {
        deleteSetEntries()
        deleteSessionExercises()
        deleteSessions()
        deleteProgramSlots()
        deletePrograms()
        deleteTemplateSets()
        deleteTemplateExercises()
        deleteTemplates()
        deleteExerciseMuscles()
        deleteExercises()
        deleteMuscleGroups()
        deleteBodyweightEntries()
    }

    @Insert suspend fun insertMuscleGroups(rows: List<MuscleGroupEntity>)
    @Insert suspend fun insertExercises(rows: List<ExerciseEntity>)
    @Insert suspend fun insertExerciseMuscles(rows: List<ExerciseMuscleEntity>)
    @Insert suspend fun insertTemplates(rows: List<WorkoutTemplateEntity>)
    @Insert suspend fun insertTemplateExercises(rows: List<TemplateExerciseEntity>)
    @Insert suspend fun insertTemplateSets(rows: List<TemplateSetEntity>)
    @Insert suspend fun insertPrograms(rows: List<ProgramEntity>)
    @Insert suspend fun insertProgramSlots(rows: List<ProgramSlotEntity>)
    @Insert suspend fun insertSessions(rows: List<WorkoutSessionEntity>)
    @Insert suspend fun insertSessionExercises(rows: List<SessionExerciseEntity>)
    @Insert suspend fun insertSetEntries(rows: List<SetEntryEntity>)
    @Insert suspend fun insertBodyweightEntries(rows: List<BodyweightEntryEntity>)
}
