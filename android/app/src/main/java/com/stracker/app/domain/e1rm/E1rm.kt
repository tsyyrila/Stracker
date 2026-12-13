package com.stracker.app.domain.e1rm

import java.time.LocalDate

interface E1rmFormula {
    val id: E1rmFormulaId
    fun estimate(weightKg: Double, reps: Int): Double
}

object Epley : E1rmFormula {
    override val id = E1rmFormulaId.EPLEY
    override fun estimate(weightKg: Double, reps: Int): Double =
        if (reps <= 1) weightKg else weightKg * (1 + reps / 30.0)
}

object E1rmFormulas {
    fun of(id: E1rmFormulaId): E1rmFormula = when (id) {
        E1rmFormulaId.EPLEY -> Epley
    }
}

data class E1rmSetInput(
    val sessionId: Long,
    val date: LocalDate,
    val weightKg: Double?,
    val reps: Int?,
    val warmup: Boolean,
    val completed: Boolean = true,
)

/** [weightKg] and [reps] describe the set that produced [e1rmKg]. */
data class E1rmPoint(
    val sessionId: Long,
    val date: LocalDate,
    val e1rmKg: Double,
    val weightKg: Double,
    val reps: Int,
)

object E1rmCalculator {
    const val MAX_REPS = 12

    /** One point per session with that session's best estimate, ordered by date. */
    fun points(sets: List<E1rmSetInput>, formula: E1rmFormula): List<E1rmPoint> =
        sets.asSequence()
            .filter { it.completed && !it.warmup }
            .filter { (it.reps ?: 0) in 1..MAX_REPS && (it.weightKg ?: 0.0) > 0.0 }
            .groupBy { it.sessionId }
            .map { (sessionId, list) ->
                val best = list.maxBy { formula.estimate(it.weightKg!!, it.reps!!) }
                E1rmPoint(
                    sessionId = sessionId,
                    date = list.first().date,
                    e1rmKg = formula.estimate(best.weightKg!!, best.reps!!),
                    weightKg = best.weightKg,
                    reps = best.reps,
                )
            }
            .sortedWith(compareBy({ it.date }, { it.sessionId }))

    fun best(sets: List<E1rmSetInput>, formula: E1rmFormula): Double? =
        points(sets, formula).maxOfOrNull { it.e1rmKg }
}
