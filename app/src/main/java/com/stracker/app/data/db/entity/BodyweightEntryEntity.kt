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
@Entity(tableName = "bodyweight_entry", indices = [Index(value = ["local_date"], unique = true)])
data class BodyweightEntryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @Serializable(with = LocalDateSerializer::class)
    @ColumnInfo(name = "local_date") val localDate: LocalDate,
    @Serializable(with = InstantSerializer::class)
    @ColumnInfo(name = "measured_at") val measuredAt: Instant,
    @ColumnInfo(name = "weight_kg") val weightKg: Double,
    val note: String? = null,
)
