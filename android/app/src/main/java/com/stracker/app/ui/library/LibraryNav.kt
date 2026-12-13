package com.stracker.app.ui.library

import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.composable
import androidx.navigation.navArgument

object LibraryRoutes {
    const val ROOT = "library"
    const val EXERCISE = "library/exercise/{id}"
    fun exercise(id: Long) = "library/exercise/$id"
}

fun NavGraphBuilder.libraryGraph(navController: NavHostController) {
    composable(LibraryRoutes.ROOT) {
        LibraryScreen(
            onBack = { navController.popBackStack() },
            onOpenExercise = { navController.navigate(LibraryRoutes.exercise(it)) },
        )
    }
    composable(LibraryRoutes.EXERCISE, arguments = listOf(navArgument("id") { type = NavType.LongType })) { entry ->
        ExerciseDetailScreen(
            exerciseId = entry.arguments?.getLong("id") ?: 0L,
            onBack = { navController.popBackStack() },
        )
    }
}
