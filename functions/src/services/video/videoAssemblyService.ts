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

    async assembleVideo(request: RenderRequest): Promise<string> {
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

            // We can download everything in parallel using MediaService, 
            // OR keep audio separate if we want clear naming. 
            // Let's do audio separate to ensure we know which file is audio clearly, 
            // though MediaService returns a Map so we could look it up.

            // Download audio
            const audioPath = path.join(workDir, 'audio.mp3');
            await mediaService.downloadResources([audioUrl], workDir, 'audio'); // This might name it audio-0.mp3/bin
            // Actually MediaService naming is index based. Let's just use simple download for audio 
            // or modify MediaService to handle single files better?
            // Reverting to manual download for single audio file for simplicity/clarity, 
            // or use downloadFile directly if imported (it was imported in original file).
            // Let's use downloadFile from media/downloadService which MediaService wraps.
            // Wait, I can still use the new service if I want, but let's stick to the specific naming for ffmpeg concat simplicity.

            // Re-using mediaService for images is the big win here.
            const urlToPathMap = await mediaService.downloadResources(imageUrls, workDir, 'image');

            // Handle Audio manually for precise naming or just use the map if I passed it into mediaService.
            // Let's manually download audio to a known path 'audio.mp3' for simplicity in this specific flow.
            // Importing downloadFile from correct location (it was in ../media/downloadService)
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
