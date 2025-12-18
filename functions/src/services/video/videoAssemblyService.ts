import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { downloadFile } from '../media/downloadService';
import { lyricsToSrt } from '../../utils/subtitleUtils';
import { ffmpegService } from './ffmpegService';
import { gcsService } from '../storage/gcsService';

export interface RenderRequest {
    audioUrl: string;
    lyrics: { time: number; text: string }[];
    scenes: { time: number; imageUrl: string; }[];
    fps?: number;
    resolution?: '720p' | '1080p';
}

export class VideoAssemblyService {

    async assembleVideo(request: RenderRequest): Promise<string> {
        const jobId = uuidv4();
        const workDir = path.join(os.tmpdir(), `render-${jobId}`);
        await fs.ensureDir(workDir);

        console.log(`[VideoAssemblyService] Starting job ${jobId}`);

        try {
            // 1. Download Audio
            const audioPath = path.join(workDir, 'audio.mp3');
            await downloadFile(request.audioUrl, audioPath);

            // Get Audio Duration
            const duration = await ffmpegService.getDuration(audioPath);

            // 2. Download Images (Parallel)
            const sortedScenes = [...request.scenes].sort((a, b) => a.time - b.time);
            const imagePaths: string[] = [];

            // Map scenes to download promises
            const downloadPromises = sortedScenes.map(async (scene, index) => {
                const imgPath = path.join(workDir, `image-${index}.jpg`);
                await downloadFile(scene.imageUrl, imgPath);
                return { index, path: imgPath };
            });

            // Wait for all downloads
            const downloadedImages = await Promise.all(downloadPromises);

            // Reconstruct ordered array (Promise.all maintains order of input promises, but good to be safe)
            downloadedImages.forEach(img => imagePaths[img.index] = img.path);

            // 3. Create Concat File
            let concatList = "";
            for (let i = 0; i < sortedScenes.length; i++) {
                const scene = sortedScenes[i];
                const imgPath = imagePaths[i];

                // Determine duration of this slide
                const nextScene = sortedScenes[i + 1];
                const slideDuration = nextScene ? (nextScene.time - scene.time) : (duration - scene.time);

                concatList += `file '${imgPath}'\n`;
                concatList += `duration ${Math.max(0.1, slideDuration)}\n`;
            }

            // Repeat last image to handle the final stretch
            if (imagePaths.length > 0) {
                concatList += `file '${imagePaths[imagePaths.length - 1]}'\n`;
            }

            const concatFilePath = path.join(workDir, 'images.txt');
            await fs.writeFile(concatFilePath, concatList);

            // 4. Generate Subtitles
            const srtPath = path.join(workDir, 'lyrics.srt');
            await fs.writeFile(srtPath, lyricsToSrt(request.lyrics, duration));

            // 5. Render Video
            const outputPath = path.join(workDir, 'output.mp4');
            const width = request.resolution === '1080p' ? 1920 : 1280;
            const height = request.resolution === '1080p' ? 1080 : 720;

            await ffmpegService.renderVideo(concatFilePath, audioPath, outputPath, {
                width,
                height,
                subtitlesPath: srtPath
            });

            // 6. Upload to Storage
            const destination = `rendered_videos/${jobId}.mp4`;
            await gcsService.uploadFile(outputPath, destination);
            const url = await gcsService.getSignedUrl(destination);

            return url;

        } catch (error) {
            console.error(`[VideoAssemblyService] Job ${jobId} failed:`, error);
            throw error;
        } finally {
            // Cleanup
            await fs.remove(workDir);
        }
    }
}

export const videoAssemblyService = new VideoAssemblyService();
