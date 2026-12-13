package com.stracker.app.ui.stats

import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable

object StatsRoutes { const val ROOT = "stats" }

fun NavGraphBuilder.statsGraph(navController: NavHostController) {
    composable(StatsRoutes.ROOT) {
        StatsScreen(navController)
    }
}
