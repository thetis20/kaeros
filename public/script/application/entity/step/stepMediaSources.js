const MEDIA_TYPES = ['image', 'video', 'dubbing-video'];

/**
 * @param {import('./Step')} step
 * @returns {{id: string, kind: 'step', stepId: string, name: string, src: string, role?: 'reveal'|'cut', type?: 'image'|'video'}[]}
 */
function sourcesFromStep(step) {
    if (!step || !MEDIA_TYPES.includes(step.type)) {
        return [];
    }

    const sources = [{
        id: step.id,
        kind: 'step',
        stepId: step.id,
        name: step.name,
        src: step.src,
    }];

    if (step.type === 'dubbing-video' && step.revealSrc) {
        sources.push({
            id: `${step.id}:reveal`,
            kind: 'step',
            stepId: step.id,
            name: step.name,
            src: step.revealSrc,
            role: 'reveal',
            type: 'image',
        });
    }

    if (step.type === 'dubbing-video' && step.cutSrc && step.cutSrc !== step.src) {
        sources.push({
            id: `${step.id}:cut`,
            kind: 'step',
            stepId: step.id,
            name: step.name,
            src: step.cutSrc,
            role: 'cut',
            type: 'video',
        });
    }

    return sources;
}

module.exports = {sourcesFromStep};