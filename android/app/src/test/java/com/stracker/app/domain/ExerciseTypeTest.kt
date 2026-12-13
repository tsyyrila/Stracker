package com.stracker.app.domain

import com.stracker.app.domain.exercise.ExerciseType
import org.junit.Assert.assertEquals
import org.junit.Test

class ExerciseTypeTest {
    private val isolation = listOf(
        "Ab crunch machine", "Barbell curl", "Cable crunch", "Cable curl", "Cable fly", "Calf raise", "Dumbbell curl",
        "External rotation", "EZ bar skullcrusher", "Face pull", "Hammer curl", "Hip flexor raise", "Incline dumbbell curl",
        "Lateral raise", "Leg curl", "Leg extension", "Lying leg curl", "Overhead triceps extension", "Pec deck",
        "Preacher curl", "Reverse pec deck", "Seated calf raise", "Seated leg curl", "Shrug", "Single-leg leg curl",
        "Single-leg leg extension", "Skull crusher", "Standing calf raise", "Straight-arm pulldown", "Triceps pushdown",
        "Weighted sit-up", "Wrist curl", "Y raise",
    )

    private val compound = listOf(
        "Barbell row", "Bench press", "Bulgarian split squat", "Chest-supported row", "Close-grip bench press",
        "Close-grip pulldown", "Deadlift", "Dip", "Dumbbell Romanian deadlift", "Dumbbell bench press", "Dumbbell row",
        "Dumbbell shoulder press", "Elevated high bar squat", "Football bar bench press", "Front squat", "Hack squat",
        "High bar squat", "High row", "Hip thrust", "Incline bench press", "Incline dumbbell press",
        "Incline machine press", "Landmine press", "Lat pulldown", "Leg press", "Lunge", "Machine chest press",
        "Machine row", "Machine shoulder press", "Mag grip pulldown", "Overhead press", "Pendlay row", "Pull-up",
        "Push-up", "Romanian deadlift", "Seal row", "Seated cable row", "Seated overhead press", "Single-leg leg press",
        "Smith incline press", "Split squat", "Squat", "Stiff-leg deadlift", "T-bar row", "Teres pulldown",
        "Trap bar deadlift",
    )

    @Test
    fun isolationNames() = isolation.forEach { assertEquals(it, ExerciseType.ISOLATION, ExerciseType.guess(it)) }

    @Test
    fun compoundNames() = compound.forEach { assertEquals(it, ExerciseType.COMPOUND, ExerciseType.guess(it)) }
}
