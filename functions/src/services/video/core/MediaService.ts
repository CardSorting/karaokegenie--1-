import * as path from 'path';
import { downloadFile } from '../../media/downloadService';

import { pMap } from '../../../utils/concurrency';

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

        // Limit concurrency to 5 downloads at a time to prevent network/memory spikes
        await pMap(uniqueUrls, 5, async (url: string, index: number) => {
            // Simple extension extraction or default to .bin
            const ext = path.extname(url).split('?')[0] || '.bin';
            const fileName = `${prefix}-${index}${ext}`;
            const filePath = path.join(destDir, fileName);

            try {
                await downloadFile(url, filePath);
                urlToPathMap.set(url, filePath);
            } catch (error) {
                console.error(`[MediaService] Failed to download ${url}:`, error);
                // We might want to throw or just log. Throwing fails the whole job.
                throw new Error(`Failed to download resource: ${url}`);
            }
        });

        return urlToPathMap;
    }
}

export const mediaService = new MediaService();
