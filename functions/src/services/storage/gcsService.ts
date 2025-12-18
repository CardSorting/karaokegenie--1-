import { Storage } from '@google-cloud/storage';

export class GCSService {
    private storage: Storage;
    private bucketName: string;

    constructor(bucketName?: string) {
        this.storage = new Storage();
        this.bucketName = bucketName || process.env.STORAGE_BUCKET_NAME || `${process.env.GCLOUD_PROJECT}.firebasestorage.app`;
    }

    async uploadFile(filePath: string, destination: string, contentType: string = 'video/mp4'): Promise<void> {
        const bucket = this.storage.bucket(this.bucketName);
        console.log(`[GCSService] Uploading ${filePath} to ${this.bucketName}/${destination}...`);

        await bucket.upload(filePath, {
            destination,
            metadata: {
                contentType,
            },
        });
    }

    async getSignedUrl(destination: string, action: 'read' | 'write' = 'read', expires: string = '03-01-2500'): Promise<string> {
        const bucket = this.storage.bucket(this.bucketName);
        const [url] = await bucket.file(destination).getSignedUrl({
            action,
            expires,
        });
        return url;
    }

    /**
     * Upload data from a buffer directly to GCS.
     * Returns a public URL for the uploaded file.
     */
    async uploadFromBuffer(buffer: Buffer, destination: string, contentType: string): Promise<string> {
        const bucket = this.storage.bucket(this.bucketName);
        const file = bucket.file(destination);

        console.log(`[GCSService] Uploading ${contentType} buffer to ${this.bucketName}/${destination}...`);

        await file.save(buffer, {
            metadata: {
                contentType,
                cacheControl: 'public, max-age=31536000', // Cache for 1 year
            },
        });

        // Make the file publicly readable
        await file.makePublic();

        // Return the public URL
        return `https://storage.googleapis.com/${this.bucketName}/${destination}`;
    }

    async uploadAudioBuffer(buffer: Buffer, userId: string, mimeType: string): Promise<string> {
        const timestamp = Date.now();
        const extension = mimeType.split('/')[1] || 'mp3';
        const fileName = `${timestamp}_uploaded.${extension}`;
        const destination = `users/${userId}/audio/${fileName}`;
        return this.uploadFromBuffer(buffer, destination, mimeType);
    }
}

export const gcsService = new GCSService();
