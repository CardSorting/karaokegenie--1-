import { LyricLine, Scene } from '../types';
import { ImageCache } from './visualizer/ImageCache';
import { ParticleSystem } from './visualizer/ParticleSystem';
import { AudioAnalyzer } from './visualizer/AudioAnalyzer';
import { SceneRenderer } from './visualizer/SceneRenderer';
import { LyricsRenderer } from './visualizer/LyricsRenderer';
import { WatermarkRenderer } from './visualizer/WatermarkRenderer';

/**
 * Main visualizer renderer that composes modular sub-renderers.
 * Each responsibility is delegated to a specialized module for maintainability.
 */
export class VisualizerRenderer {
  private ctx: CanvasRenderingContext2D;
  private width: number = 0;
  private height: number = 0;

  // Composed modules
  private imageCache: ImageCache;
  private particleSystem: ParticleSystem;
  private audioAnalyzer: AudioAnalyzer;
  private sceneRenderer: SceneRenderer;
  private lyricsRenderer: LyricsRenderer;
  private watermarkRenderer: WatermarkRenderer;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;

    // Initialize all sub-modules
    this.imageCache = new ImageCache(20);
    this.particleSystem = new ParticleSystem();
    this.audioAnalyzer = new AudioAnalyzer();
    this.sceneRenderer = new SceneRenderer();
    this.lyricsRenderer = new LyricsRenderer();
    this.watermarkRenderer = new WatermarkRenderer();
  }

  /**
   * Update canvas dimensions across all renderers.
   */
  public setDimensions(width: number, height: number): void {
    if (this.width !== width || this.height !== height) {
      this.width = width;
      this.height = height;

      // Propagate to all sub-renderers
      this.particleSystem.setDimensions(width, height);
      this.sceneRenderer.setDimensions(width, height);
      this.lyricsRenderer.setDimensions(width, height);
      this.watermarkRenderer.setDimensions(width, height);
    }
  }

  /**
   * Preload images for scenes.
   */
  public preloadImages(scenes: Scene[]): void {
    this.imageCache.preload(scenes);
  }

  /**
   * Clear all cached images to free memory.
   */
  public clearCache(): void {
    this.imageCache.clear();
  }

  /**
   * Main render method - orchestrates all sub-renderers.
   */
  public render(
    time: number,
    lyrics: LyricLine[],
    scenes: Scene[],
    analyser: AnalyserNode | null,
    showWatermark: boolean = false,
    totalDuration: number = 0
  ): void {
    const ctx = this.ctx;

    // 1. Audio Analysis
    const { frequencyData, bassScale } = this.audioAnalyzer.analyze(analyser);

    // 2. Clear canvas with background color
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, this.width, this.height);

    // 3. Render layers in order
    this.sceneRenderer.render(ctx, time, scenes, this.imageCache, bassScale);
    this.particleSystem.render(ctx, bassScale);
    this.sceneRenderer.renderVignette(ctx);

    if (frequencyData) {
      this.audioAnalyzer.renderSpectrum(ctx, frequencyData, this.width, this.height);
    }

    this.lyricsRenderer.render(ctx, time, lyrics, bassScale);

    if (showWatermark) {
      this.watermarkRenderer.render(ctx, time, totalDuration);
    }
  }
}
