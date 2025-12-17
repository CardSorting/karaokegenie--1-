export const APP_NAME = "DreamBeesAI";
export const MAX_FILE_SIZE_MB = 25;
export const AUDIO_FFT_SIZE = 256;

export const ART_STYLES = [
  "Cinematic", "Anime", "Cyberpunk", "Watercolor",
  "Pixel Art", "3D Render", "Oil Painting", "Abstract",
  "Kawaii MEOWACC"
] as const;

export type ArtStyle = typeof ART_STYLES[number];
