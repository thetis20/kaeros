const path = require('path');

class CutDubbingVideoUseCase {

    /**
     * @param {import('../../port/VideoCutter')} videoCutter
     * @param {string} outputDir
     * @param {() => number} now
     */
    constructor(videoCutter, outputDir, now = () => Date.now()) {
        this.videoCutter = videoCutter;
        this.outputDir = outputDir;
        this.now = now;
    }

    /**
     * @param {{src: string, stepId: string, segments: object[]}} payload
     * @returns {Promise<string>} path of the cut file
     */
    async execute({src, stepId, segments}) {
        if (typeof src !== 'string' || src === '') {
            throw new Error('Invalid dubbing source');
        }
        if (typeof stepId !== 'string' || stepId === '') {
            throw new Error('Invalid dubbing step id');
        }
        if (!Array.isArray(segments) || segments.length === 0) {
            throw new Error('At least one segment is required');
        }

        segments.forEach((segment, index) => {
            const label = `Segment ${index + 1}`;
            const {startOffsetMs, endOffsetMs, fadeInMs, fadeOutMs} = segment || {};
            if (!Number.isInteger(startOffsetMs) || startOffsetMs < 0) {
                throw new Error(`${label}: invalid start`);
            }
            if (!Number.isInteger(endOffsetMs) || endOffsetMs <= startOffsetMs) {
                throw new Error(`${label}: invalid end`);
            }
            if (!Number.isInteger(fadeInMs) || fadeInMs < 0) {
                throw new Error(`${label}: invalid fade in`);
            }
            if (!Number.isInteger(fadeOutMs) || fadeOutMs < 0) {
                throw new Error(`${label}: invalid fade out`);
            }
            if (fadeInMs + fadeOutMs > endOffsetMs - startOffsetMs) {
                throw new Error(`${label}: fades longer than the segment`);
            }
        });

        const outPath = path.join(this.outputDir, `${stepId}-${this.now()}.mp4`);
        await this.videoCutter.cut(src, segments, outPath);
        return outPath;
    }
}

module.exports = CutDubbingVideoUseCase;
