/**
 * Structured logging service for backend observability.
 * Follows Google Cloud Logging best practices.
 */
export class Logger {
    private static instance: Logger;
    private context: Record<string, any> = {};

    private constructor() { }

    /**
     * Get or initialize the logger singleton
     */
    public static getInstance(): Logger {
        if (!Logger.instance) {
            Logger.instance = new Logger();
        }
        return Logger.instance;
    }

    /**
     * Create a new logger instance with specific context (e.g. requestId)
     */
    public static withContext(context: Record<string, any>): Logger {
        const logger = new Logger();
        logger.context = context;
        return logger;
    }

    /**
     * Log an operational event
     */
    public static event(name: string, data?: Record<string, any>): void {
        console.log(JSON.stringify({
            severity: 'INFO',
            event: name,
            ...data,
        }));
    }

    /**
     * Log a warning with proper stack trace and severity
     */
    public static warn(message: string, context?: Record<string, any>): void {
        console.warn(JSON.stringify({
            severity: 'WARNING',
            message,
            ...context
        }));
    }

    /**
     * Log an error with proper stack trace and severity
     */
    public static error(message: string, error?: any, context?: Record<string, any>): void {
        console.error(JSON.stringify({
            severity: 'ERROR',
            message,
            error: error instanceof Error ? {
                name: error.name,
                message: error.message,
                stack: error.stack
            } : error,
            ...context
        }));
    }


    /**
     * Start a performance timer
     * @returns Function to call when operation completes
     */
    public static timer(label: string): () => void {
        const start = process.hrtime();
        return () => {
            const [seconds, nanoseconds] = process.hrtime(start);
            const durationMs = (seconds * 1000) + (nanoseconds / 1e6);
            console.log(JSON.stringify({
                severity: 'INFO',
                type: 'performance',
                label,
                durationMs: Math.round(durationMs * 100) / 100
            }));
        };
    }

    // Instance methods for context-aware logging
    public event(name: string, data?: Record<string, any>): void {
        Logger.event(name, { ...this.context, ...data });
    }

    public warn(message: string, context?: Record<string, any>): void {
        Logger.warn(message, { ...this.context, ...context });
    }

    public error(message: string, error?: any, context?: Record<string, any>): void {
        Logger.error(message, error, { ...this.context, ...context });
    }

    public timer(label: string): () => void {
        const start = process.hrtime();
        return () => {
            const [seconds, nanoseconds] = process.hrtime(start);
            const durationMs = (seconds * 1000) + (nanoseconds / 1e6);
            console.log(JSON.stringify({
                severity: 'INFO',
                type: 'performance',
                label,
                durationMs: Math.round(durationMs * 100) / 100,
                ...this.context
            }));
        };
    }
}

export const logger = Logger.getInstance();
