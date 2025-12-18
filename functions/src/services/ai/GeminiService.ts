// Refactored to use centralized utilities and follow SRP
import { GoogleGenAI } from '@google/genai';
import { withRetry } from '../../utils/retries';
import { Logger } from '../../utils/observability';
import { PROMPTS, STYLES_CONFIG, STORYBOARD_SCHEMA } from '../../config/prompts';
import { JsonSanitizer } from '../../utils/JsonSanitizer';
import { Scene } from '../../types';

export class GeminiService {
    private client: GoogleGenAI;

    constructor() {
        const apiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.API_KEY;
        if (!apiKey) {
            throw new Error('GOOGLE_GENAI_API_KEY is not set');
        }
        this.client = new GoogleGenAI({ apiKey });
    }

    /**
     * Generates lyrics (LRC format) from audio.
     */
    async generateLyrics(audioBase64: string, mimeType: string, context: Record<string, any> = {}): Promise<string> {
        return withRetry(async () => {
            Logger.event('gemini_lyrics_start', context);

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
            const cleaned = JsonSanitizer.cleanMarkdown(text);

            Logger.event('gemini_lyrics_complete', { ...context, length: cleaned.length });
            return cleaned;
        }, 'generateLyrics');
    }

    /**
     * Generates a visual storyboard from audio and style preference.
     */
    async generateStoryboard(audioBase64: string, mimeType: string, style: string, context: Record<string, any> = {}): Promise<Scene[]> {
        return withRetry(async () => {
            Logger.event('gemini_storyboard_start', { ...context, style });

            const styleDesc = STYLES_CONFIG[style] || '';

            const response = await this.client.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { text: PROMPTS.STORYBOARD_USER(style || 'Cinematic', styleDesc) },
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

            const text = response.text || "[]";
            Logger.event('gemini_storyboard_response', { ...context, length: text.length });

            const cleanedText = JsonSanitizer.cleanMarkdown(text);

            let scenes: Scene[];
            try {
                scenes = JSON.parse(cleanedText);
            } catch (parseError: any) {
                // Fallback to robust recovery
                Logger.error('gemini_storyboard_parse_failed', parseError, { ...context, textSnippet: cleanedText.substring(0, 100) });

                scenes = JsonSanitizer.recoverFromText(cleanedText);

                if (scenes.length === 0) {
                    // Critical failure if nothing recovered
                    throw parseError;
                }
                Logger.event('gemini_storyboard_recovered', { ...context, count: scenes.length });
            }

            if (!Array.isArray(scenes)) {
                Logger.error('gemini_storyboard_invalid_format', { scenes }, context);
                return [];
            }

            // Ensure sorting
            scenes.sort((a, b) => (a.time || 0) - (b.time || 0));

            Logger.event('gemini_storyboard_success', { ...context, count: scenes.length });
            return scenes;
        }, 'generateStoryboard');
    }
}

export const geminiService = new GeminiService();
