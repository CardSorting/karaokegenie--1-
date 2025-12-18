import { Scene } from '../../types';
import { ImageCache } from './ImageCache';

const KEN_BURNS_DURATION = 20; // Duration in seconds for one Ken Burns cycle
const KEN_BURNS_ZOOM = 0.15;
const KEN_BURNS_PAN = 0.05;
const CROSSFADE_DURATION = 2.0; // Seconds to crossfade between scenes

/**
 * Renders scene backgrounds with Ken Burns effect and crossfade transitions.
 */
export class SceneRenderer {
    private width: number = 0;
    private height: number = 0;

    /**
     * Update canvas dimensions.
     */
    setDimensions(width: number, height: number): void {
        this.width = width;
        this.height = height;
    }

    /**
     * Render scenes with crossfade transitions and Ken Burns effect.
     */
    render(
        ctx: CanvasRenderingContext2D,
        time: number,
        scenes: Scene[],
        imageCache: ImageCache,
        bassScale: number
    ): void {
        // Find current and previous scene indices
        const currentSceneIndex = scenes.reduce((acc, s, i) => time >= s.time ? i : acc, 0);
        const currentScene = scenes[currentSceneIndex];
        const prevScene = scenes[currentSceneIndex - 1];

        let drawn = false;

        // Crossfade logic
        if (currentScene && imageCache.isReady(currentScene)) {
            const timeInScene = time - currentScene.time;

            if (prevScene && timeInScene < CROSSFADE_DURATION && imageCache.isReady(prevScene)) {
                // Draw previous scene at full opacity
                this.drawLayer(ctx, prevScene, time, 1.0, currentSceneIndex - 1, imageCache, bassScale);
                // Draw current scene fading in
                const alpha = this.smoothstep(0, CROSSFADE_DURATION, timeInScene);
                this.drawLayer(ctx, currentScene, time, alpha, currentSceneIndex, imageCache, bassScale);
                drawn = true;
            } else {
                // Draw current scene only
                this.drawLayer(ctx, currentScene, time, 1.0, currentSceneIndex, imageCache, bassScale);
                drawn = true;
            }
        } else {
            // Fallback to previous valid scene
            let fallbackIdx = currentSceneIndex - 1;
            while (fallbackIdx >= 0) {
                if (imageCache.isReady(scenes[fallbackIdx])) {
                    this.drawLayer(ctx, scenes[fallbackIdx], time, 1.0, fallbackIdx, imageCache, bassScale);
                    drawn = true;
                    break;
                }
                fallbackIdx--;
            }
        }

        if (!drawn) {
            this.renderPlaceholder(ctx);
        }
    }

    /**
     * Draw a single scene layer with Ken Burns effect.
     */
    private drawLayer(
        ctx: CanvasRenderingContext2D,
        scene: Scene,
        time: number,
        opacity: number,
        index: number,
        imageCache: ImageCache,
        bassScale: number
    ): void {
        if (!scene.imageUrl) return;
        const img = imageCache.get(scene.imageUrl);
        if (!img || !img.complete || img.naturalWidth === 0) return;

        const timeOffset = time - scene.time;
        const progress = (timeOffset % KEN_BURNS_DURATION) / KEN_BURNS_DURATION;

        // Alternating movement direction based on scene index
        let scale = index % 2 === 0
            ? 1.0 + (progress * KEN_BURNS_ZOOM)
            : (1.0 + KEN_BURNS_ZOOM) - (progress * KEN_BURNS_ZOOM);

        let tx = index % 2 === 0
            ? -(progress * (this.width * KEN_BURNS_PAN))
            : -((1 - progress) * (this.width * KEN_BURNS_PAN));

        scale *= bassScale;

        // Cover containment (like CSS background-size: cover)
        const ratio = Math.max(this.width / img.width, this.height / img.height);
        const scaledWidth = img.width * ratio * scale;
        const scaledHeight = img.height * ratio * scale;
        const x = (this.width - scaledWidth) / 2 + tx;
        const y = (this.height - scaledHeight) / 2;

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.drawImage(img, 0, 0, img.width, img.height, x, y, scaledWidth, scaledHeight);
        ctx.restore();
    }

    /**
     * Render a placeholder when no scene image is available.
     */
    private renderPlaceholder(ctx: CanvasRenderingContext2D): void {
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '60px Inter, sans-serif';
        ctx.fillText('GENERATING VISUALS...', this.width / 2, this.height / 2);
        ctx.restore();
    }

    /**
     * Smooth interpolation function.
     */
    private smoothstep(min: number, max: number, value: number): number {
        const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
        return x * x * (3 - 2 * x);
    }

    /**
     * Render vignette overlay effect.
     */
    renderVignette(ctx: CanvasRenderingContext2D): void {
        const gradient = ctx.createRadialGradient(
            this.width / 2, this.height / 2, this.height * 0.3,
            this.width / 2, this.height / 2, this.height * 0.85
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);
    }
}
