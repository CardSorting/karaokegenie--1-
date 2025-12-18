// Refactored to use centralized utilities
import { GoogleGenAI, Type } from '@google/genai';
import { withRetry } from '../../utils/retries';
import { Logger } from '../../utils/observability';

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
            Logger.event('gemini_lyrics_start');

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
            Logger.event('gemini_lyrics_complete', { length: text.length });
            return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
        }, 'generateLyrics');
    }

    async generateStoryboard(audioBase64: string, mimeType: string, style: string): Promise<any[]> {
        return withRetry(async () => {
            Logger.event('gemini_storyboard_start', { style });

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
                    maxOutputTokens: 8192,
                }
            });

            let text = response.text || "[]";
            Logger.event('gemini_storyboard_response', { length: text.length });

            text = text.replace(/```json/g, '').replace(/```/g, '').trim();

            let scenes: any[];
            try {
                scenes = JSON.parse(text);
            } catch (parseError: any) {
                Logger.error('gemini_storyboard_parse_failed', parseError, { textSnippet: text.substring(0, 100) });
                scenes = this.recoverTruncatedJson(text);

                if (scenes.length === 0) {
                    throw parseError;
                }
                Logger.event('gemini_storyboard_recovered', { count: scenes.length });
            }

            if (!Array.isArray(scenes)) {
                Logger.error('gemini_storyboard_invalid_format', { scenes });
                return [];
            }

            Logger.event('gemini_storyboard_success', { count: scenes.length });
            return scenes;
        }, 'generateStoryboard');
    }

    /**
     * Attempt to recover valid scenes from a truncated JSON array response.
     */
    private recoverTruncatedJson(text: string): any[] {
        const scenes: any[] = [];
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
        scenes.sort((a, b) => a.time - b.time);
        return scenes;
    }
}

export const geminiService = new GeminiService();
