package com.stracker.app.di

import android.content.Context
import androidx.room.Room
import com.stracker.app.data.db.SeedCallback
import com.stracker.app.data.db.StrackerDatabase
import com.stracker.app.data.db.dao.BackupDao
import com.stracker.app.data.db.dao.BodyweightDao
import com.stracker.app.data.db.dao.LibraryDao
import com.stracker.app.data.db.dao.ProgramDao
import com.stracker.app.data.db.dao.SessionDao
import com.stracker.app.data.db.dao.StatsDao
import com.stracker.app.data.db.dao.TemplateDao
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DataModule {
    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): StrackerDatabase =
        Room.databaseBuilder(context, StrackerDatabase::class.java, StrackerDatabase.NAME)
            .addCallback(SeedCallback(context))
            .build()

    @Provides fun libraryDao(db: StrackerDatabase): LibraryDao = db.libraryDao()
    @Provides fun templateDao(db: StrackerDatabase): TemplateDao = db.templateDao()
    @Provides fun programDao(db: StrackerDatabase): ProgramDao = db.programDao()
    @Provides fun sessionDao(db: StrackerDatabase): SessionDao = db.sessionDao()
    @Provides fun bodyweightDao(db: StrackerDatabase): BodyweightDao = db.bodyweightDao()
    @Provides fun statsDao(db: StrackerDatabase): StatsDao = db.statsDao()
    @Provides fun backupDao(db: StrackerDatabase): BackupDao = db.backupDao()
}
