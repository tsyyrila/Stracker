package com.stracker.app.data.db

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.room.RoomDatabase
import androidx.sqlite.db.SupportSQLiteDatabase
import com.stracker.app.data.db.entity.MuscleRole
import com.stracker.app.domain.exercise.ExerciseType
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class SeedLibrary(val muscleGroups: List<String>, val exercises: List<SeedExercise>)

@Serializable
data class SeedExercise(val name: String, val primary: List<String> = emptyList(), val secondary: List<String> = emptyList())

/**
 * Seeds the starter library inside Room's onCreate, which runs while the database is being opened,
 * so no query can see an empty library.
 */
class SeedCallback(private val loadJson: () -> String) : RoomDatabase.Callback() {
    constructor(context: Context) : this({
        context.assets.open(ASSET).bufferedReader().use { it.readText() }
    })

    override fun onCreate(db: SupportSQLiteDatabase) {
        seed(db, Json { ignoreUnknownKeys = true }.decodeFromString(SeedLibrary.serializer(), loadJson()))
    }

    companion object {
        const val ASSET = "library.json"

        fun seed(db: SupportSQLiteDatabase, library: SeedLibrary) {
            val muscleIds = library.muscleGroups.associateWith { name ->
                db.insert("muscle_group", SQLiteDatabase.CONFLICT_ABORT, ContentValues().apply {
                    put("name", name)
                    put("archived", 0)
                })
            }
            for (exercise in library.exercises) {
                val exerciseId = db.insert("exercise", SQLiteDatabase.CONFLICT_ABORT, ContentValues().apply {
                    put("name", exercise.name)
                    put("notes", "")
                    putNull("one_rm_kg")
                    put("archived", 0)
                    put("type", ExerciseType.guess(exercise.name).name)
                })
                val roles = exercise.primary.map { it to MuscleRole.PRIMARY } +
                    exercise.secondary.map { it to MuscleRole.SECONDARY }
                for ((muscle, role) in roles) {
                    val muscleId = muscleIds[muscle] ?: error("Seed exercise ${exercise.name} names unknown muscle $muscle")
                    db.insert("exercise_muscle", SQLiteDatabase.CONFLICT_ABORT, ContentValues().apply {
                        put("exercise_id", exerciseId)
                        put("muscle_group_id", muscleId)
                        put("role", role.name)
                    })
                }
            }
        }
    }
}
