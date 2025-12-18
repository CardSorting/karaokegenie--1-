import { KaraokeVideo } from '../../types';
import { getApiUrl, getAuthHeaders } from '../../utils/api';

export const getFeed = async (
    genre: string = 'All',
    pageToken?: string,
    pageSize: number = 10
): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    try {
        const apiUrl = getApiUrl('feed');
        const headers = await getAuthHeaders();
        const url = new URL(apiUrl);
        url.searchParams.append('genre', genre);
        url.searchParams.append('pageSize', pageSize.toString());
        if (pageToken) {
            url.searchParams.append('pageToken', pageToken);
        }

        const response = await fetch(url.toString(), {
            method: 'GET',
            headers
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error || `Failed to load feed: ${response.status}`);
        }

        const data = await response.json();
        return {
            videos: data.videos,
            nextPageToken: data.nextPageToken
        };
    } catch (error) {
        console.error("Error fetching feed:", error);
        throw error;
    }
};
