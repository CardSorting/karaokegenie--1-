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
        const response = await this.client.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: {
                parts: [
                    { text: PROMPTS.LYRICS_TRANSCRIPTION },
                    { inlineData: { mimeType, data: audioBase64 } }
                ]
            },
        });

        const text = response.text || "";
        return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
    }

    async generateStoryboard(audioBase64: string, mimeType: string, style: string): Promise<any[]> {
        console.log(`[GeminiService] Generating storyboard with style: ${style}`);

        try {
            const response = await this.client.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: {
                    parts: [
                        { text: PROMPTS.STORYBOARD_USER(style || 'Cinematic', STYLES_CONFIG[style || ''] || '') },
                        { inlineData: { mimeType, data: audioBase64 } }
                    ]
                },
                config: {
                    systemInstruction: PROMPTS.STORYBOARD_SYSTEM,
                    responseMimeType: "application/json",
                    responseSchema: STORYBOARD_SCHEMA
                }
            });

            let text = response.text || "[]";

            // Log raw response for debugging
            console.log(`[GeminiService] Raw storyboard response length: ${text.length}`);

            // Clean up potential markdown formatting
            text = text.replace(/```json/g, '').replace(/```/g, '').trim();

            const scenes = JSON.parse(text);

            if (!Array.isArray(scenes)) {
                console.warn('[GeminiService] Parsed storyboard is not an array:', scenes);
                return [];
            }

            console.log(`[GeminiService] Successfully parsed ${scenes.length} scenes`);
            return scenes;

        } catch (e: any) {
            console.error('[GeminiService] Failed to generate/parse storyboard:', e);
            return [];
        }
    }
}

export const geminiService = new GeminiService();
