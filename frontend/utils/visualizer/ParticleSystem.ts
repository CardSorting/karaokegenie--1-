export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    life: number;
}

const DEFAULT_PARTICLE_COUNT = 150;
const PARTICLE_COLOR = 'rgba(255, 220, 150, ';

/**
 * Manages particle effects for the visualizer.
 * Creates floating particle animations that respond to audio.
 */
export class ParticleSystem {
    private particles: Particle[] = [];
    private width: number = 0;
    private height: number = 0;

    /**
     * Initialize particles for the given canvas dimensions.
     */
    init(width: number, height: number, count: number = DEFAULT_PARTICLE_COUNT): void {
        this.width = width;
        this.height = height;
        this.particles = [];

        for (let i = 0; i < count; i++) {
            this.particles.push(this.createParticle());
        }
    }

    /**
     * Create a single particle with random properties.
     */
    private createParticle(): Particle {
        return {
            x: Math.random() * this.width,
            y: Math.random() * this.height,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -(Math.random() * 0.5 + 0.2),
            size: Math.random() * 2 + 0.5,
            alpha: Math.random() * 0.5 + 0.1,
            life: Math.random() * 100
        };
    }

    /**
     * Update and render all particles.
     * @param ctx - Canvas rendering context
     * @param bassScale - Audio reactivity multiplier (1.0 = no effect)
     */
    render(ctx: CanvasRenderingContext2D, bassScale: number = 1.0): void {
        ctx.globalCompositeOperation = 'screen';

        this.particles.forEach(p => {
            // Update position
            p.y += p.vy * bassScale;
            p.x += p.vx;
            p.life -= 0.1;

            // Wrap around edges
            if (p.y < -10) {
                p.y = this.height + 10;
                p.x = Math.random() * this.width;
            }
            if (p.x < 0) p.x = this.width;
            if (p.x > this.width) p.x = 0;

            // Draw particle
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (bassScale * 0.8 + 0.2), 0, Math.PI * 2);
            ctx.fillStyle = `${PARTICLE_COLOR}${p.alpha})`;
            ctx.fill();
        });

        ctx.globalCompositeOperation = 'source-over';
    }

    /**
     * Update canvas dimensions (reinitializes particles).
     */
    setDimensions(width: number, height: number): void {
        if (this.width !== width || this.height !== height) {
            this.init(width, height, this.particles.length || DEFAULT_PARTICLE_COUNT);
        }
    }
}
