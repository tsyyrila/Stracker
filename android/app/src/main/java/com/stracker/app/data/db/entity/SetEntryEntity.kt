package com.stracker.app.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

@Serializable
@Entity(
    tableName = "set_entry",
    foreignKeys = [
        ForeignKey(SessionExerciseEntity::class, ["id"], ["session_exercise_id"], onDelete = ForeignKey.CASCADE),
    ],
    indices = [Index("session_exercise_id")],
)
data class SetEntryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "session_exercise_id") val sessionExerciseId: Long,
    val position: Int,
    @ColumnInfo(name = "weight_kg") val weightKg: Double? = null,
    val reps: Int,
    val rpe: Double? = null,
    @ColumnInfo(name = "is_warmup") val isWarmup: Boolean = false,
    @ColumnInfo(name = "is_completed") val isCompleted: Boolean = false,
)
