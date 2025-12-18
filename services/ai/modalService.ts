import { getApiUrl, getAuthHeaders } from '../../utils/api';

/**
 * Generates an image by calling the Cloud Run backend, which proxies the Modal ComfyUI API.
 * The backend handles queuing and polling, making this a single long-running request.
 */
export const generateImageWithModal = async (prompt: string, aspectRatio: string): Promise<string> => {
    console.log("Requesting image generation from backend...");

    try {
        const endpoint = getApiUrl('/generateImage');
        const headers = await getAuthHeaders();

        const response = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ prompt, aspectRatio })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.imageUrl) {
            throw new Error('Invalid response from server: No image URL returned');
        }

        console.log(`Image generation successful. URL: ${data.imageUrl}`);
        return data.imageUrl;
    } catch (error: any) {
        console.error('Image generation failed:', error);
        throw error;
    }
};

// These are now handled by the backend, but we keep the names if they are used elsewhere
// though they are currently not exported or used as standalone functions in the UI.
// If needed, they could be updated to call backend equivalents.
// For now, generateImageWithModal is the main entry point.
