import { Storage } from '@google-cloud/storage';

export class GCSService {
    private storage: Storage;
    private bucketName: string;

    constructor(bucketName?: string) {
        this.storage = new Storage();
        const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
        this.bucketName = bucketName || process.env.STORAGE_BUCKET_NAME || `${projectId}.firebasestorage.app`;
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

    async getSignedUrl(destination: string, action: 'read' | 'write' = 'read', expires: string = '03-01-2500', contentType?: string): Promise<string> {
        const bucket = this.storage.bucket(this.bucketName);
        const options: any = {
            version: 'v4',
            action,
            expires: Date.now() + 15 * 60 * 1000, // 15 minutes
        };

        if (action === 'write' && contentType) {
            options.contentType = contentType;
        }

        console.log(`[GCSService] Generating signed URL for ${this.bucketName}/${destination} (action: ${action})...`);
        const [url] = await bucket.file(destination).getSignedUrl(options);
        return url;
    }

    /**
     * Generates a signed URL for uploading a file directly to GCS.
     */
    /**
     * Generates a signed URL for uploading a file directly to GCS.
     */
    async getUploadSignedUrl(userId: string, extension: string, contentType: string): Promise<{ url: string; gcsPath: string }> {
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substring(7);
        const filename = `${timestamp}_${randomId}.${extension}`;
        const gcsPath = `users/${userId}/uploads/${filename}`;

        const url = await this.getSignedUrl(gcsPath, 'write', undefined, contentType);
        return { url, gcsPath };
    }

    /**
     * Generates a signed URL for a specific destination path (PUT).
     */
    async getPutSignedUrl(destination: string, contentType: string): Promise<string> {
        return this.getSignedUrl(destination, 'write', undefined, contentType);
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

        // Make the file publicly readable (optional, depending on bucket settings)
        // await file.makePublic(); 

        // Return the public URL
        return `https://storage.googleapis.com/${this.bucketName}/${destination}`;
    }

    /**
     * Uploads a stream directly to GCS.
     */
    uploadFromStream(destination: string, contentType: string) {
        const bucket = this.storage.bucket(this.bucketName);
        const file = bucket.file(destination);
        return file.createWriteStream({
            metadata: {
                contentType,
            },
            resumable: false // optimization for smaller files
        });
    }

    /**
     * Parse a generic GCS URI or https URL to get the file object
     */
    getGcsFile(pathOrUrl: string) {
        // Simple heuristic: if it contains googleapis.com, try to extract path
        // For now, assume we're passing the internal path (e.g. users/uid/...)
        const bucket = this.storage.bucket(this.bucketName);
        return bucket.file(pathOrUrl);
    }

    async uploadAudioBuffer(buffer: Buffer, userId: string, mimeType: string): Promise<string> {
        // Legacy method support, but forwarded to uploadFromBuffer if needed
        const timestamp = Date.now();
        const extension = mimeType.split('/')[1] || 'mp3';
        const fileName = `${timestamp}_uploaded.${extension}`;
        const destination = `users/${userId}/audio/${fileName}`;
        return this.uploadFromBuffer(buffer, destination, mimeType);
    }
}

export const gcsService = new GCSService();
