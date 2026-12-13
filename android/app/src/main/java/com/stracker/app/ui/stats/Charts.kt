package com.stracker.app.ui.stats

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.patrykandpatrick.vico.compose.cartesian.CartesianChartHost
import com.patrykandpatrick.vico.compose.cartesian.axis.HorizontalAxis
import com.patrykandpatrick.vico.compose.cartesian.axis.VerticalAxis
import com.patrykandpatrick.vico.compose.cartesian.data.CartesianChartModelProducer
import com.patrykandpatrick.vico.compose.cartesian.data.CartesianValueFormatter
import com.patrykandpatrick.vico.compose.cartesian.data.columnSeries
import com.patrykandpatrick.vico.compose.cartesian.data.lineSeries
import com.patrykandpatrick.vico.compose.cartesian.layer.ColumnCartesianLayer
import com.patrykandpatrick.vico.compose.cartesian.layer.LineCartesianLayer
import com.patrykandpatrick.vico.compose.cartesian.layer.rememberColumnCartesianLayer
import com.patrykandpatrick.vico.compose.cartesian.layer.rememberLine
import com.patrykandpatrick.vico.compose.cartesian.layer.rememberLineCartesianLayer
import com.patrykandpatrick.vico.compose.cartesian.Zoom
import com.patrykandpatrick.vico.compose.cartesian.data.CartesianLayerRangeProvider
import com.patrykandpatrick.vico.compose.cartesian.rememberCartesianChart
import com.patrykandpatrick.vico.compose.cartesian.rememberVicoScrollState
import com.patrykandpatrick.vico.compose.cartesian.rememberVicoZoomState
import com.patrykandpatrick.vico.compose.cartesian.CartesianChart
import com.patrykandpatrick.vico.compose.cartesian.marker.CartesianMarker
import com.patrykandpatrick.vico.compose.cartesian.marker.CartesianMarkerVisibilityListener
import com.patrykandpatrick.vico.compose.cartesian.marker.rememberDefaultCartesianMarker
import com.patrykandpatrick.vico.compose.common.Fill
import com.patrykandpatrick.vico.compose.common.component.ShapeComponent
import com.patrykandpatrick.vico.compose.common.component.rememberLineComponent
import com.patrykandpatrick.vico.compose.common.component.rememberTextComponent
import com.patrykandpatrick.vico.compose.common.data.ExtraStore
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import com.stracker.app.ui.common.EmptyState
import java.time.LocalDate
import kotlin.math.ceil
import kotlin.math.floor
import java.time.format.DateTimeFormatter

private val shortDate = DateTimeFormatter.ofPattern("d MMM")

private val epochDayFormatter = CartesianValueFormatter { _, value, _ ->
    LocalDate.ofEpochDay(value.toLong()).format(shortDate)
}

/**
 * Line over dates; x is the epoch day so gaps between sessions keep their real width.
 * With [onPointPressed] set, pressing near a point reports its date; [selected] is marked persistently.
 * [integerTicks] keeps the y axis on whole numbers, for counts such as sets.
 */
