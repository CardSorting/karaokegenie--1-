import { ref, uploadBytes, getDownloadURL, uploadString } from 'firebase/storage';
import { storage } from '../../firebaseConfig';

export const uploadAudio = async (file: File, userId: string): Promise<string> => {
    try {
        const timestamp = Date.now();
        // Sanitize filename to strict alphanumeric to avoid issues
        const sanitizedParams = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const fileName = `${timestamp}_${sanitizedParams}`;
        const storageRef = ref(storage, `users/${userId}/audio/${fileName}`);

        await uploadBytes(storageRef, file);
        return await getDownloadURL(storageRef);
    } catch (error) {
        console.error("Error uploading audio: ", error);
        throw error;
    }
};

export const uploadImage = async (file: File, userId: string): Promise<string> => {
    try {
        const timestamp = Date.now();
        const sanitizedParams = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const fileName = `${timestamp}_${sanitizedParams}`;
        const storageRef = ref(storage, `users/${userId}/images/${fileName}`);

        await uploadBytes(storageRef, file);
        return await getDownloadURL(storageRef);
    } catch (error) {
        console.error("Error uploading image: ", error);
        throw error;
    }
};

export const uploadImageFromUrl = async (dataUrl: string, userId: string): Promise<string> => {
    try {
        const timestamp = Date.now();
        const fileName = `${timestamp}_${Math.random().toString(36).substring(7)}.png`;
        const storageRef = ref(storage, `users/${userId}/images/${fileName}`);

        await uploadString(storageRef, dataUrl, 'data_url');
        return await getDownloadURL(storageRef);
    } catch (error) {
        console.error("Error uploading image from URL: ", error);
        throw error;
    }
};

export const uploadVideo = async (blob: Blob, userId: string, title: string): Promise<string> => {
    try {
        const timestamp = Date.now();
        const sanitizedTitle = title.replace(/[^a-zA-Z0-9]/g, '_');
        const fileName = `${timestamp}_${sanitizedTitle}.mp4`;
        const storageRef = ref(storage, `users/${userId}/videos/${fileName}`);

        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    } catch (error) {
        console.error("Error uploading video: ", error);
        throw error;
    }
};
