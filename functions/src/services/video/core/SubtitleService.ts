export interface LyricLine {
    time: number;
    text: string;
}

export class SubtitleService {
    /**
     * Converts lyric lines to SRT format string.
     */
    generateSrt(lyrics: LyricLine[], totalDuration: number): string {
        return lyrics.map((line, index) => {
            const startTime = this.formatTime(line.time);
            const nextLine = lyrics[index + 1];

            // End time is either start of next line or total duration, 
            // but capped at a reasonable max duration for single line readability if desired.
            // For karaoke, usually line persists until next line.
            const endTimeValue = nextLine ? nextLine.time : totalDuration;
            const endTime = this.formatTime(endTimeValue);

            return `${index + 1}\n${startTime} --> ${endTime}\n${line.text}\n`;
        }).join('\n');
    }

    private formatTime(seconds: number): string {
        const date = new Date(0);
        date.setMilliseconds(seconds * 1000);
        const iso = date.toISOString();
        // ISO is YYYY-MM-DDTHH:mm:ss.sssZ
        // SRT format is HH:mm:ss,sss
        const timePart = iso.slice(11, 23).replace('.', ',');
        return timePart;
    }
}

export const subtitleService = new SubtitleService();
