import { GoogleGenAI } from "@google/genai";
import { PROMPTS, STYLES_CONFIG, STORYBOARD_SCHEMA } from "../config/prompts";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");
  return new GoogleGenAI({ apiKey });
};

export const generateBackgroundImage = async (prompt: string, aspectRatio: string): Promise<string> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: PROMPTS.IMAGE_GENERATION(prompt) }] },
    config: {
        imageConfig: { imageSize: '1K', aspectRatio: aspectRatio as any }
    }
  });

  const imgPart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!imgPart?.inlineData?.data) throw new Error("No image generated");
  return `data:image/png;base64,${imgPart.inlineData.data}`;
};

export const generateLrcFromAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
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
      return JSON.parse(response.text || "[]");
  } catch (e) {
      console.error("Failed to parse storyboard JSON", e);
      return [];
  }
};
