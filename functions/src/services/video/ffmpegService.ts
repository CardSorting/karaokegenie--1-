import ffmpeg from 'fluent-ffmpeg';
import { FFmpegCommandBuilder } from './core/FFmpegCommandBuilder';

export interface VideoRenderOptions {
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
        options: VideoRenderOptions
    ): Promise<void> {
        const { width, height, subtitlesPath } = options;

        const builder = new FFmpegCommandBuilder();

        // 1. Setup Inputs
        builder.addInput(concatFilePath, ['-f concat', '-safe 0']);
        builder.addInput(audioPath);

        // 2. Setup Video Filters
        // Scale and Pad to maintain aspect ratio
        let vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`;

        // Add Subtitles if present
        if (subtitlesPath) {
            const escapedPath = subtitlesPath.replace(/'/g, "\\'");
            // Simple hardcoded style for now, can be moved to config later
            const subtitleStyle = "force_style=Fontsize=24,PrimaryColour=&H00FFFFFF,BorderStyle=1";
            vf += `,subtitles='${escapedPath}':${subtitleStyle}`;
        }

        // Use 'vf' output option instead of complex filter for this simple chain 
        // (alternatively could use complex filter builder if it gets more complex)
        builder.addOutputOption(`-vf ${vf}`);

        // 3. Setup Encoding Options
        builder
            .setVideoCodec('libx264', 'fast', 'yuv420p')
            .setAudioCodec('aac', '192k')
            .addOutputOption('-shortest')
            .setOutput(outputPath);

        const config = builder.build();

        return new Promise<void>((resolve, reject) => {
            const cmd = ffmpeg();

            // Apply inputs
            config.inputs.forEach((input, i) => {
                cmd.input(input);
                if (config.inputOptions[i] && config.inputOptions[i].length > 0) {
                    // Split options string if multiple options in one string or pass array
                    // Builder stored as array of strings, but inputOptions expects array of strings or single string
                    // We stored as array of strings in builder (logic inside addInput)
                    cmd.inputOptions(config.inputOptions[i]);
                    // Actually builder stores string[] for inputOptions. 
                    // Let's verify builder logic: this.inputOptions.push(options); -> options is string[]
                }
            });

            // Apply output options
            cmd.outputOptions(config.outputOptions);

            cmd.save(config.output)
                .on('start', (commandLine) => console.log('[FFmpegService] Command:', commandLine))
                .on('end', () => resolve())
                .on('error', (err) => {
                    console.error('[FFmpegService] Error:', err);
                    reject(err);
                });
        });
    }
}

export const ffmpegService = new FFmpegService();
