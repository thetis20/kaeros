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
            if (step.startOffsetMs === undefined || step.startOffsetMs === null || step.startOffsetMs === '') {
                step.startOffsetMs = 0;
            } else {
                const startOffsetMs = Number(step.startOffsetMs);
                if (!Number.isInteger(startOffsetMs) || startOffsetMs < 0) {
                    throw new Error('Invalid dubbing start offset');
                }
                step.startOffsetMs = startOffsetMs;
            }

            if (step.endOffsetMs === undefined || step.endOffsetMs === null || step.endOffsetMs === '') {
                step.endOffsetMs = null;
            } else {
                const endOffsetMs = Number(step.endOffsetMs);
                if (!Number.isInteger(endOffsetMs) || endOffsetMs < 0) {
                    throw new Error('Invalid dubbing end offset');
                }
                step.endOffsetMs = endOffsetMs;
            }

            if (step.fadeOutMs === undefined || step.fadeOutMs === null || step.fadeOutMs === '') {
                step.fadeOutMs = 1000;
            } else {
                const fadeOutMs = Number(step.fadeOutMs);
                if (!Number.isInteger(fadeOutMs) || fadeOutMs < 0) {
                    throw new Error('Invalid dubbing fade out');
                }
                step.fadeOutMs = fadeOutMs;
            }

            if (step.fadeInMs === undefined || step.fadeInMs === null || step.fadeInMs === '') {
                step.fadeInMs = 1000;
            } else {
                const fadeInMs = Number(step.fadeInMs);
                if (!Number.isInteger(fadeInMs) || fadeInMs < 0) {
                    throw new Error('Invalid dubbing fade in');
                }
                step.fadeInMs = fadeInMs;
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

            if (step.endOffsetMs !== null && step.endOffsetMs <= step.startOffsetMs) {
                throw new Error('Invalid dubbing offsets range');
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
}

module.exports = ValidStepUseCase