package com.stracker.app.data.db.dao

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import com.stracker.app.data.db.ProgramWithSlots
import com.stracker.app.data.db.entity.ProgramEntity
import com.stracker.app.data.db.entity.ProgramSlotEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface ProgramDao {
    @Query("SELECT * FROM program WHERE archived = 0 OR :includeArchived ORDER BY name COLLATE NOCASE")
    fun observePrograms(includeArchived: Boolean = false): Flow<List<ProgramEntity>>

    @Query("SELECT * FROM program WHERE id = :id")
    suspend fun getProgram(id: Long): ProgramEntity?

    @Query("SELECT * FROM program WHERE active = 1 LIMIT 1")
    suspend fun getActiveProgram(): ProgramEntity?

    @Transaction
    @Query("SELECT * FROM program WHERE id = :id")
    fun observeProgramWithSlots(id: Long): Flow<ProgramWithSlots?>

    @Transaction
    @Query("SELECT * FROM program WHERE active = 1 LIMIT 1")
    fun observeActiveProgramWithSlots(): Flow<ProgramWithSlots?>

    @Transaction
    @Query("SELECT * FROM program WHERE archived = 0 OR :includeArchived ORDER BY name COLLATE NOCASE")
    fun observeProgramsWithSlots(includeArchived: Boolean = false): Flow<List<ProgramWithSlots>>

    @Insert suspend fun insertProgram(program: ProgramEntity): Long
    @Update suspend fun updateProgram(program: ProgramEntity)
    @Delete suspend fun deleteProgram(program: ProgramEntity)

    @Query("UPDATE program SET active = 0")
    suspend fun deactivateAll()

    @Query("UPDATE program SET next_position = :position WHERE id = :programId")
    suspend fun setNextPosition(programId: Long, position: Int)

    @Query("SELECT * FROM program_slot WHERE program_id = :programId ORDER BY position")
    suspend fun getSlots(programId: Long): List<ProgramSlotEntity>

    @Query("SELECT program_id FROM program_slot WHERE id = :slotId")
    suspend fun getProgramIdForSlot(slotId: Long): Long?

    @Query("SELECT DISTINCT program_id FROM program_slot WHERE template_id = :templateId")
    suspend fun getProgramIdsUsingTemplate(templateId: Long): List<Long>

    @Insert suspend fun insertSlot(slot: ProgramSlotEntity): Long
    @Insert suspend fun insertSlots(slots: List<ProgramSlotEntity>)
    @Update suspend fun updateSlots(slots: List<ProgramSlotEntity>)

    @Query("DELETE FROM program_slot WHERE program_id = :programId")
    suspend fun deleteSlotsOf(programId: Long)
}
