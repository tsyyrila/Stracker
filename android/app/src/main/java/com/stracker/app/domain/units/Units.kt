package com.stracker.app.domain.units

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.roundToLong

object Units {
    const val KG_PER_LB = 0.45359237
    const val KG_STEP = 2.5
    const val LB_STEP = 5.0

    // Display precision; also what makes 225 lb -> kg -> lb show as 225 again.
    private const val MAX_DECIMALS = 2

    fun step(unit: WeightUnit): Double = if (unit == WeightUnit.KG) KG_STEP else LB_STEP

    fun toDisplay(kg: Double, unit: WeightUnit): Double =
        if (unit == WeightUnit.KG) kg else kg / KG_PER_LB

    fun fromDisplay(value: Double, unit: WeightUnit): Double =
        if (unit == WeightUnit.KG) value else value * KG_PER_LB

    /** Rounds a kg value to the nearest step of [unit] and returns it in kg. */
    fun roundToStep(kg: Double, unit: WeightUnit): Double {
        val s = step(unit)
        val rounded = (toDisplay(kg, unit) / s).roundToLong() * s
        return fromDisplay(rounded, unit)
    }

    /** Formats a kg value in [unit] with at most two decimals and no trailing zeros, without the unit suffix. */
    fun format(kg: Double, unit: WeightUnit): String = formatNumber(toDisplay(kg, unit))

    fun formatWithUnit(kg: Double, unit: WeightUnit): String = "${format(kg, unit)} ${label(unit)}"

    fun label(unit: WeightUnit): String = if (unit == WeightUnit.KG) "kg" else "lb"

    /** "850 kg" below a thousand, "9.8 t" from 1000 kg; in pounds "1850 lb" and "21.6k lb". One decimal. */
    fun formatVolume(kg: Double, unit: WeightUnit): String {
        // Pounds switch at the same mass as kilograms, so a volume reads the same way in either unit.
        val large = kg >= 1000.0
        val display = toDisplay(kg, unit)
        return when {
            !large -> "${BigDecimal.valueOf(display).setScale(0, RoundingMode.HALF_UP).toPlainString()} ${label(unit)}"
            unit == WeightUnit.KG -> "${oneDecimal(display / 1000.0)} t"
            else -> "${oneDecimal(display / 1000.0)}k lb"
        }
    }

    private fun oneDecimal(value: Double): String =
        BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).toPlainString()

    /** Parses user input in [unit] (comma or dot decimal) and returns kg, or null if invalid or negative. */
    fun parse(text: String, unit: WeightUnit): Double? {
        val value = text.trim().replace(',', '.').toDoubleOrNull() ?: return null
        if (value < 0 || value.isNaN() || value.isInfinite()) return null
        return fromDisplay(value, unit)
    }

    fun formatNumber(value: Double): String =
        BigDecimal.valueOf(value).setScale(MAX_DECIMALS, RoundingMode.HALF_UP)
            .stripTrailingZeros().let { if (it.signum() == 0) BigDecimal.ZERO else it }
            .toPlainString()
}
