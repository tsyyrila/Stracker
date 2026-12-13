package com.stracker.app.ui.program

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.db.ExerciseMuscleRow
import com.stracker.app.data.db.ProgramWithSlots
import com.stracker.app.data.db.TemplateWithExercises
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity
import com.stracker.app.data.repo.LibraryRepository
import com.stracker.app.data.repo.ProgramRepository
import com.stracker.app.data.repo.RemoveResult
import com.stracker.app.data.repo.TemplateRepository
import com.stracker.app.data.settings.Settings
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.load.MuscleTarget
import com.stracker.app.domain.load.PlannedExercise
import com.stracker.app.domain.load.WeeklyLoadCalculator
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

private fun <T> Flow<T>.state(vm: ViewModel, initial: T): StateFlow<T> =
    stateIn(vm.viewModelScope, SharingStarted.WhileSubscribed(5_000), initial)

fun muscleTargets(rows: List<ExerciseMuscleRow>): Map<Long, List<MuscleTarget>> =
    rows.groupBy { it.exerciseId }.mapValues { (_, list) ->
        list.map { MuscleTarget(it.muscleGroupId, it.role == MuscleRole.PRIMARY) }
    }

@HiltViewModel
class ProgramsRootViewModel @Inject constructor(
    private val programs: ProgramRepository,
    private val templates: TemplateRepository,
) : ViewModel() {
    val programList: StateFlow<List<ProgramWithSlots>> = programs.observeProgramsWithSlots().state(this, emptyList())
    val templateList: StateFlow<List<WorkoutTemplateEntity>> = templates.observeTemplates().state(this, emptyList())

    fun createProgram(name: String, then: (Long) -> Unit) = viewModelScope.launch { then(programs.create(name)) }
    fun createTemplate(name: String, then: (Long) -> Unit) = viewModelScope.launch { then(templates.create(name)) }
    fun setActive(id: Long) = viewModelScope.launch { programs.setActive(id) }
}

data class PlannedMuscle(val name: String, val sets: Double)

data class ProgramDetailState(
    val program: ProgramWithSlots? = null,
    val templateNames: Map<Long, String> = emptyMap(),
    val planned: List<PlannedMuscle> = emptyList(),
)

@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class ProgramDetailViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val programs: ProgramRepository,
    private val templates: TemplateRepository,
    library: LibraryRepository,
) : ViewModel() {
    private val programId: Long = checkNotNull(savedStateHandle["programId"])

    val pickableTemplates: StateFlow<List<WorkoutTemplateEntity>> = templates.observeTemplates().state(this, emptyList())

    private val slotTemplates: Flow<List<TemplateWithExercises>> =
        programs.observeProgram(programId).flatMapLatest { p ->
            val ids = p?.slots?.map { it.templateId }?.distinct().orEmpty()
            if (ids.isEmpty()) flowOf(emptyList())
            else combine(ids.map { templates.observeTemplate(it) }) { arr -> arr.filterNotNull() }
        }

    val state: StateFlow<ProgramDetailState> = combine(
        programs.observeProgram(programId),
        templates.observeTemplates(includeArchived = true),
        slotTemplates,
        library.observeAllMappings(),
        library.observeMuscles(includeArchived = true),
    ) { program, allTemplates, withExercises, mappings, muscles ->
        val byTemplate = withExercises.associateBy { it.template.id }
        val planned = program?.slots.orEmpty().flatMap { slot ->
            byTemplate[slot.templateId]?.exercises.orEmpty().map { te ->
                PlannedExercise(te.exercise.id, te.sets.count { !it.isWarmup })
            }
        }
        val names = muscles.associate { it.id to it.name }
        val perMuscle = WeeklyLoadCalculator.plannedSets(planned, muscleTargets(mappings))
            .map { (id, sets) -> PlannedMuscle(names[id] ?: "?", sets) }
            .sortedByDescending { it.sets }
        ProgramDetailState(program, allTemplates.associate { it.id to it.name }, perMuscle)
    }.state(this, ProgramDetailState())

    fun rename(name: String) = viewModelScope.launch { programs.rename(programId, name) }
    fun setActive() = viewModelScope.launch { programs.setActive(programId) }
    fun delete(then: () -> Unit) = viewModelScope.launch { programs.delete(programId); then() }
    fun addSlot(templateId: Long) = viewModelScope.launch { programs.addSlot(programId, templateId) }
    fun removeSlot(slotId: Long) = viewModelScope.launch { programs.removeSlot(slotId) }
    fun setNext(position: Int) = viewModelScope.launch { programs.setNextPosition(programId, position) }

    fun moveSlot(index: Int, delta: Int) = viewModelScope.launch {
        val ids = state.value.program?.slots?.map { it.id }?.toMutableList() ?: return@launch
        val target = index + delta
        if (target !in ids.indices) return@launch
        ids.add(target, ids.removeAt(index))
        programs.reorderSlots(programId, ids)
    }
}

