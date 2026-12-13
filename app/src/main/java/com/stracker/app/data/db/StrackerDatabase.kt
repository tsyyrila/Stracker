package com.stracker.app.data.db

import androidx.room.AutoMigration
import androidx.room.Database
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import androidx.room.migration.AutoMigrationSpec
import androidx.sqlite.db.SupportSQLiteDatabase
import com.stracker.app.domain.exercise.ExerciseType
import com.stracker.app.data.db.dao.BackupDao
import com.stracker.app.data.db.dao.BodyweightDao
import com.stracker.app.data.db.dao.LibraryDao
import com.stracker.app.data.db.dao.ProgramDao
import com.stracker.app.data.db.dao.SessionDao
import com.stracker.app.data.db.dao.StatsDao
import com.stracker.app.data.db.dao.TemplateDao
import com.stracker.app.data.db.entity.BodyweightEntryEntity
import com.stracker.app.data.db.entity.ExerciseEntity
import com.stracker.app.data.db.entity.ExerciseMuscleEntity
import com.stracker.app.data.db.entity.MuscleGroupEntity
import com.stracker.app.data.db.entity.ProgramEntity
import com.stracker.app.data.db.entity.ProgramSlotEntity
import com.stracker.app.data.db.entity.SessionExerciseEntity
import com.stracker.app.data.db.entity.SetEntryEntity
import com.stracker.app.data.db.entity.TemplateExerciseEntity
import com.stracker.app.data.db.entity.TemplateSetEntity
import com.stracker.app.data.db.entity.WorkoutSessionEntity
import com.stracker.app.data.db.entity.WorkoutTemplateEntity

@Database(
    entities = [
        MuscleGroupEntity::class, ExerciseEntity::class, ExerciseMuscleEntity::class,
        WorkoutTemplateEntity::class, TemplateExerciseEntity::class, TemplateSetEntity::class,
        ProgramEntity::class, ProgramSlotEntity::class,
        WorkoutSessionEntity::class, SessionExerciseEntity::class, SetEntryEntity::class,
        BodyweightEntryEntity::class,
    ],
    version = 3,
    exportSchema = true,
    autoMigrations = [
        AutoMigration(from = 1, to = 2),
        AutoMigration(from = 2, to = 3, spec = Migration2To3::class),
    ],
)
@TypeConverters(Converters::class)
abstract class StrackerDatabase : RoomDatabase() {
    abstract fun libraryDao(): LibraryDao
    abstract fun templateDao(): TemplateDao
    abstract fun programDao(): ProgramDao
    abstract fun sessionDao(): SessionDao
    abstract fun bodyweightDao(): BodyweightDao
    abstract fun statsDao(): StatsDao
    abstract fun backupDao(): BackupDao

    companion object {
        const val NAME = "stracker.db"
    }
}

/** The column default leaves every existing exercise compound; this tags them from their names. */
class Migration2To3 : AutoMigrationSpec {
    override fun onPostMigrate(db: SupportSQLiteDatabase) {
        val keywords = ExerciseType.ISOLATION_KEYWORDS
        val where = keywords.joinToString(" OR ") { "lower(name) LIKE ?" }
        db.execSQL("UPDATE exercise SET type = 'ISOLATION' WHERE $where", keywords.map { "%$it%" }.toTypedArray())
    }
}
