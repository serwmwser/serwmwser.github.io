package online.himeet.app.alarms

import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.sin

/** Синтезирует громкую мелодию будильника в PCM прямо на устройстве, без аудиофайлов. */
internal object MelodySynth {
    const val SAMPLE_RATE = 44100
    private const val TWO_PI = 2.0 * PI
    private data class Tone(val hz: Double, val start: Double, val dur: Double, val wave: Int, val gain: Double)

    private fun sequence(tones: MutableList<Tone>, notes: List<Pair<Double, Double>>, wave: Int, gain: Double, offset: Double): Double {
        var cursor = offset
        for ((hz, dur) in notes) {
            if (hz > 0.0 && dur > 0.0) tones.add(Tone(hz, cursor, dur, wave, gain))
            cursor += dur
        }
        return cursor
    }

    private fun build(id: String): Pair<Double, List<Tone>> {
        val tones = mutableListOf<Tone>()
        var end: Double
        when (id) {
            "dawn" -> {
                end = sequence(tones, listOf(523.25 to .28, 659.25 to .28, 783.99 to .32, 1046.5 to .48, 783.99 to .26, 1046.5 to .62, 0.0 to .28), 0, .95, 0.0)
                end = sequence(tones, listOf(261.63 to .5, 329.63 to .5, 392.0 to .5, 523.25 to .6, 0.0 to .25), 1, .5, end)
            }
            "soft" -> {
                end = sequence(tones, listOf(392.0 to .42, 440.0 to .42, 392.0 to .42, 349.23 to .42, 440.0 to .5, 0.0 to .3), 0, .85, 0.0)
            }
            "bell" -> {
                end = sequence(tones, listOf(880.0 to .2, 1174.66 to .2, 880.0 to .2, 1174.66 to .2, 1318.51 to .3, 0.0 to .25), 1, .95, 0.0)
                end = sequence(tones, listOf(440.0 to .55, 587.33 to .55, 659.25 to .6, 0.0 to .2), 0, .5, end)
            }
            "pulse" -> {
                end = sequence(tones, (1..6).flatMap { listOf(880.0 to .12, 0.0 to .1) }, 2, .55, 0.0)
                end = sequence(tones, (1..3).flatMap { listOf(660.0 to .16, 0.0 to .08) }, 1, .65, end)
            }
            "signal" -> {
                end = sequence(tones, listOf(1000.0 to .35, 0.0 to .1, 1000.0 to .35, 0.0 to .1, 1200.0 to .55, 0.0 to .3), 3, .6, 0.0)
                end = sequence(tones, listOf(500.0 to .35, 0.0 to .1, 500.0 to .35, 0.0 to .1, 600.0 to .55, 0.0 to .3), 1, .55, end)
            }
            else -> {
                end = sequence(tones, listOf(880.0 to .22, 0.0 to .12, 880.0 to .22, 0.0 to .12, 1174.66 to .3, 0.0 to .25, 880.0 to .22, 0.0 to .12, 880.0 to .22, 0.0 to .28), 1, .95, 0.0)
            }
        }
        return (end + 0.3) to tones
    }

    private fun sample(wave: Int, phase: Double): Double {
        return when (wave) {
            1 -> (2.0 / PI) * asin(sin(phase))
            2 -> if (sin(phase) >= 0.0) 1.0 else -1.0
            3 -> 2.0 * (phase / TWO_PI - floor(phase / TWO_PI + 0.5))
            else -> sin(phase)
        }
    }

    fun render(id: String): ShortArray {
        val (duration, tones) = build(id)
        val frames = (duration * SAMPLE_RATE).toInt().coerceAtLeast(SAMPLE_RATE / 4)
        val out = ShortArray(frames)
        for (tone in tones) {
            val start = (tone.start * SAMPLE_RATE).toInt()
            val length = (tone.dur * SAMPLE_RATE).toInt().coerceAtLeast(1)
            when (tone.wave) {
                1 -> {
                    val basePhase = TWO_PI * tone.hz / SAMPLE_RATE
                    for (i in 0 until length) {
                        val frame = start + i
                        if (frame < 0 || frame >= frames) break
                        val progress = i.toDouble() / length
                        val attack = (i / (0.015 * SAMPLE_RATE)).coerceAtMost(1.0)
                        val envelope = attack * (1.0 - progress).pow(0.85)
                        val value = tone.gain * 0.95 * envelope * (2.0 / PI) * asin(sin(basePhase * i))
                        write(out, frame, value)
                    }
                }
                2 -> {
                    val basePhase = TWO_PI * tone.hz / SAMPLE_RATE
                    for (i in 0 until length) {
                        val frame = start + i
                        if (frame < 0 || frame >= frames) break
                        val progress = i.toDouble() / length
                        val attack = (i / (0.01 * SAMPLE_RATE)).coerceAtMost(1.0)
                        val envelope = attack * (1.0 - progress).pow(0.8)
                        val value = tone.gain * 0.65 * envelope * (if (sin(basePhase * i) >= 0.0) 1.0 else -1.0)
                        write(out, frame, value)
                    }
                }
                3 -> {
                    val basePhase = TWO_PI * tone.hz / SAMPLE_RATE
                    for (i in 0 until length) {
                        val frame = start + i
                        if (frame < 0 || frame >= frames) break
                        val progress = i.toDouble() / length
                        val attack = (i / (0.01 * SAMPLE_RATE)).coerceAtMost(1.0)
                        val envelope = attack * (1.0 - progress).pow(0.85)
                        val phase = basePhase * i
                        val saw = 2.0 * (phase / TWO_PI - floor(phase / TWO_PI + 0.5))
                        val value = tone.gain * 0.55 * envelope * saw
                        write(out, frame, value)
                    }
                }
                else -> {
                    val basePhase = TWO_PI * tone.hz / SAMPLE_RATE
                    for (i in 0 until length) {
                        val frame = start + i
                        if (frame < 0 || frame >= frames) break
                        val progress = i.toDouble() / length
                        val attack = (i / (0.02 * SAMPLE_RATE)).coerceAtMost(1.0)
                        val envelope = attack * (1.0 - progress).pow(0.9)
                        val value = tone.gain * 0.9 * envelope * sin(basePhase * i)
                        write(out, frame, value)
                    }
                }
            }
        }
        return out
    }

    private fun write(out: ShortArray, frame: Int, value: Double) {
        val mixed = out[frame].toDouble() + value * Short.MAX_VALUE
        out[frame] = mixed.coerceIn(-Short.MAX_VALUE.toDouble(), Short.MAX_VALUE.toDouble()).toInt().toShort()
    }
}
