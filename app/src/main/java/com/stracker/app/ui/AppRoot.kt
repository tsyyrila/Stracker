package com.stracker.app.ui

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.stracker.app.ui.history.HistoryRoutes
import com.stracker.app.ui.history.historyGraph
import com.stracker.app.ui.library.libraryGraph
import com.stracker.app.ui.program.ProgramRoutes
import com.stracker.app.ui.program.programGraph
import com.stracker.app.ui.settings.settingsGraph
import com.stracker.app.ui.stats.StatsRoutes
import com.stracker.app.ui.stats.statsGraph
import com.stracker.app.ui.workout.WorkoutRoutes
import com.stracker.app.ui.workout.workoutGraph

private data class RootTab(val route: String, val label: String, val icon: ImageVector)

private val rootTabs = listOf(
    RootTab(WorkoutRoutes.ROOT, "Workout", Icons.Filled.FitnessCenter),
    RootTab(HistoryRoutes.ROOT, "History", Icons.Filled.History),
    RootTab(ProgramRoutes.ROOT, "Programs", Icons.Filled.Repeat),
    RootTab(StatsRoutes.ROOT, "Stats", Icons.Filled.BarChart),
)

@Composable
fun AppRoot() {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val showBottomBar = rootTabs.any { it.route == currentRoute }
    Scaffold(
        // Top insets are left to each screen's StrackerTopBar; the bottom is handled below.
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (showBottomBar) {
                NavigationBar {
                    rootTabs.forEach { tab ->
                        NavigationBarItem(
                            selected = currentRoute == tab.route,
                            onClick = {
                                navController.navigate(tab.route) {
                                    popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = { Icon(tab.icon, contentDescription = null) },
                            label = { Text(tab.label) },
                        )
                    }
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = WorkoutRoutes.ROOT,
            // The NavigationBar already covers the system navigation bar; without it the NavHost is lifted
            // above it here, once for every screen. Consumed insets keep inner Scaffolds from padding again,
            // and imePadding only adds what the keyboard covers beyond that.
            modifier = Modifier
                .padding(padding)
                .consumeWindowInsets(padding)
                .then(
                    if (showBottomBar) Modifier
                    else Modifier.windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom)),
                )
                .imePadding(),
        ) {
            workoutGraph(navController)
            historyGraph(navController)
            programGraph(navController)
            statsGraph(navController)
            libraryGraph(navController)
            settingsGraph(navController)
        }
    }
}
