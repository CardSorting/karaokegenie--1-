import { GoogleGenAI } from "@google/genai";
import { PROMPTS, STYLES_CONFIG, STORYBOARD_SCHEMA } from "../config/prompts";
import { generateImageWithModal } from "./modalService";

const getClient = () => {
  const apiKey = process.env.API_KEY || (import.meta as any).env.VITE_FIREBASE_API_KEY; // Fallback or adjustment if needed
  if (!apiKey) throw new Error("API Key not found");
  return new GoogleGenAI({ apiKey });
};

export const generateBackgroundImage = async (prompt: string, aspectRatio: string): Promise<string> => {
  try {
    return await generateImageWithModal(PROMPTS.IMAGE_GENERATION(prompt), aspectRatio);
  } catch (error) {
    console.error("Modal generation failed, falling back to gemini (if possible) or throwing", error);
    // If you want to keep Gemini as a fallback, you could put the old logic here.
    // However, the task is to REPLACE, so we will throw or provide a clear error.
    throw error;
  }
};

export const generateLrcFromAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
  const ai = getClient();
  console.log(`[Gemini] Starting lyric transcription for ${mimeType}...`);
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
  console.log(`[Gemini] Lyric transcription complete. Length: ${text.length}`);
  return text.replace(/```lrc/g, '').replace(/```/g, '').trim();
};

export const generateStoryboardFromAudio = async (audioBase64: string, mimeType: string, style: string): Promise<any[]> => {
  const ai = getClient();
  const styleDesc = STYLES_CONFIG[style] || "";
  console.log(`[Gemini] Starting storyboard generation for style: ${style}...`);

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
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
    const text = response.text || "[]";
    const scenes = JSON.parse(text);
    console.log(`[Gemini] Storyboard generation complete. Generated ${scenes.length} scenes.`);
    return scenes;
  } catch (e) {
    console.error("Failed to parse storyboard JSON", e);
    return [];
  }
};
