package com.stracker.app.data.repo

import androidx.room.withTransaction
import com.stracker.app.data.db.ExerciseMuscleRow
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.LibraryDao
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.ExerciseMuscleEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class LibraryRepository @Inject constructor(
    private val db: StrackerDatabase,
    private val dao: LibraryDao,
) {
    fun observeMuscles(includeArchived: Boolean = false): Flow<List<MuscleGroupEntity>> = dao.observeMuscles(includeArchived)
    fun observeExercises(includeArchived: Boolean = false): Flow<List<ExerciseEntity>> = dao.observeExercises(includeArchived)
    fun observeExercise(id: Long): Flow<ExerciseEntity?> = dao.observeExercise(id)
    fun observeAllMappings(): Flow<List<ExerciseMuscleRow>> = dao.observeAllMappings()

    suspend fun getExercise(id: Long): ExerciseEntity? = dao.getExercise(id)
    suspend fun getMappings(exerciseId: Long): List<ExerciseMuscleEntity> = dao.getMappings(exerciseId)

    suspend fun createMuscle(name: String): Long = dao.insertMuscle(MuscleGroupEntity(name = name.trim()))

    suspend fun renameMuscle(id: Long, name: String) {
        dao.getMuscle(id)?.let { dao.updateMuscle(it.copy(name = name.trim())) }
    }

    suspend fun setMuscleArchived(id: Long, archived: Boolean) {
        dao.getMuscle(id)?.let { dao.updateMuscle(it.copy(archived = archived)) }
    }

    suspend fun removeMuscle(id: Long): RemoveResult = db.withTransaction {
        val muscle = dao.getMuscle(id) ?: return@withTransaction RemoveResult.DELETED
        if (dao.countMuscleReferences(id) > 0) {
            dao.updateMuscle(muscle.copy(archived = true))
            RemoveResult.ARCHIVED
        } else {
            dao.deleteMuscle(muscle)
            RemoveResult.DELETED
        }
    }

    suspend fun createExercise(
        name: String,
        notes: String = "",
        primaryMuscleIds: List<Long> = emptyList(),
        secondaryMuscleIds: List<Long> = emptyList(),
    ): Long = db.withTransaction {
        val id = dao.insertExercise(ExerciseEntity(name = name.trim(), notes = notes, type = ExerciseType.guess(name)))
        dao.replaceMappings(id, mappings(id, primaryMuscleIds, secondaryMuscleIds))
        id
    }

    suspend fun updateExercise(exercise: ExerciseEntity) = dao.updateExercise(exercise.copy(name = exercise.name.trim()))

    suspend fun renameExercise(id: Long, name: String) {
        dao.getExercise(id)?.let { dao.updateExercise(it.copy(name = name.trim())) }
    }

    suspend fun setExerciseNotes(id: Long, notes: String) {
        dao.getExercise(id)?.let { dao.updateExercise(it.copy(notes = notes)) }
    }

    suspend fun setOneRm(id: Long, oneRmKg: Double?) {
        dao.getExercise(id)?.let { dao.updateExercise(it.copy(oneRmKg = oneRmKg)) }
    }

    suspend fun setExerciseType(id: Long, type: ExerciseType) {
        dao.getExercise(id)?.let { dao.updateExercise(it.copy(type = type)) }
    }

    suspend fun setExerciseArchived(id: Long, archived: Boolean) {
        dao.getExercise(id)?.let { dao.updateExercise(it.copy(archived = archived)) }
    }

    /** A muscle listed as both primary and secondary is kept as primary. */
    suspend fun setExerciseMuscles(exerciseId: Long, primaryMuscleIds: List<Long>, secondaryMuscleIds: List<Long>) =
        dao.replaceMappings(exerciseId, mappings(exerciseId, primaryMuscleIds, secondaryMuscleIds))

    suspend fun removeExercise(id: Long): RemoveResult = db.withTransaction {
        val exercise = dao.getExercise(id) ?: return@withTransaction RemoveResult.DELETED
        if (dao.countExerciseReferences(id) > 0) {
            dao.updateExercise(exercise.copy(archived = true))
            RemoveResult.ARCHIVED
        } else {
            dao.deleteExercise(exercise)
            RemoveResult.DELETED
        }
    }

    private fun mappings(exerciseId: Long, primary: List<Long>, secondary: List<Long>): List<ExerciseMuscleEntity> {
        val p = primary.distinct()
        return p.map { ExerciseMuscleEntity(exerciseId, it, MuscleRole.PRIMARY) } +
            secondary.distinct().filterNot { it in p }.map { ExerciseMuscleEntity(exerciseId, it, MuscleRole.SECONDARY) }
    }
}
