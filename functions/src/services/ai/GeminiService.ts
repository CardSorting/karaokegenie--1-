// Refactored to use centralized utilities and follow SRP
import { GoogleGenAI } from '@google/genai';
import { withRetry } from '../../utils/retries';
import { Logger } from '../../utils/observability';
import { gcsService } from '../storage/gcsService';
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
     * Deletes a file from Gemini storage.
     */
    async deleteFile(fileUri: string): Promise<void> {
        // Only attempt delete if it looks like a Gemini URI
        if (!fileUri || !fileUri.includes('generative-languages')) return;

        try {
            const { GoogleAIFileManager } = require('@google/generative-ai/server');
            const fileManager = new GoogleAIFileManager(process.env.GOOGLE_GENAI_API_KEY || process.env.API_KEY);

            // Extract name from URI if needed, but SDK usually takes the name/ID, not full URI?
            // "files/..." is the name.
            // URI format: https://generativelanguage.googleapis.com/v1beta/files/NAME
            const name = fileUri.split('/v1beta/')[1] || fileUri;

            await fileManager.deleteFile(name);
            Logger.event('gemini_file_deleted', { fileUri });
        } catch (error: any) {
            // Log but don't fail operation
            Logger.error('Failed to cleanup Gemini file', error, { fileUri });
        }
    }

    // Helper to get GoogleAIFileManager (needs separate import usually, but checking sdk)
    // If not available on client, we instantiate it.

    /**
     * Uploads a file from GCS to Gemini File API via stream.
     */
    async uploadToGemini(gcsPath: string, mimeType: string): Promise<{ uri: string; name: string }> {
        const { GoogleAIFileManager } = require('@google/generative-ai/server');
        const fileManager = new GoogleAIFileManager(process.env.GOOGLE_GENAI_API_KEY || process.env.API_KEY);

        // Get stream from GCS
        const file = gcsService.getGcsFile(gcsPath);

        // Download to a temp file because uploadFile requires a path? 
        // The Node SDK `uploadFile` usually takes a local path.
        // We might need to write to /tmp first.
        const os = require('os');
        const path = require('path');
        const fs = require('fs');

        const tempPath = path.join(os.tmpdir(), `gemini_${Date.now()}_${path.basename(gcsPath)}`);

        console.log('[GeminiService] Downloading from GCS to temp for Gemini upload', { gcsPath, tempPath });
        await file.download({ destination: tempPath });

        try {
            const uploadResponse = await fileManager.uploadFile(tempPath, {
                mimeType,
                displayName: path.basename(gcsPath),
            });

            Logger.event('gemini_file_uploaded', { uri: uploadResponse.file.uri, name: uploadResponse.file.name });
            return uploadResponse.file;
        } finally {
            // Cleanup temp file
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        }
    }

    /**
     * Generates lyrics (LRC format) from audio.
     * Accepts gcsPath now instead of base64.
     */
    async generateLyrics(gcsPath: string, mimeType: string, context: Record<string, any> = {}): Promise<string> {
        return withRetry(async () => {
            Logger.event('gemini_lyrics_start', { ...context, gcsPath });

            // Upload the file to Gemini (File API)
            // Note: For frequent requests of same file, caching the URI would be better.
            const fileData = await this.uploadToGemini(gcsPath, mimeType);

            try {
                const response = await this.client.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: {
                        parts: [
                            { text: PROMPTS.LYRICS_TRANSCRIPTION },
                            {
                                fileData: {
                                    mimeType: mimeType,
                                    fileUri: fileData.uri
                                }
                            }
                        ]
                    },
                });

                const text = response.text || "";
                const cleaned = JsonSanitizer.cleanMarkdown(text);

                Logger.event('gemini_lyrics_complete', { ...context, length: cleaned.length });
                return cleaned;
            } finally {
                // Cleanup file from Gemini storage
                await this.deleteFile(fileData.uri);
            }
        }, 'generateLyrics');
    }

    /**
     * Generates a visual storyboard from audio and style preference.
     */
    async generateStoryboard(input: { gcsPath?: string, fileUri?: string }, mimeType: string, style: string, context: Record<string, any> = {}): Promise<Scene[]> {
        return withRetry(async () => {
            Logger.event('gemini_storyboard_start', { ...context, style });

            const styleDesc = STYLES_CONFIG[style] || '';
            let fileUri = input.fileUri;
            let shouldCleanup = false;

            if (!fileUri && input.gcsPath) {
                const fileData = await this.uploadToGemini(input.gcsPath, mimeType);
                fileUri = fileData.uri;
                shouldCleanup = true;
            }

            if (!fileUri) {
                throw new Error("Missing audio input (gcsPath or fileUri)");
            }

            try {
                const response = await this.client.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: {
                        parts: [
                            { text: PROMPTS.STORYBOARD_USER(style || 'Cinematic', styleDesc) },
                            {
                                fileData: {
                                    mimeType: mimeType,
                                    fileUri: fileUri
                                }
                            }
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
                    Logger.error('gemini_storyboard_parse_failed', parseError, { ...context });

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

            } finally {
                if (shouldCleanup && fileUri) {
                    await this.deleteFile(fileUri);
                }
            }
        }, 'generateStoryboard');
    }
}

export const geminiService = new GeminiService();
