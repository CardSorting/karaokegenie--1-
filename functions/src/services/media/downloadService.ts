import * as fs from 'fs-extra';
// Native fetch is used in Node 18+

/**
 * Downloads a file from a URL to a local path.
 */
export const downloadFile = async (url: string, destPath: string): Promise<void> => {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download ${url}: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    await fs.writeFile(destPath, Buffer.from(arrayBuffer));
};
