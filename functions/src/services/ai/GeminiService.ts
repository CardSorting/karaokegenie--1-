import { GoogleGenAI, Type } from '@google/genai';

const STYLES_CONFIG: Record<string, string> = {
    "MEOWACC": "MEOWACC style: playful, kawaii-tech visual language blending pastel Y2K internet aesthetics with cozy cat-themed charm. Early-2000s web culture reborn through soft gradients, bubbly shapes, expressive neko energy. Cute but not childish, nostalgic but digitally clean, whimsical and warm. Pastel palettes (pinks, blues, lavenders, creams), rounded shapes, soft glow, sparkles, and stickers. Cat motifs (ears, paws, whiskers, beans) as recurring visual accents. Comfort meets creativity, avoid harsh contrast or corporate minimalism. Soft, approachable, gentle visual humor, internet-native, and cat-adjacent.",
};

const PROMPTS = {
    LYRICS_TRANSCRIPTION: `Listen to this audio. Transcribe the lyrics and format them as a standard LRC file. 
Timestamps must be extremely accurate to the vocals [mm:ss.xx]. 
Return ONLY the LRC content, no code blocks, no markdown formatting.`,

    STORYBOARD_SYSTEM: `You are a cinematic director for a music video. Your goal is to visualize music with distinct, high-quality artistic scenes.`,

    STORYBOARD_USER: (style: string, styleDescription: string) => `
Listen to this song. Break it down into 8 to 12 distinct musical sections (e.g., Intro, Verse 1, Chorus, Bridge, Outro) based on mood/tempo changes. 

For each section, provide:
1. 'time': Start time in seconds (number).
2. 'description': Name of section (string).
3. 'prompt': A highly descriptive, artistic visual prompt for an image generator that captures the mood of this specific section.

GUIDELINES:
- VISUAL STYLE: ${styleDescription || style}. 8k resolution, high fidelity.
- CAMERA WORK: Vary camera angles significantly between sections. Use keywords like "Wide establishing shot", "Extreme close-up", "Dutch angle", "Overhead drone shot", "Low angle looking up".
- PROGRESSION: The visual intensity should match the song's energy.
- THEME: Maintain a cohesive narrative theme but change the perspective and environment dynamics.

Return raw JSON.`,
};

const STORYBOARD_SCHEMA = {
    type: Type.ARRAY,
    items: {
        type: Type.OBJECT,
        properties: {
            time: { type: Type.NUMBER },
            description: { type: Type.STRING },
            prompt: { type: Type.STRING }
        }
    }
};

// Retry configuration
const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry wrapper with exponential backoff
 */
async function withRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    maxRetries: number = MAX_RETRIES
): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await operation();
        } catch (error: any) {
            lastError = error;
            const isRetryable =
                error.message?.includes('fetch failed') ||
                error.message?.includes('ECONNRESET') ||
                error.message?.includes('timeout') ||
                error.message?.includes('503') ||
                error.message?.includes('429');

            if (!isRetryable || attempt === maxRetries) {
                console.error(`[GeminiService] ${operationName} failed after ${attempt} attempts:`, error.message);
                throw error;
            }

            const delay = INITIAL_DELAY_MS * Math.pow(2, attempt - 1);
            console.warn(`[GeminiService] ${operationName} attempt ${attempt} failed, retrying in ${delay}ms...`);
            await sleep(delay);
        }
    }

    throw lastError;
}

export class GeminiService {
    private client: GoogleGenAI;

    constructor() {
        const apiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.API_KEY;
        if (!apiKey) {
            throw new Error('GOOGLE_GENAI_API_KEY is not set');
        }
        this.client = new GoogleGenAI({ apiKey });
    }

    async generateLyrics(audioBase64: string, mimeType: string): Promise<string> {
        return withRetry(async () => {
            console.log('[GeminiService] Generating lyrics...');

            const response = await this.client.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { text: PROMPTS.LYRICS_TRANSCRIPTION },
                        { inlineData: { mimeType, data: audioBase64 } }
                    ]
                },
            });

            const text = response.text || "";
            console.log(`[GeminiService] Lyrics generated, length: ${text.length}`);
            return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
        }, 'generateLyrics');
    }

    async generateStoryboard(audioBase64: string, mimeType: string, style: string): Promise<any[]> {
        return withRetry(async () => {
            console.log(`[GeminiService] Generating storyboard with style: ${style}`);

            const response = await this.client.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { text: PROMPTS.STORYBOARD_USER(style || 'Cinematic', STYLES_CONFIG[style || ''] || '') },
                        { inlineData: { mimeType, data: audioBase64 } }
                    ]
                },
                config: {
                    systemInstruction: PROMPTS.STORYBOARD_SYSTEM,
                    responseMimeType: "application/json",
                    responseSchema: STORYBOARD_SCHEMA,
                    maxOutputTokens: 8192, // Increase to prevent truncation
                }
            });

            let text = response.text || "[]";
            console.log(`[GeminiService] Raw storyboard response length: ${text.length}`);

            // Clean up potential markdown formatting
            text = text.replace(/```json/g, '').replace(/```/g, '').trim();

            // Try to parse JSON, with recovery for truncated responses
            let scenes: any[];
            try {
                scenes = JSON.parse(text);
            } catch (parseError: any) {
                console.warn(`[GeminiService] JSON parse failed: ${parseError.message}`);

                // Try to recover truncated JSON array
                scenes = this.recoverTruncatedJson(text);

                if (scenes.length === 0) {
                    throw parseError; // Re-throw if recovery failed
                }

                console.log(`[GeminiService] Recovered ${scenes.length} scenes from truncated response`);
            }

            if (!Array.isArray(scenes)) {
                console.warn('[GeminiService] Parsed storyboard is not an array:', scenes);
                return [];
            }

            console.log(`[GeminiService] Successfully parsed ${scenes.length} scenes`);
            return scenes;
        }, 'generateStoryboard');
    }

    /**
     * Attempt to recover valid scenes from a truncated JSON array response.
     */
    private recoverTruncatedJson(text: string): any[] {
        const scenes: any[] = [];

        // Try to find complete objects within the truncated JSON
        // Match pattern: {"time":..., "description":..., "prompt":...}
        const objectPattern = /\{\s*"time"\s*:\s*(\d+(?:\.\d+)?)\s*,\s*"description"\s*:\s*"([^"]*)"\s*,\s*"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"\s*\}/g;

        let match;
        while ((match = objectPattern.exec(text)) !== null) {
            try {
                scenes.push({
                    time: parseFloat(match[1]),
                    description: match[2],
                    prompt: match[3].replace(/\\"/g, '"').replace(/\\n/g, '\n')
                });
            } catch (e) {
                // Skip invalid matches
            }
        }

        // Sort by time
        scenes.sort((a, b) => a.time - b.time);

        return scenes;
    }
}

export const geminiService = new GeminiService();
