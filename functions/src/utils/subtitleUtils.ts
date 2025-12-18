
/**
 * Formats seconds into HH:MM:SS,mmm timestamp for SRT
 */
export const formatSrtTime = (seconds: number): string => {
    const date = new Date(0);
    date.setMilliseconds(seconds * 1000);
    return date.toISOString().substr(11, 12).replace('.', ',');
};

/**
 * Converts internal lyrics format to SRT subtitle format
 */
export const lyricsToSrt = (lyrics: { time: number; text: string }[], totalDuration: number): string => {
    let srtContent = "";
    lyrics.forEach((line, index) => {
        const startTime = line.time;
        // End time is start of next line, or 5s later, or end of song
        const nextLine = lyrics[index + 1];
        let endTime = nextLine ? nextLine.time : Math.min(startTime + 5, totalDuration);

        // Ensure end time is not less than start time
        if (endTime < startTime) endTime = startTime + 1;

        if (line.text.trim()) {
            srtContent += `${index + 1}\n`;
            srtContent += `${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n`;
            srtContent += `${line.text}\n\n`;
        }
    });
    return srtContent;
};
