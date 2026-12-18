const Step = require("../../entity/step/Step");

class ValidStepUseCase {

    /**
     * @param {Step} step   
     * @return {Step}
     */
    execute(step) {
        if (!step.name || typeof step.name !== 'string') {
            throw new Error('Invalid step name');
        }

        if (step.type === 'dubbing-video') {
            if (step.segments === undefined || step.segments === null) {
                step.segments = [];
            }
            if (!Array.isArray(step.segments)) {
                throw new Error('Invalid dubbing segments');
            }
            step.segments = step.segments.map((segment) => this.validSegment(segment));

            if (step.cutSrc === undefined || step.cutSrc === '') {
                step.cutSrc = null;
            }
            if (step.cutSrc !== null && typeof step.cutSrc !== 'string') {
                throw new Error('Invalid dubbing cut source');
            }

            if (step.revealSrc === undefined || step.revealSrc === null || step.revealSrc === '') {
                step.revealSrc = null;
            }

            if (step.revealScale === undefined || step.revealScale === null || step.revealScale === '') {
                step.revealScale = 80;
            } else {
                const revealScale = Number(step.revealScale);
                if (!Number.isInteger(revealScale) || revealScale < 0 || revealScale > 100) {
                    throw new Error('Invalid dubbing reveal scale');
                }
                step.revealScale = revealScale;
            }
        }

        if (step.type === 'image') {
            if (step.scale === undefined || step.scale === null || step.scale === '') {
                step.scale = 100;
            } else {
                const scale = Number(step.scale);
                if (!Number.isInteger(scale) || scale < 0 || scale > 100) {
                    throw new Error('Invalid image scale');
                }
                step.scale = scale;
            }
            step.background = step.background !== false;
        }

        return step;
    }

    validSegment(segment) {
        if (!segment || typeof segment !== 'object') {
            throw new Error('Invalid dubbing segment');
        }
        const read = (value, fallback, message, nullable = false) => {
            if (value === undefined || value === null || value === '') {
                return nullable ? null : fallback;
            }
            const number = Number(value);
            if (!Number.isInteger(number) || number < 0) {
                throw new Error(message);
            }
            return number;
        };
        const startOffsetMs = read(segment.startOffsetMs, 0, 'Invalid dubbing start offset');
        const endOffsetMs = read(segment.endOffsetMs, null, 'Invalid dubbing end offset', true);
        if (endOffsetMs !== null && endOffsetMs <= startOffsetMs) {
            throw new Error('Invalid dubbing offsets range');
        }
        return {
            startOffsetMs,
            endOffsetMs,
            fadeInMs: read(segment.fadeInMs, 1000, 'Invalid dubbing fade in'),
            fadeOutMs: read(segment.fadeOutMs, 1000, 'Invalid dubbing fade out'),
        };
    }
}

module.exports = ValidStepUseCase