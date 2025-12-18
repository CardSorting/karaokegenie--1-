export class FFmpegCommandBuilder {
    private inputs: string[] = [];
    private inputOptions: string[][] = [];
    private outputOptions: string[] = [];
    private complexFilters: string[] = [];
    private outputFilePath: string | null = null;

    addInput(path: string, options: string[] = []): this {
        this.inputs.push(path);
        this.inputOptions.push(options);
        return this;
    }

    addOutputOption(option: string): this {
        this.outputOptions.push(option);
        return this;
    }

    addOutputOptions(options: string[]): this {
        this.outputOptions.push(...options);
        return this;
    }

    setComplexFilter(filter: string): this {
        this.complexFilters.push(filter);
        return this;
    }

    setAudioCodec(codec: string, bitrate?: string): this {
        this.addOutputOption(`-c:a ${codec}`);
        if (bitrate) this.addOutputOption(`-b:a ${bitrate}`);
        return this;
    }

    setVideoCodec(codec: string, preset: string = 'fast', pixFmt: string = 'yuv420p'): this {
        this.addOutputOption(`-c:v ${codec}`);
        this.addOutputOption(`-preset ${preset}`);
        this.addOutputOption(`-pix_fmt ${pixFmt}`);
        return this;
    }

    setOutput(path: string): this {
        this.outputFilePath = path;
        return this;
    }

    /**
     * Builds the configuration object compatible with fluent-ffmpeg or standard execution
     */
    build() {
        if (!this.outputFilePath) {
            throw new Error('Output path not set');
        }

        return {
            inputs: this.inputs,
            inputOptions: this.inputOptions,
            outputOptions: [
                ...this.outputOptions,
                ...(this.complexFilters.length > 0 ? ['-filter_complex', this.complexFilters.join(';')] : [])
            ],
            output: this.outputFilePath
        };
    }
}
