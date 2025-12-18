import { Type } from "@google/genai";

export const STYLES_CONFIG: Record<string, string> = {
  "MEOWACC": "MEOWACC style: playful, kawaii-tech visual language blending pastel Y2K internet aesthetics with cozy cat-themed charm. Early-2000s web culture reborn through soft gradients, bubbly shapes, expressive neko energy. Cute but not childish, nostalgic but digitally clean, whimsical and warm. Pastel palettes (pinks, blues, lavenders, creams), rounded shapes, soft glow, sparkles, and stickers. Cat motifs (ears, paws, whiskers, beans) as recurring visual accents. Comfort meets creativity, avoid harsh contrast or corporate minimalism. Soft, approachable, gentle visual humor, internet-native, and cat-adjacent.",
  // Default fallback for others acts as a pass-through
};

export const PROMPTS = {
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

  IMAGE_GENERATION: (prompt: string) => `Generate a photorealistic and high-quality cinematic scene. 
  Description: ${prompt}. 
  The image should be artistically composed, with deep textures and harmonious lighting. 
  NO text, NO watermarks, NO UI elements.`,

  LYRICS_FROM_TEXT: (duration: number, text: string) => `Convert these lyrics to LRC format for a ${Math.floor(duration)}s song. Distribute lines evenly. Return ONLY LRC content. Lyrics: ${text}`
};

export const STORYBOARD_SCHEMA = {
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
