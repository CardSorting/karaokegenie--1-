import ffmpeg from 'fluent-ffmpeg';

export interface VideoFilterOptions {
    width: number;
    height: number;
    subtitlesPath?: string;
}

export class FFmpegService {

    /**
     * Probes a file to get metadata
     */
    async getDuration(filePath: string): Promise<number> {
        return new Promise((resolve, reject) => {
            ffmpeg.ffprobe(filePath, (err, metadata) => {
                if (err) reject(err);
                else resolve(metadata.format.duration || 0);
            });
        });
    }

    /**
     * Renders the final video using the inputs
     */
    async renderVideo(
        concatFilePath: string,
        audioPath: string,
        outputPath: string,
        options: VideoFilterOptions
    ): Promise<void> {
        const { width, height, subtitlesPath } = options;

        // Construct Video Filters
        // 1. Scale and Pad to maintain aspect ratio
        let vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`;

        // 2. Add Subtitles if present
        if (subtitlesPath) {
            // Escape path for ffmpeg filter
            // Windows paths might need more care, but we are on Linux/Mac usually in Cloud Run
            const escapedPath = subtitlesPath.replace(/'/g, "\\'");
            const subtitleStyle = "force_style=Fontsize=24,PrimaryColour=&H00FFFFFF,BorderStyle=1";
            vf += `,subtitles='${escapedPath}':${subtitleStyle}`;
        }

        return new Promise<void>((resolve, reject) => {
            ffmpeg()
                .input(concatFilePath)
                .inputOptions(['-f', 'concat', '-safe', '0'])
                .input(audioPath)
                .outputOptions([
                    '-c:v libx264',
                    '-pix_fmt yuv420p',
                    '-preset fast',
                    '-c:a aac',
                    '-b:a 192k',
                    '-shortest',
                    '-vf', vf
                ])
                .save(outputPath)
                .on('start', (cmd) => console.log('[FFmpegService] Command:', cmd))
                .on('end', () => resolve())
                .on('error', (err) => reject(err));
        });
    }
}

export const ffmpegService = new FFmpegService();
