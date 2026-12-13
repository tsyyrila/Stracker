package com.stracker.app.domain.exercise

enum class ExerciseType {
    COMPOUND,
    ISOLATION;

    val label: String get() = name.lowercase().replaceFirstChar { it.uppercase() }

    companion object {
        /** Lower-case name fragments that mark an isolation exercise. */
        val ISOLATION_KEYWORDS = listOf(
            "curl", "raise", "extension", "fly", "pec deck", "crunch", "sit-up", "shrug", "pushdown",
            "skull crusher", "skullcrusher", "straight-arm", "external rotation", "face pull", "kickback", "pullover",
        )

        /** The default tag for an exercise, from its name. */
        fun guess(name: String): ExerciseType {
            val n = name.lowercase()
            return if (ISOLATION_KEYWORDS.any { it in n }) ISOLATION else COMPOUND
        }
    }
}
