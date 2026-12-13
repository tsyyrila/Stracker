package com.stracker.app.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.serialization.Serializable

@Serializable
@Entity(tableName = "exercise", indices = [Index(value = ["name"], unique = true)])
data class ExerciseEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val notes: String = "",
    @ColumnInfo(name = "one_rm_kg") val oneRmKg: Double? = null,
    val archived: Boolean = false,
    @ColumnInfo(name = "type", defaultValue = "COMPOUND") val type: ExerciseType = ExerciseType.COMPOUND,
)
