package com.stracker.app.data.db

import androidx.room.ColumnInfo
import androidx.room.Embedded
import androidx.room.Relation
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.data.db.entity.ProgramEntity
import com.stracker.app.data.db.entity.ProgramSlotEntity
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.TemplateExerciseEntity
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import java.time.LocalDate

data class ExerciseMuscleRow(
    @ColumnInfo(name = "exercise_id") val exerciseId: Long,
    @ColumnInfo(name = "muscle_group_id") val muscleGroupId: Long,
    @ColumnInfo(name = "muscle_name") val muscleName: String,
    val role: MuscleRole,
)

data class TemplateExerciseWithSets(
    @Embedded val templateExercise: TemplateExerciseEntity,
    @Relation(parentColumn = "exercise_id", entityColumn = "id")
    val exercise: ExerciseEntity,
    @Relation(parentColumn = "id", entityColumn = "template_exercise_id")
    val sets: List<TemplateSetEntity>,
)

data class TemplateWithExercises(
    @Embedded val template: WorkoutTemplateEntity,
    @Relation(entity = TemplateExerciseEntity::class, parentColumn = "id", entityColumn = "template_id")
    val exercises: List<TemplateExerciseWithSets>,
) {
    fun sorted(): TemplateWithExercises = copy(
        exercises = exercises.sortedBy { it.templateExercise.position }
            .map { it.copy(sets = it.sets.sortedBy { s -> s.position }) },
    )
}

data class ProgramWithSlots(
    @Embedded val program: ProgramEntity,
    @Relation(parentColumn = "id", entityColumn = "program_id")
    val slots: List<ProgramSlotEntity>,
) {
    fun sorted(): ProgramWithSlots = copy(slots = slots.sortedBy { it.position })
}

data class SessionExerciseWithSets(
    @Embedded val sessionExercise: SessionExerciseEntity,
    @Relation(parentColumn = "exercise_id", entityColumn = "id")
    val exercise: ExerciseEntity,
    @Relation(parentColumn = "id", entityColumn = "session_exercise_id")
    val sets: List<SetEntryEntity>,
)

data class SessionWithExercises(
    @Embedded val session: WorkoutSessionEntity,
    @Relation(entity = SessionExerciseEntity::class, parentColumn = "id", entityColumn = "session_id")
    val exercises: List<SessionExerciseWithSets>,
) {
    fun sorted(): SessionWithExercises = copy(
        exercises = exercises.sortedBy { it.sessionExercise.position }
            .map { it.copy(sets = it.sets.sortedBy { s -> s.position }) },
    )
}

data class CompletedSetRow(
    @ColumnInfo(name = "session_id") val sessionId: Long,
    @ColumnInfo(name = "local_date") val localDate: LocalDate,
    @ColumnInfo(name = "exercise_id") val exerciseId: Long,
    @ColumnInfo(name = "weight_kg") val weightKg: Double?,
    val reps: Int,
    @ColumnInfo(name = "is_warmup") val isWarmup: Boolean,
)
