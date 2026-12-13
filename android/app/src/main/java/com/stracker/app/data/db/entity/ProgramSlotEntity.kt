package com.stracker.app.data.db.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

@Serializable
@Entity(
    tableName = "program_slot",
    foreignKeys = [
        ForeignKey(ProgramEntity::class, ["id"], ["program_id"], onDelete = ForeignKey.CASCADE),
        ForeignKey(WorkoutTemplateEntity::class, ["id"], ["template_id"], onDelete = ForeignKey.CASCADE),
    ],
    indices = [Index("program_id"), Index("template_id")],
)
data class ProgramSlotEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "program_id") val programId: Long,
    val position: Int,
    @ColumnInfo(name = "template_id") val templateId: Long,
)
