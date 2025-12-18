import { LyricLine } from '../../types';

const FONT_FAMILY = 'Inter, system-ui, sans-serif';
const VISIBLE_LINES = 2; // Lines to show above and below active line

/**
 * Renders karaoke-style lyrics with the active line highlighted.
 */
export class LyricsRenderer {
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
     * Render lyrics centered on the canvas with the active line highlighted.
     */
    render(
        ctx: CanvasRenderingContext2D,
        time: number,
        lyrics: LyricLine[],
        bassScale: number
    ): void {
        // Find active lyric index
        const activeIdx = lyrics.findIndex((l, i) => {
            const next = lyrics[i + 1];
            return time >= l.time && (!next || time < next.time);
        });

        // Calculate font sizes
        const isPortrait = this.width < this.height;
        const baseSize = isPortrait ? this.width * 0.08 : this.width * 0.04;
        const activeSize = Math.min(baseSize * 1.5, 90);
        const lineHeight = activeSize * 1.5;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Render visible lines
        for (let i = activeIdx - VISIBLE_LINES; i <= activeIdx + VISIBLE_LINES; i++) {
            if (!lyrics[i]) continue;

            const line = lyrics[i];
            const offset = i - activeIdx;
            const y = this.height / 2 + (offset * lineHeight);

            if (i === activeIdx) {
                this.renderActiveLine(ctx, line.text, y, activeSize, bassScale);
            } else {
                this.renderInactiveLine(ctx, line.text, y, activeSize, offset);
            }
        }
    }

    /**
     * Render the currently active lyric line with glow effect.
     */
    private renderActiveLine(
        ctx: CanvasRenderingContext2D,
        text: string,
        y: number,
        fontSize: number,
        bassScale: number
    ): void {
        const scale = 1.0 + (bassScale - 1) * 0.15;

        ctx.save();
        ctx.translate(this.width / 2, y);
        ctx.scale(scale, scale);

        // Glow effect
        ctx.shadowColor = 'rgba(255, 200, 50, 0.8)';
        ctx.shadowBlur = 30 * bassScale;

        // Gradient fill
        const gradient = ctx.createLinearGradient(0, -30, 0, 30);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, '#ffeb3b');
        ctx.fillStyle = gradient;
        ctx.font = `900 ${fontSize}px ${FONT_FAMILY}`;

        // Fit text to screen width
        this.fitText(ctx, text);

        ctx.fillText(text, 0, 0);

        // Outline for readability
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeText(text, 0, 0);

        ctx.restore();
    }

    /**
     * Render an inactive lyric line with blur and reduced opacity.
     */
    private renderInactiveLine(
        ctx: CanvasRenderingContext2D,
        text: string,
        y: number,
        activeSize: number,
        offset: number
    ): void {
        ctx.save();
        ctx.translate(this.width / 2, y);

        const opacity = Math.max(0, 0.5 - Math.abs(offset) * 0.15);
        ctx.fillStyle = `rgba(255,255,255,${opacity})`;
        ctx.font = `700 ${activeSize * 0.6}px ${FONT_FAMILY}`;
        ctx.filter = `blur(${Math.abs(offset) * 2}px)`;

        // Fit text to screen width
        this.fitText(ctx, text);

        ctx.fillText(text, 0, 0);
        ctx.restore();
    }

    /**
     * Scale text to fit within screen width.
     */
    private fitText(ctx: CanvasRenderingContext2D, text: string): void {
        const maxWidth = this.width * 0.9;
        const textWidth = ctx.measureText(text).width;
        if (textWidth > maxWidth) {
            const scaleFactor = maxWidth / textWidth;
            ctx.scale(scaleFactor, scaleFactor);
        }
    }
}
