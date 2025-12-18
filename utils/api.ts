import { auth } from '../firebaseConfig';

/**
 * Gets the base URL for the Cloud Run backend API.
 */
export const getApiUrl = (endpoint: string): string => {
    const baseUrl = (import.meta as any).env?.VITE_API_URL
        || `https://us-central1-${(import.meta as any).env?.VITE_FIREBASE_PROJECT_ID}.cloudfunctions.net`;

    return `${baseUrl.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
};

/**
 * Gets authentication headers including the Firebase ID token if a user is logged in.
 */
export const getAuthHeaders = async (contentType: string = 'application/json') => {
    const user = auth.currentUser;
    const headers: Record<string, string> = {
        'Content-Type': contentType,
    };

    if (user) {
        const token = await user.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
};
