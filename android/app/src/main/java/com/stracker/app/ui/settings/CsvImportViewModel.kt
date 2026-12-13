package com.stracker.app.ui.settings

import android.net.Uri
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.stracker.app.data.csvimport.CsvImportException
import com.stracker.app.data.csvimport.CsvImportPlan
import com.stracker.app.data.csvimport.CsvImportPreview
import com.stracker.app.data.csvimport.CsvImporter
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import javax.inject.Inject

data class CsvImportState(
    val loading: Boolean = true,
    val importing: Boolean = false,
    val error: String? = null,
    val plan: CsvImportPlan? = null,
    val preview: CsvImportPreview? = null,
    /** Lowercase unmatched name to the chosen exercise id; null means create a new exercise. */
    val mapping: Map<String, Long?> = emptyMap(),
    /** Set once the import has finished; the screen shows it and leaves. */
    val doneMessage: String? = null,
)

@HiltViewModel
class CsvImportViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val importer: CsvImporter,
) : ViewModel() {
    private val _state = MutableStateFlow(CsvImportState())
    val state: StateFlow<CsvImportState> = _state.asStateFlow()

    init {
        val uri = savedStateHandle.get<String>(SettingsRoutes.CSV_IMPORT_ARG)?.let(Uri::parse)
        viewModelScope.launch {
            try {
                if (uri == null) throw CsvImportException("No file selected")
                val plan = importer.read(uri)
                val mapping = plan.unmatched.associate { it.lowercase() to null as Long? }
                val preview = withContext(Dispatchers.Default) { importer.preview(plan, mapping) }
                _state.value = CsvImportState(loading = false, plan = plan, preview = preview, mapping = mapping)
            } catch (e: CsvImportException) {
                _state.value = CsvImportState(loading = false, error = e.message)
            } catch (e: Exception) {
                _state.value = CsvImportState(loading = false, error = "Cannot read the file: ${e.message ?: e.javaClass.simpleName}")
            }
        }
    }

    fun setMapping(name: String, exerciseId: Long?) {
        val plan = _state.value.plan ?: return
        val mapping = _state.value.mapping + (name.lowercase() to exerciseId)
        _state.update { it.copy(mapping = mapping) }
        viewModelScope.launch {
            val preview = withContext(Dispatchers.Default) { importer.preview(plan, mapping) }
            _state.update { if (it.mapping == mapping) it.copy(preview = preview) else it }
        }
    }

    fun import() {
        val s = _state.value
        val plan = s.plan ?: return
        if (s.importing) return
        _state.update { it.copy(importing = true) }
        viewModelScope.launch {
            val message = try {
                val count = importer.import(plan, s.mapping)
                "Imported $count ${if (count == 1) "session" else "sessions"}"
            } catch (e: Exception) {
                "Import failed: ${e.message ?: e.javaClass.simpleName}"
            }
            _state.update { it.copy(importing = false, doneMessage = message) }
        }
    }
}
