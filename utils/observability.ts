/**
 * Simple observability utility for tracking application events, performance, and errors.
 */
class Observability {
    private static instance: Observability;

    private constructor() { }

    public static getInstance() {
        if (!Observability.instance) {
            Observability.instance = new Observability();
        }
        return Observability.instance;
    }

    public trackEvent(event: string, properties?: Record<string, any>) {
        console.log(`[EVENT] ${event}`, properties || '');
        // Integration point for Segment, PostHog, Mixpanel, etc.
    }

    public trackError(error: Error | string, context?: Record<string, any>) {
        console.error(`[ERROR]`, error, context || '');
        // Integration point for Sentry, LogRocket, etc.
    }

    public startTimer(label: string) {
        console.time(`[PERF] ${label}`);
        return () => console.timeEnd(`[PERF] ${label}`);
    }
}

export const logger = Observability.getInstance();
