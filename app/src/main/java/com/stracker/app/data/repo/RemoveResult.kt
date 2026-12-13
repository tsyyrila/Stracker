package com.stracker.app.data.repo

/** Outcome of a remove request under the archive rule: rows that history refers to are archived instead. */
enum class RemoveResult { DELETED, ARCHIVED }
