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
}

export const gcsService = new GCSService();
