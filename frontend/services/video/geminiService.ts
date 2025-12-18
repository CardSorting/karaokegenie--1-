import { GoogleGenAI } from "@google/genai";
import { PROMPTS, STYLES_CONFIG, STORYBOARD_SCHEMA } from "../../config/prompts";

const getClient = () => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini API Key not found. Please set VITE_GEMINI_API_KEY in your .env file.");
    return new GoogleGenAI({ apiKey });
};

export const generateBackgroundImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    const ai = getClient();
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: PROMPTS.IMAGE_GENERATION(prompt) }] },
            config: {
                imageConfig: {
                    aspectRatio: (aspectRatio === '9:16' ? '9:16' : '16:9') as any, // Simple mapping
                    imageSize: '1K'
                }
            }
        });

        // Extract image from parts
        // New Gemini models return image in candidates[0].content.parts
        const parts = response.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find(p => p.inlineData);

        if (imgPart?.inlineData?.data) {
            return `data:image/png;base64,${imgPart.inlineData.data}`;
        }

        console.warn("No image data found in response, falling back to text if available");
        return response.text || "";
    } catch (e) {
        console.error("Gemini Image Generation failed", e);
        throw e;
    }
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
