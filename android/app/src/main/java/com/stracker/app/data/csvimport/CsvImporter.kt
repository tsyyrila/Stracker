package com.stracker.app.data.csvimport

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.room.withTransaction
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.LibraryDao
import com.stracker.app.data.db.dao.SessionDao
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import com.stracker.app.domain.csvimport.CsvFormatException
import com.stracker.app.domain.csvimport.CsvParseResult
import com.stracker.app.domain.csvimport.CsvSession
import com.stracker.app.domain.csvimport.CsvWorkoutParser
import com.stracker.app.domain.exercise.ExerciseType
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.math.roundToLong

class CsvImportException(message: String, cause: Throwable? = null) : Exception(message, cause)

/** Weight in grams so kg values converted from lb compare equal after a round trip. */
internal data class SetKey(val exercise: Long, val grams: Long?, val reps: Int)

class CsvImportPlan internal constructor(
    val fileName: String,
    val parsed: CsvParseResult,
    val exercises: List<ExerciseEntity>,
    /** Exercise names in the file with no existing exercise, keyed by lowercase name, in file order. */
    val unmatched: List<String>,
    private val matched: Map<String, Long>,
    private val existing: Map<LocalDate, List<List<SetKey>>>,
) {
    /** Exercise id for [name], or null when it is unmatched and [mapping] leaves it to be created. */
    internal fun exerciseId(name: String, mapping: Map<String, Long?>): Long? {
        val key = name.lowercase()
        return matched[key] ?: mapping[key]
    }

    internal fun isDuplicate(session: CsvSession, mapping: Map<String, Long?>): Boolean {
        val candidates = existing[session.date] ?: return false
        val keys = session.exercises.flatMap { ex ->
            val id = exerciseId(ex.name, mapping) ?: return false
            ex.sets.map { SetKey(id, it.weightKg?.let(::grams), it.reps) }
        }
        return candidates.any { it == keys }
    }
}

data class CsvImportPreview(
    val from: LocalDate?,
    val to: LocalDate?,
    val sessionsToAdd: Int,
    val duplicates: Int,
    val withoutSets: Int,
    val setCount: Int,
)

private fun grams(kg: Double): Long = (kg * 1000).roundToLong()

@Singleton
class CsvImporter @Inject constructor(
    @ApplicationContext private val context: Context,
    private val db: StrackerDatabase,
    private val sessionDao: SessionDao,
    private val libraryDao: LibraryDao,
) {
    /** Reads and parses the file and loads what matching needs; nothing is written. */
    suspend fun read(uri: Uri): CsvImportPlan {
        val text = withContext(Dispatchers.IO) {
            try {
                context.contentResolver.openInputStream(uri)?.use { it.readBytes().decodeToString() }
            } catch (e: Exception) {
                throw CsvImportException("Cannot read the file", e)
            } ?: throw CsvImportException("Cannot read the file")
        }
        val parsed = withContext(Dispatchers.Default) {
            try {
                CsvWorkoutParser.parse(text)
            } catch (e: CsvFormatException) {
                throw CsvImportException(e.message ?: "Not a valid CSV file", e)
            }
        }
        return withContext(Dispatchers.IO) {
            val exercises = libraryDao.observeExercises(includeArchived = true).first()
            val byName = exercises.associate { it.name.lowercase() to it.id }
            val unmatched = parsed.sessions.flatMap { s -> s.exercises.map { it.name } }
                .distinctBy { it.lowercase() }
                .filter { it.lowercase() !in byName }
            val dates = parsed.sessions.map { it.date }
            val existing = if (dates.isEmpty()) {
                emptyMap()
            } else {
                sessionDao.getFinishedWithExercisesBetween(dates.min(), dates.max())
                    .map { it.sorted() }
                    .groupBy({ it.session.localDate }) { s ->
                        s.exercises.flatMap { ex ->
                            ex.sets.map { SetKey(ex.sessionExercise.exerciseId, it.weightKg?.let(::grams), it.reps) }
                        }
                    }
            }
            CsvImportPlan(fileName(uri), parsed, exercises, unmatched, byName, existing)
        }
    }

    fun preview(plan: CsvImportPlan, mapping: Map<String, Long?>): CsvImportPreview {
        val sessions = plan.parsed.sessions
        val withSets = sessions.filter { it.exercises.isNotEmpty() }
        val toAdd = withSets.filterNot { plan.isDuplicate(it, mapping) }
        val dates = sessions.map { it.date }
        return CsvImportPreview(
            from = dates.minOrNull(),
            to = dates.maxOrNull(),
            sessionsToAdd = toAdd.size,
            duplicates = withSets.size - toAdd.size,
            withoutSets = sessions.size - withSets.size,
            setCount = toAdd.sumOf { s -> s.exercises.sumOf { it.sets.size } },
        )
    }

    /** Imports the non-duplicate sessions; [mapping] maps lowercase unmatched names to an exercise id, or null to create one. */
    suspend fun import(plan: CsvImportPlan, mapping: Map<String, Long?>): Int = withContext(Dispatchers.IO) {
        val sessions = plan.parsed.sessions.filter { it.exercises.isNotEmpty() && !plan.isDuplicate(it, mapping) }
        val zone = ZoneId.systemDefault()
        db.withTransaction {
            val created = mutableMapOf<String, Long>()
            for (name in plan.unmatched) {
                val key = name.lowercase()
                if (mapping[key] == null) created[key] = libraryDao.insertExercise(ExerciseEntity(name = name, type = ExerciseType.guess(name)))
            }
            for (session in sessions) {
                val at = session.date.atTime(LocalTime.NOON).atZone(zone).toInstant()
                val sessionId = sessionDao.insertSession(
                    WorkoutSessionEntity(startedAt = at, finishedAt = at, localDate = session.date, notes = session.notes),
                )
                session.exercises.forEachIndexed { position, ex ->
                    val exerciseId = plan.exerciseId(ex.name, mapping) ?: created.getValue(ex.name.lowercase())
                    val sessionExerciseId = sessionDao.insertSessionExercise(
                        SessionExerciseEntity(sessionId = sessionId, exerciseId = exerciseId, position = position),
                    )
                    sessionDao.insertSets(
                        ex.sets.mapIndexed { i, set ->
                            SetEntryEntity(
                                sessionExerciseId = sessionExerciseId,
                                position = i,
                                weightKg = set.weightKg,
                                reps = set.reps,
                                rpe = set.rpe,
                                isWarmup = set.isWarmup,
                                isCompleted = true,
                            )
                        },
                    )
                }
            }
        }
        sessions.size
    }

    private fun fileName(uri: Uri): String = try {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }
    } catch (e: Exception) {
        null
    } ?: uri.lastPathSegment ?: "file"
}
