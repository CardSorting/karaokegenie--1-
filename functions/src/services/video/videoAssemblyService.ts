import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { downloadFile } from '../media/downloadService';
import { ffmpegService } from './ffmpegService';
import { gcsService } from '../storage/gcsService';
import { mediaService } from './core/MediaService';
import { subtitleService } from './core/SubtitleService';

export interface RenderRequest {
    audioUrl: string;
    lyrics: { time: number; text: string }[];
    scenes: { time: number; imageUrl: string; }[];
    fps?: number;
    resolution?: '720p' | '1080p';
}

export class VideoAssemblyService {

    async assembleVideo(request: RenderRequest): Promise<{ url: string; duration: number }> {
        const jobId = uuidv4();
        const workDir = path.join(os.tmpdir(), `render-${jobId}`);
        await fs.ensureDir(workDir);

        console.log(`[VideoAssemblyService] Starting job ${jobId}`);

        try {
            // 1. Download Resources (Audio + Images)
            const audioUrl = request.audioUrl;
            // Collect all unique URLs: Audio + all Scene images
            const imageUrls = request.scenes.map(s => s.imageUrl).filter(url => !!url);

            console.log(`[VideoAssemblyService] Processing ${request.scenes.length} scenes with ${imageUrls.length} valid images`);

            const audioPath = path.join(workDir, 'audio.mp3');
            const urlToPathMap = await mediaService.downloadResources(imageUrls, workDir, 'image');

            await downloadFile(audioUrl, audioPath);

            // Get Audio Duration
            const duration = await ffmpegService.getDuration(audioPath);

            // 2. Create Concat File
            const sortedScenes = [...request.scenes].sort((a, b) => a.time - b.time);
            let concatList = "";

            for (let i = 0; i < sortedScenes.length; i++) {
                const scene = sortedScenes[i];
                const imgPath = urlToPathMap.get(scene.imageUrl); // Look up local path

                if (!imgPath) {
                    console.warn(`[VideoAssemblyService] Missing image for scene at ${scene.time}s`);
                    continue;
                }

                // Determine duration of this slide
                const nextScene = sortedScenes[i + 1];
                const slideDuration = nextScene ? (nextScene.time - scene.time) : (duration - scene.time);

                concatList += `file '${imgPath}'\n`;
                concatList += `duration ${Math.max(0.1, slideDuration)}\n`;
            }

            // Repeat last image to handle the final stretch if needed (FFmpeg concat demuxer quirk)
            if (sortedScenes.length > 0) {
                const lastScene = sortedScenes[sortedScenes.length - 1];
                const lastImgPath = urlToPathMap.get(lastScene.imageUrl);
                if (lastImgPath) {
                    concatList += `file '${lastImgPath}'\n`;
                }
            }

            const concatFilePath = path.join(workDir, 'images.txt');
            // Debug the concat file content
            console.log(`[VideoAssemblyService] Concat file content:\n${concatList}`);
            await fs.writeFile(concatFilePath, concatList);

            // 3. Generate Subtitles
            const srtContent = subtitleService.generateSrt(request.lyrics, duration);
            const srtPath = path.join(workDir, 'lyrics.srt');
            await fs.writeFile(srtPath, srtContent);

            // 4. Render Video
            const outputPath = path.join(workDir, 'output.mp4');
            const width = request.resolution === '1080p' ? 1920 : 1280;
            const height = request.resolution === '1080p' ? 1080 : 720;

            await ffmpegService.renderVideo(concatFilePath, audioPath, outputPath, {
                width,
                height,
                subtitlesPath: srtPath
            });

            // 5. Upload to Storage
            const destination = `rendered_videos/${jobId}.mp4`;
            await gcsService.uploadFile(outputPath, destination);
            const url = await gcsService.getSignedUrl(destination);

            return { url, duration };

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
