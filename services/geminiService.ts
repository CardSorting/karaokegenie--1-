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

// generateLrcFromAudio and generateStoryboardFromAudio have been migrated to the backend (/generateVideoAssets).

// generateLrcFromAudio and generateStoryboardFromAudio have been migrated to the backend (/generateVideoAssets).
