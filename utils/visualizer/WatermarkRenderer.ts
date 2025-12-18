const FONT_FAMILY = 'Inter, sans-serif';
const BRAND_NAME = 'DREAMBEES AI';
const SUBTITLE = 'CREATED ON STARTER PLAN';

/**
 * Renders watermark and branding overlays.
 */
export class WatermarkRenderer {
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
     * Render watermark based on current time.
     * Shows floating watermark during playback, ending screen at the end.
     */
    render(
        ctx: CanvasRenderingContext2D,
        time: number,
        totalDuration: number
    ): void {
        const isEnding = totalDuration > 0 && time > totalDuration - 2.0;

        if (isEnding) {
            this.renderEndingScreen(ctx, time, totalDuration);
        } else {
            this.renderFloatingWatermark(ctx, time);
        }
    }

    /**
     * Render a subtle floating watermark that moves position periodically.
     */
    private renderFloatingWatermark(ctx: CanvasRenderingContext2D, time: number): void {
        ctx.save();

        // Define corner positions
        const positions = [
            { x: this.width * 0.1, y: this.height * 0.1 },  // Top Left
            { x: this.width * 0.9, y: this.height * 0.1 },  // Top Right
            { x: this.width * 0.9, y: this.height * 0.9 },  // Bottom Right
            { x: this.width * 0.1, y: this.height * 0.9 },  // Bottom Left
        ];

        // Move position every 5 seconds
        const posIdx = Math.floor(time / 5) % positions.length;
        const pos = positions[posIdx];

        const fontSize = Math.max(16, this.width * 0.03);
        ctx.font = `900 ${fontSize}px ${FONT_FAMILY}`;
        ctx.textAlign = pos.x > this.width / 2 ? 'right' : 'left';
        ctx.textBaseline = pos.y > this.height / 2 ? 'bottom' : 'top';

        // Subtle appearance
        ctx.globalAlpha = 0.4;
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = 'rgba(255,255,255,0.7)';

        ctx.fillText(BRAND_NAME, pos.x, pos.y);
        ctx.restore();
    }

    /**
     * Render the ending branding screen with fade-in animation.
     */
    private renderEndingScreen(
        ctx: CanvasRenderingContext2D,
        time: number,
        totalDuration: number
    ): void {
        const timeLeft = totalDuration - time;
        const progress = 1.0 - (timeLeft / 2.0); // 0 to 1 over 2 seconds

        ctx.save();

        // Background fade to black
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, progress * 1.5)})`;
        ctx.fillRect(0, 0, this.width, this.height);

        // Centered branding
        const centerX = this.width / 2;
        const centerY = this.height / 2;

        // Scale up and fade in
        const scale = 0.8 + (progress * 0.2);
        const opacity = Math.min(1, progress * 2);

        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        ctx.globalAlpha = opacity;

        // Main logo text
        const fontSize = this.width * 0.08;
        ctx.font = `black ${fontSize}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Text glow
        ctx.shadowColor = 'rgba(99, 102, 241, 0.8)';
        ctx.shadowBlur = 40 * progress;

        // Gradient fill
        const gradient = ctx.createLinearGradient(0, -fontSize, 0, fontSize);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, '#6366f1');
        ctx.fillStyle = gradient;

        ctx.fillText(BRAND_NAME, 0, 0);

        // Subtitle
        ctx.font = `bold ${fontSize * 0.3}px ${FONT_FAMILY}`;
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillText(SUBTITLE, 0, fontSize * 1.2);

        ctx.restore();
    }
}
