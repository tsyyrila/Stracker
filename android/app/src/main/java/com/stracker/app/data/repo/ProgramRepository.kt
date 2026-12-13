package com.stracker.app.data.repo

import androidx.room.withTransaction
import com.stracker.app.data.db.ProgramWithSlots
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.ProgramDao
import com.stracker.app.data.db.entity.ProgramEntity
import com.stracker.app.data.db.entity.ProgramSlotEntity
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

/**
 * `next_position` is the 0-based index of the next slot in position order; slot positions are kept
 * contiguous from 0.
 */
@Singleton
class ProgramRepository @Inject constructor(
    private val db: StrackerDatabase,
    private val dao: ProgramDao,
) {
    fun observePrograms(includeArchived: Boolean = false): Flow<List<ProgramEntity>> = dao.observePrograms(includeArchived)

    fun observeProgramsWithSlots(includeArchived: Boolean = false): Flow<List<ProgramWithSlots>> =
        dao.observeProgramsWithSlots(includeArchived).map { list -> list.map { it.sorted() } }

    fun observeProgram(id: Long): Flow<ProgramWithSlots?> = dao.observeProgramWithSlots(id).map { it?.sorted() }

    fun observeActiveProgram(): Flow<ProgramWithSlots?> = dao.observeActiveProgramWithSlots().map { it?.sorted() }

    /** Template in the active program's next slot, or null when there is no active program or it has no slots. */
    suspend fun nextTemplateId(): Long? {
        val program = dao.getActiveProgram() ?: return null
        return dao.getSlots(program.id).getOrNull(program.nextPosition)?.templateId
    }

    suspend fun create(name: String): Long = db.withTransaction {
        val makeActive = dao.getActiveProgram() == null
        dao.insertProgram(ProgramEntity(name = name.trim(), active = makeActive))
    }

    suspend fun rename(id: Long, name: String) {
        dao.getProgram(id)?.let { dao.updateProgram(it.copy(name = name.trim())) }
    }

    suspend fun setActive(id: Long) = db.withTransaction {
        val program = dao.getProgram(id) ?: return@withTransaction
        dao.deactivateAll()
        dao.updateProgram(program.copy(active = true, archived = false))
    }

    suspend fun setArchived(id: Long, archived: Boolean) {
        dao.getProgram(id)?.let { dao.updateProgram(it.copy(archived = archived, active = it.active && !archived)) }
    }

    /** History never refers to a program, so it is always deleted outright. */
    suspend fun delete(id: Long): RemoveResult {
        dao.getProgram(id)?.let { dao.deleteProgram(it) }
        return RemoveResult.DELETED
    }

    suspend fun advance() = db.withTransaction {
        val program = dao.getActiveProgram() ?: return@withTransaction
        val count = dao.getSlots(program.id).size
        if (count == 0) return@withTransaction
        dao.setNextPosition(program.id, (program.nextPosition + 1) % count)
    }

    suspend fun skip() = advance()

    suspend fun setNextPosition(programId: Long, position: Int) = db.withTransaction {
        val count = dao.getSlots(programId).size
        dao.setNextPosition(programId, if (count == 0) 0 else position.coerceIn(0, count - 1))
    }

    suspend fun addSlot(programId: Long, templateId: Long): Long = db.withTransaction {
        val position = dao.getSlots(programId).size
        dao.insertSlot(ProgramSlotEntity(programId = programId, position = position, templateId = templateId))
    }

    suspend fun reorderSlots(programId: Long, slotIdsInOrder: List<Long>) = db.withTransaction {
        val slots = dao.getSlots(programId)
        val byId = slots.associateBy { it.id }
        val ordered = slotIdsInOrder.mapNotNull { byId[it] } + slots.filterNot { it.id in slotIdsInOrder }
        rewrite(programId, slots, ordered)
    }

    suspend fun removeSlot(slotId: Long) = db.withTransaction {
        val programId = dao.getProgramIdForSlot(slotId) ?: return@withTransaction
        val slots = dao.getSlots(programId)
        rewrite(programId, slots, slots.filterNot { it.id == slotId })
    }

    /** Removes every slot holding [templateId], keeping each program's marker per the rotation rules. */
    suspend fun removeTemplateFromPrograms(templateId: Long) = db.withTransaction {
        for (programId in dao.getProgramIdsUsingTemplate(templateId)) {
            val slots = dao.getSlots(programId)
            rewrite(programId, slots, slots.filterNot { it.templateId == templateId })
        }
    }

    /**
     * Writes [newOrder] as the program's slots and moves the marker: the same slot if it survives, else another
     * slot with the same template, else whatever slot now sits at the old index.
     */
    private suspend fun rewrite(programId: Long, old: List<ProgramSlotEntity>, newOrder: List<ProgramSlotEntity>) {
        val program = dao.getProgram(programId) ?: return
        val marked = old.getOrNull(program.nextPosition)
        dao.deleteSlotsOf(programId)
        dao.insertSlots(newOrder.mapIndexed { i, s -> s.copy(position = i) })
        val newPosition = when {
            newOrder.isEmpty() -> 0
            marked == null -> program.nextPosition.coerceIn(0, newOrder.size - 1)
            else -> newOrder.indexOfFirst { it.id == marked.id }.takeIf { it >= 0 }
                ?: newOrder.indexOfFirst { it.templateId == marked.templateId }.takeIf { it >= 0 }
                ?: (program.nextPosition % newOrder.size)
        }
        dao.setNextPosition(programId, newPosition)
    }
}
