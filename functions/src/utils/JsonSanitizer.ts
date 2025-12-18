/**
 * Utility for sanitizing and recovering JSON data from AI responses.
 * Follows "robustness principle" - be liberal in what you accept.
 */
export class JsonSanitizer {
    /**
     * Cleans markdown formatting from a string.
     */
    public static cleanMarkdown(text: string): string {
        return text
            .replace(/```json/g, '')
            .replace(/```lrc/g, '')
            .replace(/```/g, '')
            .trim();
    }

    /**
     * Attempt to recover valid objects from a truncated or malformed JSON array response.
     * Scans for complete JSON objects {...} and parses them individually.
     * This is robust against truncated responses where the final object is cut off.
     */
    public static recoverFromText(text: string): any[] {
        const objects: any[] = [];
        let braceCount = 0;
        let startIndex = -1;
        let inString = false;
        let escaped = false;

        // Skip the opening bracket of the array if present to avoid confusion
        // But we want to find objects { ... }
        // The loop is robust enough to ignore [ or , as long as we track braces.

        // Simple scanner state machine
        for (let i = 0; i < text.length; i++) {
            const char = text[i];

            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (char === '\\') {
                    escaped = true;
                } else if (char === '"') {
                    inString = false;
                }
                continue;
            }

            if (char === '"') {
                inString = true;
                continue;
            }

            if (char === '{') {
                if (braceCount === 0) {
                    startIndex = i;
                }
                braceCount++;
            } else if (char === '}') {
                braceCount--;
                if (braceCount === 0 && startIndex !== -1) {
                    const jsonStr = text.substring(startIndex, i + 1);
                    try {
                        const obj = JSON.parse(jsonStr);
                        // We only want objects that are successfully parsed
                        if (typeof obj === 'object' && obj !== null) {
                            objects.push(obj);
                        }
                    } catch (e) {
                        // ignore broken objects
                    }
                    startIndex = -1;
                }
            }
        }

        return objects;
    }
}
