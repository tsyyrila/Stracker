package com.stracker.app.domain

import com.stracker.app.domain.units.Units
import com.stracker.app.domain.units.WeightUnit
import org.junit.Assert.assertEquals
import org.junit.Test

class VolumeFormatTest {

    @Test
    fun kilogramsBelowAThousandAreWholeKilograms() {
        assertEquals("0 kg", Units.formatVolume(0.0, WeightUnit.KG))
        assertEquals("850 kg", Units.formatVolume(850.0, WeightUnit.KG))
    }

    @Test
    fun kilogramsFromAThousandAreTonnesWithOneDecimal() {
        assertEquals("1.0 t", Units.formatVolume(1000.0, WeightUnit.KG))
        assertEquals("9.8 t", Units.formatVolume(9840.0, WeightUnit.KG))
    }

    @Test
    fun poundsBelowAThousandKilogramsAreWholePounds() {
        assertEquals("0 lb", Units.formatVolume(0.0, WeightUnit.LB))
        assertEquals("1874 lb", Units.formatVolume(850.0, WeightUnit.LB))
    }

    @Test
    fun poundsFromAThousandKilogramsAreThousandsOfPounds() {
        assertEquals("2.2k lb", Units.formatVolume(1000.0, WeightUnit.LB))
        assertEquals("21.7k lb", Units.formatVolume(9840.0, WeightUnit.LB))
    }
}
