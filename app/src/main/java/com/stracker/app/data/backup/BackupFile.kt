package com.stracker.app.data.backup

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
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.serialization.Serializable

const val BACKUP_FORMAT = "stracker-backup"

@Serializable
data class BackupSettings(
    val unit: String,
    val highlightColor: String,
    val weekStart: String,
    val e1rmFormula: String,
    val defaultRestSeconds: Int = 120,
    val restTimerEnabled: Boolean = true,
)

@Serializable
data class BackupFile(
    val format: String,
    val schemaVersion: Int,
    val exportedAt: String,
    val settings: BackupSettings,
    val muscleGroups: List<MuscleGroupEntity> = emptyList(),
    val exercises: List<ExerciseEntity> = emptyList(),
    val exerciseMuscles: List<ExerciseMuscleEntity> = emptyList(),
    val templates: List<WorkoutTemplateEntity> = emptyList(),
    val templateExercises: List<TemplateExerciseEntity> = emptyList(),
    val templateSets: List<TemplateSetEntity> = emptyList(),
    val programs: List<ProgramEntity> = emptyList(),
    val programSlots: List<ProgramSlotEntity> = emptyList(),
    val sessions: List<WorkoutSessionEntity> = emptyList(),
    val sessionExercises: List<SessionExerciseEntity> = emptyList(),
    val sets: List<SetEntryEntity> = emptyList(),
    val bodyweightEntries: List<BodyweightEntryEntity> = emptyList(),
)

/** Files before schema 3 carry no exercise type, so each exercise gets the default from its name. */
fun upgradeV2ToV3(file: BackupFile): BackupFile = file.copy(
    schemaVersion = 3,
    exercises = file.exercises.map { it.copy(type = ExerciseType.guess(it.name)) },
)

class BackupException(message: String, cause: Throwable? = null) : Exception(message, cause)