@Composable
fun DateLineChart(
    points: List<Pair<LocalDate, Double>>,
    modifier: Modifier = Modifier,
    selected: LocalDate? = null,
    onPointPressed: ((LocalDate) -> Unit)? = null,
    integerTicks: Boolean = false,
) {
    if (points.isEmpty()) {
        EmptyState("No data yet", modifier)
        return
    }
    val producer = remember { CartesianChartModelProducer() }
    LaunchedEffect(points) {
        producer.runTransaction {
            lineSeries { series(points.map { it.first.toEpochDay() }, points.map { it.second }) }
        }
    }
    val minY = points.minOf { it.second }
    val maxY = points.maxOf { it.second }
    val span = points.maxOf { it.first.toEpochDay() } - points.minOf { it.first.toEpochDay() }
    val labelSpacing = (span / 5).toInt().coerceAtLeast(1)
    val pad = ((maxY - minY) * 0.1).coerceAtLeast(1.0)
    val rangeProvider = remember(minY, maxY, integerTicks) {
        val low = (minY - pad).coerceAtLeast(0.0)
        val high = maxY + pad
        // Whole-number bounds, so the 1.0 label step below lands on whole numbers.
        if (integerTicks) {
            CartesianLayerRangeProvider.fixed(minY = floor(low), maxY = ceil(high))
        } else {
            CartesianLayerRangeProvider.fixed(minY = low, maxY = high)
        }
    }
    val accent = MaterialTheme.colorScheme.primary
    val line = LineCartesianLayer.rememberLine(remember(accent) { LineCartesianLayer.LineFill.single(Fill(accent)) })
    val lineProvider = remember(line) { LineCartesianLayer.LineProvider.series(line) }
    val marker = rememberDefaultCartesianMarker(
        label = rememberTextComponent(TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 12.sp)),
        indicator = { _ -> ShapeComponent(Fill(accent), CircleShape) },
        guideline = rememberLineComponent(Fill(MaterialTheme.colorScheme.outline), thickness = 1.dp),
    )
    val currentOnPressed by rememberUpdatedState(onPointPressed)
    val visibilityListener = remember {
        object : CartesianMarkerVisibilityListener {
            override fun onShown(marker: CartesianMarker, targets: List<CartesianMarker.Target>) {
                targets.firstOrNull()?.let { currentOnPressed?.invoke(LocalDate.ofEpochDay(it.x.toLong())) }
            }

            override fun onUpdated(marker: CartesianMarker, targets: List<CartesianMarker.Target>) =
                onShown(marker, targets)
        }
    }
    val selectedX = selected?.toEpochDay()
    val persistentMarkers: (CartesianChart.PersistentMarkerScope.(ExtraStore) -> Unit)? =
        remember(selectedX, marker) { selectedX?.let { x -> { _ -> marker at x } } }
    CartesianChartHost(
        rememberCartesianChart(
            rememberLineCartesianLayer(lineProvider = lineProvider, rangeProvider = rangeProvider),
            startAxis = VerticalAxis.rememberStart(
                itemPlacer = remember(integerTicks) {
                    if (integerTicks) VerticalAxis.ItemPlacer.step(step = { 1.0 }) else VerticalAxis.ItemPlacer.step()
                },
            ),
            bottomAxis = HorizontalAxis.rememberBottom(
                valueFormatter = epochDayFormatter,
                itemPlacer = remember(labelSpacing) { HorizontalAxis.ItemPlacer.aligned(spacing = { labelSpacing }) },
            ),
            marker = if (onPointPressed != null) marker else null,
            markerVisibilityListener = if (onPointPressed != null) visibilityListener else null,
            persistentMarkers = persistentMarkers,
            // One step per day, so the label spacing below is counted in days.
            getXStep = { _, _, _ -> 1.0 },
        ),
        producer,
        modifier.fillMaxWidth().height(240.dp),
        scrollState = rememberVicoScrollState(scrollEnabled = false),
        zoomState = rememberVicoZoomState(zoomEnabled = false, initialZoom = Zoom.Content),
    )
}