@HiltViewModel
class TemplateEditorViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val templates: TemplateRepository,
    library: LibraryRepository,
    settingsRepository: SettingsRepository,
) : ViewModel() {
    private val templateId: Long = checkNotNull(savedStateHandle["templateId"])

    val template: StateFlow<TemplateWithExercises?> = templates.observeTemplate(templateId).state(this, null)
    val exercises: StateFlow<List<ExerciseEntity>> = library.observeExercises().state(this, emptyList())
    val settings: StateFlow<Settings> = settingsRepository.settings.state(this, Settings())

    init {
        viewModelScope.launch { templates.normalizeIsolation(templateId) }
    }

    fun rename(name: String) = viewModelScope.launch { templates.rename(templateId, name) }
    fun duplicate(then: (Long) -> Unit) = viewModelScope.launch { then(templates.duplicate(templateId)) }
    fun remove(then: (RemoveResult) -> Unit) = viewModelScope.launch { then(templates.remove(templateId)) }
    fun restore() = viewModelScope.launch { templates.setArchived(templateId, false) }

    private val _newlyAdded = MutableStateFlow<Set<Long>>(emptySet())

    /** Template exercises added in this editor that have not opened their card yet. */
    val newlyAdded: StateFlow<Set<Long>> = _newlyAdded.asStateFlow()

    fun consumeNewlyAdded(templateExerciseId: Long) = _newlyAdded.update { it - templateExerciseId }

    fun addExercise(exerciseId: Long) = viewModelScope.launch {
        val teId = templates.addExercise(templateId, exerciseId)
        _newlyAdded.update { it + teId }
        templates.addSet(teId, reps = 5)
    }
    fun replaceExercise(templateExerciseId: Long, exerciseId: Long) =
        viewModelScope.launch { templates.replaceExercise(templateExerciseId, exerciseId) }
    fun removeExercise(templateExerciseId: Long) = viewModelScope.launch { templates.removeExercise(templateExerciseId) }
    fun setRestSeconds(templateExerciseId: Long, seconds: Int?) =
        viewModelScope.launch { templates.setRestSeconds(templateExerciseId, seconds) }

    fun moveExercise(index: Int, delta: Int) = viewModelScope.launch {
        val ids = template.value?.exercises?.map { it.templateExercise.id }?.toMutableList() ?: return@launch
        val target = index + delta
        if (target !in ids.indices) return@launch
        ids.add(target, ids.removeAt(index))
        templates.reorderExercises(templateId, ids)
    }

    /** New sets copy the last set so a straight-sets scheme needs one tap per set. */
    fun addSet(templateExerciseId: Long, last: TemplateSetEntity?) = viewModelScope.launch {
        templates.addSet(templateExerciseId, last?.reps ?: 5, last?.percentOf1rm, false)
    }
    fun updateSet(set: TemplateSetEntity) = viewModelScope.launch { templates.updateSet(set) }
    fun setIsolationSets(templateExerciseId: Long, count: Int, reps: Int) =
        viewModelScope.launch { templates.setIsolationSets(templateExerciseId, count, reps) }
    fun removeSet(setId: Long) = viewModelScope.launch { templates.removeSet(setId) }

    fun moveSet(templateExerciseId: Long, setIds: List<Long>, index: Int, delta: Int) = viewModelScope.launch {
        val ids = setIds.toMutableList()
        val target = index + delta
        if (target !in ids.indices) return@launch
        ids.add(target, ids.removeAt(index))
        templates.reorderSets(templateExerciseId, ids)
    }
}
