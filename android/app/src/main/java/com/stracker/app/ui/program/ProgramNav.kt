package com.stracker.app.ui.program

import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.composable
import androidx.navigation.navArgument

object ProgramRoutes {
    const val ROOT = "programs"
    const val PROGRAM = "programs/program/{programId}"
    const val TEMPLATE = "programs/template/{templateId}"

    fun program(id: Long) = "programs/program/$id"
    fun template(id: Long) = "programs/template/$id"
}

fun NavGraphBuilder.programGraph(navController: NavHostController) {
    composable(ProgramRoutes.ROOT) {
        ProgramsRootScreen(
            navController = navController,
            onOpenProgram = { navController.navigate(ProgramRoutes.program(it)) },
            onOpenTemplate = { navController.navigate(ProgramRoutes.template(it)) },
        )
    }
    composable(
        ProgramRoutes.PROGRAM,
        arguments = listOf(navArgument("programId") { type = NavType.LongType }),
    ) {
        ProgramDetailScreen(onBack = { navController.popBackStack() })
    }
    composable(
        ProgramRoutes.TEMPLATE,
        arguments = listOf(navArgument("templateId") { type = NavType.LongType }),
    ) {
        TemplateEditorScreen(
            onBack = { navController.popBackStack() },
            onOpenTemplate = { id ->
                navController.navigate(ProgramRoutes.template(id)) {
                    popUpTo(ProgramRoutes.TEMPLATE) { inclusive = true }
                }
            },
        )
    }
}