/** Columns per week; x is the week index so each week gets one evenly spaced bar. */
@Composable
fun WeekColumnChart(weeks: List<Pair<LocalDate, Double>>, modifier: Modifier = Modifier) {
    if (weeks.isEmpty()) {
        EmptyState("No data yet", modifier)
        return
    }
    val producer = remember { CartesianChartModelProducer() }
    LaunchedEffect(weeks) {
        producer.runTransaction { columnSeries { series(weeks.map { it.second }) } }
    }
    val labels = weeks.map { it.first.format(shortDate) }
    val labelSpacing = (weeks.size / 5).coerceAtLeast(1)
    val column = rememberLineComponent(Fill(MaterialTheme.colorScheme.primary), thickness = 16.dp)
    val columnProvider = remember(column) { ColumnCartesianLayer.ColumnProvider.series(column) }
    CartesianChartHost(
        rememberCartesianChart(
            rememberColumnCartesianLayer(columnProvider = columnProvider),
            // The chart shows sets; a 1.0 step (or a multiple of it when space is short) keeps labels whole.
            startAxis = VerticalAxis.rememberStart(
                itemPlacer = remember { VerticalAxis.ItemPlacer.step(step = { 1.0 }) },
            ),
            bottomAxis = HorizontalAxis.rememberBottom(
                // The model can lag one frame behind a shorter list, and Vico throws on a blank label.
                valueFormatter = CartesianValueFormatter { _, value, _ -> labels.getOrElse(value.toInt()) { "·" } },
                itemPlacer = remember(labelSpacing) { HorizontalAxis.ItemPlacer.aligned(spacing = { labelSpacing }) },
            ),
        ),
        producer,
        modifier.fillMaxWidth().height(200.dp),
        scrollState = rememberVicoScrollState(scrollEnabled = false),
        zoomState = rememberVicoZoomState(zoomEnabled = false, initialZoom = Zoom.Content),
    )
}

/**
 * Logged weights as dots with the moving average as a line. Drawn on a Canvas because the chart needs a
 * points-only series next to a line series and a switchable zero baseline.
 */
@Composable
fun BodyweightChart(
    points: List<Pair<LocalDate, Double>>,
    average: List<Pair<LocalDate, Double>>,
    fromZero: Boolean,
    format: (Double) -> String,
    modifier: Modifier = Modifier,
) {
    val primary = MaterialTheme.colorScheme.primary
    val dotColor = MaterialTheme.colorScheme.onSurfaceVariant
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val labelStyle = TextStyle(color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
    val measurer = rememberTextMeasurer()

    Canvas(modifier.fillMaxWidth().height(240.dp)) {
        if (points.isEmpty()) return@Canvas
        val left = 48.dp.toPx()
        val bottom = size.height - 20.dp.toPx()
        val top = 8.dp.toPx()
        val right = size.width - 8.dp.toPx()

        val values = points.map { it.second } + average.map { it.second }
        var minY = if (fromZero) 0.0 else values.min()
        var maxY = values.max()
        if (maxY - minY < 1.0) { minY -= 0.5; maxY += 0.5 }
        val minX = points.first().first.toEpochDay()
        val maxX = points.last().first.toEpochDay().coerceAtLeast(minX + 1)

        fun x(d: LocalDate) = left + (d.toEpochDay() - minX).toFloat() / (maxX - minX) * (right - left)
        fun y(v: Double) = (bottom - (v - minY) / (maxY - minY) * (bottom - top)).toFloat()

        for (i in 0..4) {
            val v = minY + (maxY - minY) * i / 4
            drawLine(gridColor, Offset(left, y(v)), Offset(right, y(v)), strokeWidth = 1f)
            drawLabel(measurer, format(v), Offset(0f, y(v) - 7.sp.toPx()), labelStyle)
        }
        drawLabel(measurer, points.first().first.format(shortDate), Offset(left, bottom + 4.dp.toPx()), labelStyle)
        val endLabel = points.last().first.format(shortDate)
        drawLabel(measurer, endLabel, Offset(right - measurer.measure(endLabel, labelStyle).size.width, bottom + 4.dp.toPx()), labelStyle)

        points.forEach { (d, v) -> drawCircle(dotColor, radius = 3.dp.toPx(), center = Offset(x(d), y(v))) }
        if (average.size > 1) {
            val path = Path()
            average.forEachIndexed { i, (d, v) ->
                if (i == 0) path.moveTo(x(d), y(v)) else path.lineTo(x(d), y(v))
            }
            drawPath(path, primary, style = Stroke(width = 2.5.dp.toPx()))
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawLabel(
    measurer: TextMeasurer,
    text: String,
    at: Offset,
    style: TextStyle,
) = drawText(measurer, text, at, style)
