package com.stracker.app.data.backup

import android.content.Context
import android.net.Uri
import androidx.room.withTransaction
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.BackupDao
import com.stracker.app.data.settings.Settings
import com.stracker.app.data.settings.SettingsRepository
import com.stracker.app.domain.color.Colors
import com.stracker.app.domain.e1rm.E1rmFormulaId
import com.stracker.app.domain.units.WeightUnit
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class BackupManager @Inject constructor(
    @ApplicationContext private val context: Context,
    private val db: StrackerDatabase,
    private val dao: BackupDao,
    private val settingsRepository: SettingsRepository,
) {
    private val json = Json {
        prettyPrint = true
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    fun suggestedFileName(today: LocalDate = LocalDate.now()): String = "stracker-backup-$today.json"

    suspend fun export(uri: Uri) = withContext(Dispatchers.IO) {
        val settings = settingsRepository.settings.first()
        val file = db.withTransaction {
            BackupFile(
                format = BACKUP_FORMAT,
                schemaVersion = schemaVersion(),
                exportedAt = Instant.now().toString(),
                settings = BackupSettings(
                    unit = settings.unit.name,
                    highlightColor = Colors.formatHex(settings.highlightColor),
                    weekStart = settings.weekStart.name,
                    e1rmFormula = settings.e1rmFormula.name,
                    defaultRestSeconds = settings.defaultRestSeconds,
                    restTimerEnabled = settings.restTimerEnabled,
                ),
                muscleGroups = dao.allMuscleGroups(),
                exercises = dao.allExercises(),
                exerciseMuscles = dao.allExerciseMuscles(),
                templates = dao.allTemplates(),
                templateExercises = dao.allTemplateExercises(),
                templateSets = dao.allTemplateSets(),
                programs = dao.allPrograms(),
                programSlots = dao.allProgramSlots(),
                sessions = dao.allSessions(),
                sessionExercises = dao.allSessionExercises(),
                sets = dao.allSetEntries(),
                bodyweightEntries = dao.allBodyweightEntries(),
            )
        }
        val out = context.contentResolver.openOutputStream(uri, "wt") ?: throw BackupException("Cannot open the file")
        out.use { it.write(json.encodeToString(BackupFile.serializer(), file).toByteArray()) }
    }

    /** Reads and validates the whole file; nothing is written. */
    suspend fun read(uri: Uri): BackupFile = withContext(Dispatchers.IO) {
        val text = try {
            context.contentResolver.openInputStream(uri)?.use { it.readBytes().decodeToString() }
        } catch (e: Exception) {
            throw BackupException("Cannot read the file", e)
        } ?: throw BackupException("Cannot read the file")
        val file = try {
            json.decodeFromString(BackupFile.serializer(), text)
        } catch (e: Exception) {
            throw BackupException("Not a valid Stracker backup", e)
        }
        if (file.format != BACKUP_FORMAT) throw BackupException("Not a Stracker backup")
        val current = schemaVersion()
        if (file.schemaVersion > current) {
            throw BackupException("This backup is from a newer app version (schema ${file.schemaVersion}); update the app first")
        }
        if (file.schemaVersion < 1) throw BackupException("Unknown schema version ${file.schemaVersion}")
        val upgraded = upgrade(file)
        parseSettings(upgraded.settings)
        validate(upgraded)
        upgraded
    }

    suspend fun restore(file: BackupFile) = withContext(Dispatchers.IO) {
        val settings = parseSettings(file.settings)
        db.withTransaction {
            dao.deleteAll()
            dao.insertMuscleGroups(file.muscleGroups)
            dao.insertExercises(file.exercises)
            dao.insertExerciseMuscles(file.exerciseMuscles)
            dao.insertTemplates(file.templates)
            dao.insertTemplateExercises(file.templateExercises)
            dao.insertTemplateSets(file.templateSets)
            dao.insertPrograms(file.programs)
            dao.insertProgramSlots(file.programSlots)
            dao.insertSessions(file.sessions)
            dao.insertSessionExercises(file.sessionExercises)
            dao.insertSetEntries(file.sets)
            dao.insertBodyweightEntries(file.bodyweightEntries)
        }
        settingsRepository.replaceAll(settings)
    }

    private fun schemaVersion(): Int = db.openHelper.readableDatabase.version

    // Each Room migration gets a matching step here, applied in order from the file's version.
    private fun upgrade(file: BackupFile): BackupFile {
        var f = file
        if (f.schemaVersion < 2) f = upgradeV1ToV2(f)
        if (f.schemaVersion < 3) f = upgradeV2ToV3(f)
        return f
    }

    // The rest fields have decode defaults, so a v1 file needs no change.
    private fun upgradeV1ToV2(file: BackupFile): BackupFile = file.copy(schemaVersion = 2)

    private fun parseSettings(s: BackupSettings): Settings = try {
        Settings(
            unit = WeightUnit.valueOf(s.unit),
            highlightColor = Colors.parseHex(s.highlightColor) ?: throw BackupException("Invalid highlight color"),
            weekStart = DayOfWeek.valueOf(s.weekStart),
            e1rmFormula = E1rmFormulaId.valueOf(s.e1rmFormula),
            defaultRestSeconds = s.defaultRestSeconds,
            restTimerEnabled = s.restTimerEnabled,
        )
    } catch (e: IllegalArgumentException) {
        throw BackupException("Invalid settings in backup", e)
    }

    private fun validate(f: BackupFile) {
        fun fail(msg: String): Nothing = throw BackupException("Invalid backup: $msg")
        fun <T> uniqueIds(name: String, rows: List<T>, id: (T) -> Long): Set<Long> {
            val ids = rows.map(id)
            if (ids.any { it <= 0 }) fail("$name has an invalid id")
            val set = ids.toSet()
            if (set.size != ids.size) fail("duplicate id in $name")
            return set
        }
        fun uniqueNames(name: String, names: List<String>) {
            if (names.any { it.isBlank() }) fail("$name has an empty name")
            if (names.map { it.lowercase() }.toSet().size != names.size) fail("duplicate name in $name")
        }

        val muscles = uniqueIds("muscleGroups", f.muscleGroups) { it.id }
        val exercises = uniqueIds("exercises", f.exercises) { it.id }
        val templates = uniqueIds("templates", f.templates) { it.id }
        val templateExercises = uniqueIds("templateExercises", f.templateExercises) { it.id }
        uniqueIds("templateSets", f.templateSets) { it.id }
        val programs = uniqueIds("programs", f.programs) { it.id }
        uniqueIds("programSlots", f.programSlots) { it.id }
        val sessions = uniqueIds("sessions", f.sessions) { it.id }
        val sessionExercises = uniqueIds("sessionExercises", f.sessionExercises) { it.id }
        uniqueIds("sets", f.sets) { it.id }
        uniqueIds("bodyweightEntries", f.bodyweightEntries) { it.id }

        uniqueNames("muscleGroups", f.muscleGroups.map { it.name })
        uniqueNames("exercises", f.exercises.map { it.name })
        uniqueNames("templates", f.templates.map { it.name })

        val pairs = f.exerciseMuscles.map { it.exerciseId to it.muscleGroupId }
        if (pairs.toSet().size != pairs.size) fail("duplicate exercise muscle mapping")
        f.exerciseMuscles.forEach {
            if (it.exerciseId !in exercises || it.muscleGroupId !in muscles) fail("exercise muscle mapping points nowhere")
        }
        f.templateExercises.forEach {
            if (it.templateId !in templates || it.exerciseId !in exercises) fail("template exercise points nowhere")
        }
        f.templateSets.forEach { if (it.templateExerciseId !in templateExercises) fail("template set points nowhere") }
        f.programSlots.forEach {
            if (it.programId !in programs || it.templateId !in templates) fail("program slot points nowhere")
        }
        f.sessions.forEach { s -> if (s.templateId != null && s.templateId !in templates) fail("session template points nowhere") }
        f.sessionExercises.forEach {
            if (it.sessionId !in sessions || it.exerciseId !in exercises) fail("session exercise points nowhere")
        }
        f.sets.forEach { if (it.sessionExerciseId !in sessionExercises) fail("set points nowhere") }
        if (f.sessions.count { it.finishedAt == null } > 1) fail("more than one session in progress")
        if (f.programs.count { it.active } > 1) fail("more than one active program")
        val dates = f.bodyweightEntries.map { it.localDate }
        if (dates.toSet().size != dates.size) fail("two bodyweight entries on one day")
    }
}
