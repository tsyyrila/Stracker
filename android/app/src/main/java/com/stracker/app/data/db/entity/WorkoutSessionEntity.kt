package com.stracker.app.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable
import com.stracker.app.data.db.InstantSerializer
import com.stracker.app.data.db.LocalDateSerializer
import java.time.Instant
import java.time.LocalDate

@Serializable
@Entity(
    tableName = "workout_session",
    foreignKeys = [
        ForeignKey(WorkoutTemplateEntity::class, ["id"], ["template_id"], onDelete = ForeignKey.SET_NULL),
    ],
    indices = [Index("template_id"), Index("local_date")],
)
data class WorkoutSessionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "template_id") val templateId: Long? = null,
    @Serializable(with = InstantSerializer::class)
    @ColumnInfo(name = "started_at") val startedAt: Instant,
    @Serializable(with = InstantSerializer::class)
    @ColumnInfo(name = "finished_at") val finishedAt: Instant? = null,
    @Serializable(with = LocalDateSerializer::class)
    @ColumnInfo(name = "local_date") val localDate: LocalDate,
    val notes: String = "",
)
