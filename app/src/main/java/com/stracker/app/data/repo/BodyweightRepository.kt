package com.stracker.app.data.repo

import com.stracker.app.data.db.dao.BodyweightDao
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import kotlinx.coroutines.flow.Flow
import java.time.Instant
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class BodyweightRepository @Inject constructor(private val dao: BodyweightDao) {
    fun observeAll(): Flow<List<BodyweightEntryEntity>> = dao.observeAll()

    suspend fun upsert(date: LocalDate, weightKg: Double, note: String? = null, measuredAt: Instant = Instant.now()): Long =
        dao.upsertForDay(BodyweightEntryEntity(localDate = date, measuredAt = measuredAt, weightKg = weightKg, note = note))

    suspend fun edit(id: Long, date: LocalDate, weightKg: Double) = dao.editEntry(id, date, weightKg)

    suspend fun delete(id: Long) = dao.deleteById(id)
}
