package com.stracker.app.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

@Serializable
@Entity(
    tableName = "template_set",
    foreignKeys = [
        ForeignKey(TemplateExerciseEntity::class, ["id"], ["template_exercise_id"], onDelete = ForeignKey.CASCADE),
    ],
    indices = [Index("template_exercise_id")],
)
data class TemplateSetEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "template_exercise_id") val templateExerciseId: Long,
    val position: Int,
    val reps: Int,
    @ColumnInfo(name = "percent_of_1rm") val percentOf1rm: Double? = null,
    @ColumnInfo(name = "is_warmup") val isWarmup: Boolean = false,
)
