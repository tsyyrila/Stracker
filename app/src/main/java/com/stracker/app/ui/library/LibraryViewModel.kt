package com.stracker.app.ui.library

import android.database.sqlite.SQLiteConstraintException
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.db.ExerciseMuscleRow
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.RemoveResult
import com.stracker.app.domain.exercise.ExerciseType
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class LibraryState(
    val exercises: List<ExerciseEntity> = emptyList(),
    val muscles: List<MuscleGroupEntity> = emptyList(),
    val mappings: Map<Long, List<ExerciseMuscleRow>> = emptyMap(),
)

@HiltViewModel
class LibraryViewModel @Inject constructor(private val repo: LibraryRepository) : ViewModel() {
    val state: StateFlow<LibraryState> = combine(
        repo.observeExercises(includeArchived = true),
        repo.observeMuscles(includeArchived = true),
        repo.observeAllMappings(),
    ) { e, m, map -> LibraryState(e, m, map.groupBy { it.exerciseId }) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), LibraryState())

    private val _message = MutableStateFlow<String?>(null)
    val message: StateFlow<String?> = _message.asStateFlow()
    fun clearMessage() { _message.value = null }

    private fun run(block: suspend () -> Unit) {
        viewModelScope.launch {
            try {
                block()
            } catch (e: SQLiteConstraintException) {
                _message.value = "That name is already in use"
            }
        }
    }

    fun createExercise(name: String) = run { repo.createExercise(name) }
    fun renameExercise(id: Long, name: String) = run { repo.renameExercise(id, name) }
    fun setNotes(id: Long, notes: String) = run { repo.setExerciseNotes(id, notes) }
    fun setExerciseType(id: Long, type: ExerciseType) = run { repo.setExerciseType(id, type) }
    fun setExerciseArchived(id: Long, archived: Boolean) = run { repo.setExerciseArchived(id, archived) }
    fun removeExercise(id: Long, onDeleted: () -> Unit = {}) = run {
        when (repo.removeExercise(id)) {
            RemoveResult.DELETED -> onDeleted()
            RemoveResult.ARCHIVED -> _message.value = "Used in history or templates, so it was archived instead"
        }
    }

    fun setMuscleRole(exerciseId: Long, muscleId: Long, role: MuscleRole?) = run {
        val current = repo.getMappings(exerciseId).associate { it.muscleGroupId to it.role }.toMutableMap()
        if (role == null) current.remove(muscleId) else current[muscleId] = role
        repo.setExerciseMuscles(
            exerciseId,
            current.filterValues { it == MuscleRole.PRIMARY }.keys.toList(),
            current.filterValues { it == MuscleRole.SECONDARY }.keys.toList(),
        )
    }

    fun createMuscle(name: String) = run { repo.createMuscle(name) }
    fun renameMuscle(id: Long, name: String) = run { repo.renameMuscle(id, name) }
    fun setMuscleArchived(id: Long, archived: Boolean) = run { repo.setMuscleArchived(id, archived) }
    fun removeMuscle(id: Long) = run {
        if (repo.removeMuscle(id) == RemoveResult.ARCHIVED) {
            _message.value = "Mapped to exercises, so it was archived instead"
        }
    }
}
