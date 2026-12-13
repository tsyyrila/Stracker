package com.stracker.app.data.repo

import androidx.room.withTransaction
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.TemplateWithExercises
import com.stracker.app.data.db.dao.TemplateDao
import com.stracker.app.data.db.entity.TemplateExerciseEntity
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class TemplateRepository @Inject constructor(
    private val db: StrackerDatabase,
    private val dao: TemplateDao,
    private val programRepository: ProgramRepository,
) {
    fun observeTemplates(includeArchived: Boolean = false): Flow<List<WorkoutTemplateEntity>> = dao.observeTemplates(includeArchived)

    fun observeTemplate(id: Long): Flow<TemplateWithExercises?> = dao.observeTemplateWithExercises(id).map { it?.sorted() }

    suspend fun getTemplate(id: Long): TemplateWithExercises? = dao.getTemplateWithExercises(id)?.sorted()

    suspend fun create(name: String): Long = dao.insertTemplate(WorkoutTemplateEntity(name = name.trim()))

    suspend fun rename(id: Long, name: String) {
        dao.getTemplate(id)?.let { dao.updateTemplate(it.copy(name = name.trim())) }
    }

    suspend fun setArchived(id: Long, archived: Boolean) {
        dao.getTemplate(id)?.let { dao.updateTemplate(it.copy(archived = archived)) }
    }

    /** Copies the template with its exercises and sets under a free name ("Name (copy)", "Name (copy 2)", ...). */
    suspend fun duplicate(id: Long, newName: String? = null): Long = db.withTransaction {
        val source = dao.getTemplateWithExercises(id)?.sorted() ?: error("Template $id not found")
        val names = dao.getAllNames().toSet()
        val name = newName?.trim() ?: generateSequence(1) { it + 1 }
            .map { n -> if (n == 1) "${source.template.name} (copy)" else "${source.template.name} (copy $n)" }
            .first { it !in names }
        val newId = dao.insertTemplate(WorkoutTemplateEntity(name = name))
        for (te in source.exercises) {
            val isolation = te.exercise.type == ExerciseType.ISOLATION
            val rest = if (isolation) null else te.templateExercise.restSeconds
            val teId = dao.insertTemplateExercise(te.templateExercise.copy(id = 0, templateId = newId, restSeconds = rest))
            dao.insertTemplateSets(
                te.sets.map { s ->
                    s.copy(id = 0, templateExerciseId = teId, percentOf1rm = if (isolation) null else s.percentOf1rm)
                },
            )
        }
        newId
    }

    /** Archives when a session was started from the template; otherwise deletes it and its program slots. */
    suspend fun remove(id: Long): RemoveResult = db.withTransaction {
        val template = dao.getTemplate(id) ?: return@withTransaction RemoveResult.DELETED
        if (dao.countSessionReferences(id) > 0) {
            dao.updateTemplate(template.copy(archived = true))
            RemoveResult.ARCHIVED
        } else {
            programRepository.removeTemplateFromPrograms(id)
            dao.deleteTemplate(template)
            RemoveResult.DELETED
        }
    }

    suspend fun addExercise(templateId: Long, exerciseId: Long): Long = db.withTransaction {
        val position = dao.getTemplateExercises(templateId).size
        dao.insertTemplateExercise(TemplateExerciseEntity(templateId = templateId, exerciseId = exerciseId, position = position))
    }

    suspend fun replaceExercise(templateExerciseId: Long, exerciseId: Long) = db.withTransaction {
        val te = dao.getTemplateExercise(templateExerciseId) ?: return@withTransaction
        if (isIsolation(exerciseId)) {
            dao.updateTemplateExercises(listOf(te.copy(exerciseId = exerciseId, restSeconds = null)))
            dao.updateTemplateSets(dao.getTemplateSets(te.id).map { it.copy(percentOf1rm = null) })
        } else {
            dao.updateTemplateExercises(listOf(te.copy(exerciseId = exerciseId)))
        }
    }

    suspend fun setRestSeconds(templateExerciseId: Long, seconds: Int?) = db.withTransaction {
        val te = dao.getTemplateExercise(templateExerciseId) ?: return@withTransaction
        val rest = if (isIsolation(te.exerciseId)) null else seconds
        dao.updateTemplateExercises(listOf(te.copy(restSeconds = rest)))
    }

    /** Clears percentages and rest left on isolation exercises by templates made before the rule. */
    suspend fun normalizeIsolation(templateId: Long) = db.withTransaction {
        dao.clearIsolationPercents(templateId)
        dao.clearIsolationRest(templateId)
    }

    /** Isolation exercises are planned as sets × reps: [count] rows (1–20), all with [reps] and no percentage. */
    suspend fun setIsolationSets(templateExerciseId: Long, count: Int, reps: Int) = db.withTransaction {
        val te = dao.getTemplateExercise(templateExerciseId) ?: return@withTransaction
        val n = count.coerceIn(1, MAX_ISOLATION_SETS)
        val current = dao.getTemplateSets(templateExerciseId)
        current.drop(n).forEach { dao.deleteTemplateSet(it) }
        dao.updateTemplateSets(
            current.take(n).mapIndexed { i, s -> s.copy(position = i, reps = reps, percentOf1rm = null, isWarmup = false) },
        )
        for (i in current.size until n) {
            dao.insertTemplateSet(TemplateSetEntity(templateExerciseId = templateExerciseId, position = i, reps = reps))
        }
        if (te.restSeconds != null) dao.updateTemplateExercises(listOf(te.copy(restSeconds = null)))
    }

    suspend fun removeExercise(templateExerciseId: Long) = db.withTransaction {
        val te = dao.getTemplateExercise(templateExerciseId) ?: return@withTransaction
        dao.deleteTemplateExercise(te)
        dao.updateTemplateExercises(dao.getTemplateExercises(te.templateId).mapIndexed { i, e -> e.copy(position = i) })
    }

    suspend fun reorderExercises(templateId: Long, templateExerciseIdsInOrder: List<Long>) = db.withTransaction {
        val current = dao.getTemplateExercises(templateId)
        val byId = current.associateBy { it.id }
        val ordered = templateExerciseIdsInOrder.mapNotNull { byId[it] } + current.filterNot { it.id in templateExerciseIdsInOrder }
        dao.updateTemplateExercises(ordered.mapIndexed { i, e -> e.copy(position = i) })
    }

    suspend fun addSet(templateExerciseId: Long, reps: Int, percentOf1rm: Double? = null, isWarmup: Boolean = false): Long =
        db.withTransaction {
            val position = dao.getTemplateSets(templateExerciseId).size
            val isolation = dao.getTemplateExercise(templateExerciseId)?.let { isIsolation(it.exerciseId) } == true
            dao.insertTemplateSet(
                TemplateSetEntity(
                    templateExerciseId = templateExerciseId,
                    position = position,
                    reps = reps,
                    percentOf1rm = if (isolation) null else percentOf1rm,
                    isWarmup = isWarmup,
                ),
            )
        }

    suspend fun updateSet(set: TemplateSetEntity) = db.withTransaction {
        val isolation = dao.getTemplateExercise(set.templateExerciseId)?.let { isIsolation(it.exerciseId) } == true
        dao.updateTemplateSet(if (isolation) set.copy(percentOf1rm = null) else set)
    }

    suspend fun removeSet(setId: Long) = db.withTransaction {
        val set = dao.getTemplateSet(setId) ?: return@withTransaction
        dao.deleteTemplateSet(set)
        dao.updateTemplateSets(dao.getTemplateSets(set.templateExerciseId).mapIndexed { i, s -> s.copy(position = i) })
    }

    suspend fun reorderSets(templateExerciseId: Long, setIdsInOrder: List<Long>) = db.withTransaction {
        val current = dao.getTemplateSets(templateExerciseId)
        val byId = current.associateBy { it.id }
        val ordered = setIdsInOrder.mapNotNull { byId[it] } + current.filterNot { it.id in setIdsInOrder }
        dao.updateTemplateSets(ordered.mapIndexed { i, s -> s.copy(position = i) })
    }

    private suspend fun isIsolation(exerciseId: Long): Boolean =
        dao.getExercise(exerciseId)?.type == ExerciseType.ISOLATION

    companion object {
        const val MAX_ISOLATION_SETS = 20
    }
}
