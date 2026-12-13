package com.stracker.app.ui.settings

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.composable
import androidx.navigation.navArgument

object SettingsRoutes {
    const val ROOT = "settings"
    const val ONE_RM = "settings/one-rm"
    const val CSV_IMPORT = "settings/csv-import"
    const val CSV_IMPORT_ARG = "uri"
    internal const val CSV_IMPORT_RESULT = "csv_import_result"

    fun csvImport(uri: Uri): String = "$CSV_IMPORT?$CSV_IMPORT_ARG=${Uri.encode(uri.toString())}"
}

fun NavGraphBuilder.settingsGraph(navController: NavHostController) {
    composable(SettingsRoutes.ROOT) { entry ->
        val csvResult by entry.savedStateHandle
            .getStateFlow<String?>(SettingsRoutes.CSV_IMPORT_RESULT, null)
            .collectAsStateWithLifecycle()
        SettingsScreen(
            onBack = { navController.popBackStack() },
            onOpenOneRm = { navController.navigate(SettingsRoutes.ONE_RM) },
            onImportCsv = { uri -> navController.navigate(SettingsRoutes.csvImport(uri)) },
            csvImportResult = csvResult,
            onCsvImportResultShown = { entry.savedStateHandle[SettingsRoutes.CSV_IMPORT_RESULT] = null },
        )
    }
    composable(SettingsRoutes.ONE_RM) {
        OneRmScreen(onBack = { navController.popBackStack() })
    }
    composable(
        "${SettingsRoutes.CSV_IMPORT}?${SettingsRoutes.CSV_IMPORT_ARG}={${SettingsRoutes.CSV_IMPORT_ARG}}",
        arguments = listOf(
            navArgument(SettingsRoutes.CSV_IMPORT_ARG) {
                type = NavType.StringType
                nullable = true
            },
        ),
    ) {
        CsvImportScreen(
            onBack = { navController.popBackStack() },
            onDone = { message ->
                navController.previousBackStackEntry?.savedStateHandle?.set(SettingsRoutes.CSV_IMPORT_RESULT, message)
                navController.popBackStack()
            },
        )
    }
}
