import * as path from 'path';
import { downloadFile } from '../../media/downloadService';

export class MediaService {
    /**
     * Downloads a list of files in parallel to the specified directory.
     * Returns a map of original URL to local file path.
     */
    async downloadResources(
        urls: string[],
        destDir: string,
        prefix: string = 'file'
    ): Promise<Map<string, string>> {
        const urlToPathMap = new Map<string, string>();

        // Deduplicate URLs
        const uniqueUrls = Array.from(new Set(urls));

        const downloadPromises = uniqueUrls.map(async (url, index) => {
            // Simple extension extraction or default to .bin
            const ext = path.extname(url).split('?')[0] || '.bin';
            const fileName = `${prefix}-${index}${ext}`;
            const filePath = path.join(destDir, fileName);

            try {
                await downloadFile(url, filePath);
                urlToPathMap.set(url, filePath);
            } catch (error) {
                console.error(`[MediaService] Failed to download ${url}:`, error);
                throw new Error(`Failed to download resource: ${url}`);
            }
        });

        await Promise.all(downloadPromises);

        return urlToPathMap;
    }
}

export const mediaService = new MediaService();
