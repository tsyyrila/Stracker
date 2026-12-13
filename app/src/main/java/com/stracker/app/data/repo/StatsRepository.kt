package com.stracker.app.data.repo

import com.stracker.app.data.db.CompletedSetRow
import com.stracker.app.data.db.dao.StatsDao
import kotlinx.coroutines.flow.Flow
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class StatsRepository @Inject constructor(private val dao: StatsDao) {
    fun observeCompletedSetsForExercise(exerciseId: Long): Flow<List<CompletedSetRow>> =
        dao.observeCompletedSetsForExercise(exerciseId)

    fun observeCompletedSetsInRange(from: LocalDate, to: LocalDate): Flow<List<CompletedSetRow>> =
        dao.observeCompletedSetsInRange(from, to)

    fun observeOldestCompletedSessionDate(): Flow<LocalDate?> = dao.observeOldestCompletedSessionDate()
}
