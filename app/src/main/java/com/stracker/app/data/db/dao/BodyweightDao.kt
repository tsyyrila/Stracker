package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import kotlinx.coroutines.flow.Flow
import java.time.LocalDate

@Dao
interface BodyweightDao {
    @Query("SELECT * FROM bodyweight_entry ORDER BY local_date")
    fun observeAll(): Flow<List<BodyweightEntryEntity>>

    @Query("SELECT * FROM bodyweight_entry WHERE local_date = :date")
    suspend fun getByDate(date: LocalDate): BodyweightEntryEntity?

    @Query("SELECT * FROM bodyweight_entry WHERE id = :id")
    suspend fun getById(id: Long): BodyweightEntryEntity?

    @Insert suspend fun insert(entry: BodyweightEntryEntity): Long
    @Update suspend fun update(entry: BodyweightEntryEntity)
    @Delete suspend fun delete(entry: BodyweightEntryEntity)

    @Query("DELETE FROM bodyweight_entry WHERE id = :id")
    suspend fun deleteById(id: Long)

    /** Changes the weight and the day of an entry; another entry already on the new day is replaced. */
    @Transaction
    suspend fun editEntry(id: Long, date: LocalDate, weightKg: Double) {
        val entry = getById(id) ?: return
        if (entry.localDate != date) getByDate(date)?.let { delete(it) }
        update(entry.copy(localDate = date, weightKg = weightKg))
    }

    /** One entry per calendar day: an existing entry for the same date is replaced in place. */
    @Transaction
    suspend fun upsertForDay(entry: BodyweightEntryEntity): Long {
        val existing = getByDate(entry.localDate)
        return if (existing == null) {
            insert(entry.copy(id = 0))
        } else {
            update(entry.copy(id = existing.id))
            existing.id
        }
    }
}
