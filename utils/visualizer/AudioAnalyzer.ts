/**
 * Audio analysis result containing frequency data and computed values.
 */
export interface AudioAnalysis {
    frequencyData: Uint8Array | null;
    bassScale: number;
}

const BASS_BINS = 8; // Number of frequency bins to analyze for bass
const BASS_INTENSITY = 0.15; // How much bass affects the scale

/**
 * Analyzes audio data from a Web Audio API AnalyserNode.
 * Provides computed values for visualization effects.
 */
export class AudioAnalyzer {
    /**
     * Analyze the current audio state.
     * @param analyser - Web Audio API AnalyserNode (can be null if no audio)
     * @returns Analysis result with frequency data and computed bass scale
     */
    analyze(analyser: AnalyserNode | null): AudioAnalysis {
        if (!analyser) {
            return {
                frequencyData: null,
                bassScale: 1.0
            };
        }

        const bufferLength = analyser.frequencyBinCount;
        const frequencyData = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(frequencyData);

        // Calculate bass energy from low frequency bins
        let bassEnergy = 0;
        for (let i = 0; i < BASS_BINS; i++) {
            bassEnergy += frequencyData[i];
        }
        bassEnergy /= BASS_BINS;

        // Convert to scale multiplier
        const bassScale = 1.0 + (bassEnergy / 255) * BASS_INTENSITY;

        return {
            frequencyData,
            bassScale
        };
    }

    /**
     * Render an audio spectrum visualization.
     * @param ctx - Canvas rendering context
     * @param frequencyData - Frequency data from analyze()
     * @param width - Canvas width
     * @param height - Canvas height
     */
    renderSpectrum(
        ctx: CanvasRenderingContext2D,
        frequencyData: Uint8Array,
        width: number,
        height: number
    ): void {
        const barCount = 120;
        const step = Math.floor(frequencyData.length / barCount);
        const barWidth = width / barCount;

        for (let i = 0; i < barCount; i++) {
            let val = 0;
            for (let j = 0; j < step; j++) {
                val += frequencyData[i * step + j];
            }
            val /= step;

            const barHeight = Math.pow((val / 255), 1.5) * (height * 0.25);
            if (barHeight > 1) {
                ctx.fillStyle = 'rgba(255,255,255,0.3)';
                ctx.fillRect(i * barWidth, height - barHeight, barWidth - 1, barHeight);
            }
        }
    }
}

// Singleton instance for convenience
export const audioAnalyzer = new AudioAnalyzer();
