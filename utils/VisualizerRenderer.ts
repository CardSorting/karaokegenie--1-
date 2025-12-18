import { LyricLine, Scene, AspectRatio } from '../types';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number; life: number;
}

const MAX_CACHE_SIZE = 20; // Maximum number of images to cache

export class VisualizerRenderer {
  private ctx: CanvasRenderingContext2D;
  private width: number = 0;
  private height: number = 0;
  private particles: Particle[] = [];
  private imageCache: Map<string, HTMLImageElement> = new Map();
  private cacheOrder: string[] = []; // Track access order for LRU eviction

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public setDimensions(w: number, h: number) {
    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      this.initParticles();
    }
  }

  /**
   * Clear all cached images to free memory.
   * Call this when navigating away or on component unmount.
   */
  public clearCache() {
    this.imageCache.clear();
    this.cacheOrder = [];
    console.log('[VisualizerRenderer] Cache cleared');
  }

  /**
   * Evict oldest images when cache exceeds limit (LRU eviction)
   */
  private evictOldestIfNeeded() {
    while (this.cacheOrder.length > MAX_CACHE_SIZE) {
      const oldestUrl = this.cacheOrder.shift();
      if (oldestUrl) {
        this.imageCache.delete(oldestUrl);
        console.log(`[VisualizerRenderer] Evicted oldest image from cache. Size: ${this.imageCache.size}`);
      }
    }
  }

  /**
   * Update access order for LRU tracking
   */
  private touchCacheEntry(url: string) {
    const idx = this.cacheOrder.indexOf(url);
    if (idx > -1) {
      this.cacheOrder.splice(idx, 1);
    }
    this.cacheOrder.push(url);
  }

  public preloadImages(scenes: Scene[]) {
    scenes.forEach(scene => {
      if (scene.imageUrl && !this.imageCache.has(scene.imageUrl)) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = scene.imageUrl;
        this.imageCache.set(scene.imageUrl, img);
        this.cacheOrder.push(scene.imageUrl);
        this.evictOldestIfNeeded();
      }
    });
  }

  private initParticles() {
    this.particles = [];
    for (let i = 0; i < 150; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -(Math.random() * 0.5 + 0.2),
        size: Math.random() * 2 + 0.5,
        alpha: Math.random() * 0.5 + 0.1,
        life: Math.random() * 100
      });
    }
  }

  public render(
    time: number,
    lyrics: LyricLine[],
    scenes: Scene[],
    analyser: AnalyserNode | null,
    showWatermark: boolean = false,
    totalDuration: number = 0
  ) {
    const w = this.width;
    const h = this.height;
    const ctx = this.ctx;

    // 1. Audio Analysis
    let bassScale = 1.0;
    let frequencyData: Uint8Array | null = null;
    if (analyser) {
      const bufferLength = analyser.frequencyBinCount;
      frequencyData = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(frequencyData as any);

      let bassEnergy = 0;
      for (let i = 0; i < 8; i++) bassEnergy += frequencyData[i];
      bassEnergy /= 8;
      bassScale = 1.0 + (bassEnergy / 255) * 0.15;
    }

    // 2. Background (Scenes)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    this.renderScenes(time, scenes, bassScale);
    this.renderParticles(bassScale);
    this.renderVignette();
    if (frequencyData) this.renderSpectrum(frequencyData, bassScale);
    this.renderLyrics(time, lyrics, bassScale);
    if (showWatermark) this.renderWatermark(time, totalDuration);
  }

  private renderScenes(time: number, scenes: Scene[], bassScale: number) {
    const currentSceneIndex = scenes.reduce((acc, s, i) => time >= s.time ? i : acc, 0);
    const currentScene = scenes[currentSceneIndex];
    const prevScene = scenes[currentSceneIndex - 1];

    let drawn = false;

    // Crossfade Logic
    if (currentScene && this.isImageReady(currentScene)) {
      const timeInScene = time - currentScene.time;
      const fadeDuration = 2.0;

      if (prevScene && timeInScene < fadeDuration && this.isImageReady(prevScene)) {
        this.drawLayer(prevScene, time, 1.0, currentSceneIndex - 1, bassScale);
        const alpha = this.smoothstep(0, fadeDuration, timeInScene);
        this.drawLayer(currentScene, time, alpha, currentSceneIndex, bassScale);
        drawn = true;
      } else {
        this.drawLayer(currentScene, time, 1.0, currentSceneIndex, bassScale);
        drawn = true;
      }
    } else {
      // Fallback to previous valid scene
      let fallbackIdx = currentSceneIndex - 1;
      while (fallbackIdx >= 0) {
        if (this.isImageReady(scenes[fallbackIdx])) {
          this.drawLayer(scenes[fallbackIdx], time, 1.0, fallbackIdx, bassScale);
          drawn = true;
          break;
        }
        fallbackIdx--;
      }
    }

    if (!drawn) {
      this.renderPlaceholder();
    }
  }

  private isImageReady(scene: Scene): boolean {
    if (!scene.imageUrl) return false;
    const img = this.imageCache.get(scene.imageUrl);
    if (!img) return false;
    return img.complete && img.naturalWidth > 0;
  }

  private drawLayer(scene: Scene, time: number, opacity: number, index: number, bassScale: number) {
    if (!scene.imageUrl) return;
    const img = this.imageCache.get(scene.imageUrl);
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const timeOffset = time - scene.time;
    const progress = (timeOffset % 20) / 20; // 20s loop for Ken Burns
    const zoom = 0.15;

    // Alternating movement direction
    let scale = index % 2 === 0 ? 1.0 + (progress * zoom) : (1.0 + zoom) - (progress * zoom);
    let tx = index % 2 === 0 ? -(progress * (this.width * 0.05)) : -((1 - progress) * (this.width * 0.05));

    scale *= bassScale;

    // Cover Containment
    const ratio = Math.max(this.width / img.width, this.height / img.height);
    const sW = img.width * ratio * scale;
    const sH = img.height * ratio * scale;
    const x = (this.width - sW) / 2 + tx;
    const y = (this.height - sH) / 2;

    this.ctx.save();
    this.ctx.globalAlpha = opacity;
    this.ctx.drawImage(img, 0, 0, img.width, img.height, x, y, sW, sH);
    this.ctx.restore();
  }

  private renderParticles(bassScale: number) {
    this.ctx.globalCompositeOperation = 'screen';
    this.particles.forEach(p => {
      p.y += p.vy * bassScale;
      p.x += p.vx;
      p.life -= 0.1;
      if (p.y < -10) { p.y = this.height + 10; p.x = Math.random() * this.width; }
      if (p.x < 0) p.x = this.width;
      if (p.x > this.width) p.x = 0;

      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * (bassScale * 0.8 + 0.2), 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 220, 150, ${p.alpha})`;
      this.ctx.fill();
    });
    this.ctx.globalCompositeOperation = 'source-over';
  }

  private renderVignette() {
    const g = this.ctx.createRadialGradient(this.width / 2, this.height / 2, this.height * 0.3, this.width / 2, this.height / 2, this.height * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.6)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  private renderSpectrum(data: Uint8Array, bassScale: number) {
    const barCount = 120;
    const step = Math.floor(data.length / barCount);
    const barW = this.width / barCount;

    for (let i = 0; i < barCount; i++) {
      let val = 0;
      for (let j = 0; j < step; j++) val += data[i * step + j];
      val /= step;
      const h = Math.pow((val / 255), 1.5) * (this.height * 0.25);
      if (h > 1) {
        this.ctx.fillStyle = `rgba(255,255,255,0.3)`;
        this.ctx.fillRect(i * barW, this.height - h, barW - 1, h);
      }
    }
  }

  private renderLyrics(time: number, lyrics: LyricLine[], bassScale: number) {
    const activeIdx = lyrics.findIndex((l, i) => {
      const next = lyrics[i + 1];
      return time >= l.time && (!next || time < next.time);
    });

    const isPortrait = this.width < this.height;
    const baseSize = isPortrait ? this.width * 0.08 : this.width * 0.04;
    const activeSize = Math.min(baseSize * 1.5, 90);
    const lineHeight = activeSize * 1.5;

    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    for (let i = activeIdx - 2; i <= activeIdx + 2; i++) {
      if (!lyrics[i]) continue;
      const line = lyrics[i];
      const offset = i - activeIdx;
      const y = this.height / 2 + (offset * lineHeight);

      if (i === activeIdx) {
        const scale = 1.0 + (bassScale - 1) * 0.15;
        this.ctx.save();
        this.ctx.translate(this.width / 2, y);
        this.ctx.scale(scale, scale);

        // Glow
        this.ctx.shadowColor = 'rgba(255, 200, 50, 0.8)';
        this.ctx.shadowBlur = 30 * bassScale;

        const grad = this.ctx.createLinearGradient(0, -30, 0, 30);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#ffeb3b');
        this.ctx.fillStyle = grad;
        this.ctx.font = `900 ${activeSize}px Inter, system-ui, sans-serif`;

        // Fit text
        const w = this.ctx.measureText(line.text).width;
        if (w > this.width * 0.9) {
          const s = (this.width * 0.9) / w;
          this.ctx.scale(s, s);
        }

        this.ctx.fillText(line.text, 0, 0);
        this.ctx.shadowBlur = 0;
        this.ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeText(line.text, 0, 0);
        this.ctx.restore();
      } else {
        this.ctx.save();
        this.ctx.translate(this.width / 2, y);
        const opacity = Math.max(0, 0.5 - Math.abs(offset) * 0.15);
        this.ctx.fillStyle = `rgba(255,255,255,${opacity})`;
        this.ctx.font = `700 ${activeSize * 0.6}px Inter, system-ui, sans-serif`;
        this.ctx.filter = `blur(${Math.abs(offset) * 2}px)`;

        // Fit text
        const w = this.ctx.measureText(line.text).width;
        if (w > this.width * 0.9) {
          const s = (this.width * 0.9) / w;
          this.ctx.scale(s, s);
        }

        this.ctx.fillText(line.text, 0, 0);
        this.ctx.restore();
      }
    }
  }

  private renderPlaceholder() {
    this.ctx.save();
    this.ctx.fillStyle = '#1e293b';
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.ctx.fillStyle = '#475569';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.font = `60px Inter, sans-serif`;
    this.ctx.fillText("GENERATING VISUALS...", this.width / 2, this.height / 2);
    this.ctx.restore();
  }

  private renderWatermark(time: number, totalDuration: number) {
    const isEnding = totalDuration > 0 && time > totalDuration - 2.0;

    if (isEnding) {
      this.renderEndingScreen(time, totalDuration);
    } else {
      this.renderFloatingWatermark(time);
    }
  }

  private renderFloatingWatermark(time: number) {
    this.ctx.save();

    // Move position every 5 seconds
    const positions = [
      { x: this.width * 0.1, y: this.height * 0.1 }, // Top Left
      { x: this.width * 0.9, y: this.height * 0.1 }, // Top Right
      { x: this.width * 0.9, y: this.height * 0.9 }, // Bottom Right
      { x: this.width * 0.1, y: this.height * 0.9 }, // Bottom Left
    ];

    const posIdx = Math.floor(time / 5) % positions.length;
    const pos = positions[posIdx];

    const fontSize = Math.max(16, this.width * 0.03);
    this.ctx.font = `900 ${fontSize}px Inter, sans-serif`;
    this.ctx.textAlign = pos.x > this.width / 2 ? 'right' : 'left';
    this.ctx.textBaseline = pos.y > this.height / 2 ? 'bottom' : 'top';

    // Very subtle
    this.ctx.globalAlpha = 0.4;
    this.ctx.shadowColor = 'rgba(0,0,0,0.5)';
    this.ctx.shadowBlur = 4;

    this.ctx.fillStyle = 'rgba(255,255,255,0.7)';
    this.ctx.fillText("DREAMBEES AI", pos.x, pos.y);

    this.ctx.restore();
  }

  private renderEndingScreen(time: number, totalDuration: number) {
    const timeLeft = totalDuration - time;
    const progress = 1.0 - (timeLeft / 2.0); // 0 to 1 over 2 seconds

    this.ctx.save();

    // Background fade to black
    this.ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, progress * 1.5)})`;
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Centered Branding
    const centerX = this.width / 2;
    const centerY = this.height / 2;

    // Scale up and fade in
    const scale = 0.8 + (progress * 0.2);
    const opacity = Math.min(1, progress * 2);

    this.ctx.translate(centerX, centerY);
    this.ctx.scale(scale, scale);
    this.ctx.globalAlpha = opacity;

    // Main Logo Text
    const fontSize = this.width * 0.08;
    this.ctx.font = `black ${fontSize}px Inter, sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    // Text Glow
    this.ctx.shadowColor = 'rgba(99, 102, 241, 0.8)';
    this.ctx.shadowBlur = 40 * progress;

    const grad = this.ctx.createLinearGradient(0, -fontSize, 0, fontSize);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#6366f1');
    this.ctx.fillStyle = grad;

    this.ctx.fillText("DREAMBEES AI", 0, 0);

    // Subtext
    this.ctx.font = `bold ${fontSize * 0.3}px Inter, sans-serif`;
    this.ctx.fillStyle = 'rgba(255,255,255,0.6)';
    this.ctx.fillText("CREATED ON STARTER PLAN", 0, fontSize * 1.2);

    this.ctx.restore();
  }

  private smoothstep(min: number, max: number, value: number) {
    const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
    return x * x * (3 - 2 * x);
  }
}
