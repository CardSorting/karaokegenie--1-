import { GoogleGenAI } from "@google/genai";
import { PROMPTS, STYLES_CONFIG, STORYBOARD_SCHEMA } from "../../config/prompts";

const getClient = () => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini API Key not found. Please set VITE_GEMINI_API_KEY in your .env file.");
    return new GoogleGenAI({ apiKey });
};

import { retry } from '../../utils/retry';

export const generateBackgroundImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    const ai = getClient();

    return retry(async () => {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: PROMPTS.IMAGE_GENERATION(prompt) }] },
            config: {
                imageConfig: {
                    aspectRatio: (aspectRatio === '9:16' ? '9:16' : '16:9') as any,
                    imageSize: '1K'
                }
            }
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find(p => p.inlineData);

        if (imgPart?.inlineData?.data) {
            return `data:image/png;base64,${imgPart.inlineData.data}`;
        }

        // Handle safety filter or empty response
        if (response.candidates?.[0]?.finishReason === 'SAFETY') {
            throw new Error("IMAGE_SAFETY_FILTERED");
        }

        throw new Error("EMPTY_IMAGE_RESPONSE");
    }, { maxRetries: 2, initialDelay: 2000 });
};

export const generateLrcFromAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
    const ai = getClient();
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
            parts: [
                { text: PROMPTS.LYRICS_TRANSCRIPTION },
                { inlineData: { mimeType: mimeType, data: audioBase64 } }
            ]
        },
    });

    let text = response.text || "";
    return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
};

export const generateStoryboardFromAudio = async (audioBase64: string, mimeType: string, style: string): Promise<any[]> => {
    const ai = getClient();
    const styleDesc = STYLES_CONFIG[style] || "";

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
            parts: [
                { text: PROMPTS.STORYBOARD_USER(style, styleDesc) },
                { inlineData: { mimeType: mimeType, data: audioBase64 } }
            ]
        },
        config: {
            systemInstruction: PROMPTS.STORYBOARD_SYSTEM,
            responseMimeType: "application/json",
            responseSchema: STORYBOARD_SCHEMA
        }
    });

    try {
        return JSON.parse(response.text || "[]");
    } catch (e) {
        console.error("Failed to parse storyboard JSON", e);
        return [];
    }
};
