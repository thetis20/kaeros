const path = require("path");
const ValidStepUseCase = require("./ValidStepUseCase");

const MEDIA_TYPES = ['image', 'video', 'dubbing-video'];

class UpdateStepUseCase {
    /**
     * @param {StepRepository} stepRepository
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     */
    constructor(
        stepRepository,
        mediaFiles = null,
        removeUnusedMediaUseCase = null
    ) {
        this.validStepUseCase = new ValidStepUseCase();
        this.stepRepository = stepRepository;
        this.mediaFiles = mediaFiles;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
    }

    /**
     * @param {string} workflowId
     * @param {string} id
     * @param {Step} step
     */
    async execute(workflowId, id, step) {
        this.validStepUseCase.execute(step);

        const existing = this.removeUnusedMediaUseCase
            ? (await this.stepRepository.getByWorkflowId(workflowId)).find(s => s.id === id)
            : null;

        if (this.mediaFiles && MEDIA_TYPES.includes(step.type)) {
            const folder = path.join('media', workflowId);
            step.src = await this.mediaFiles.adopt(step.src, folder, id);
            if (step.revealSrc) {
                step.revealSrc = await this.mediaFiles.adopt(step.revealSrc, folder, `${id}-reveal`);
            }
        }

        step.updatedAt = new Date();
        await this.stepRepository.update(workflowId, id, step);

        if (existing) {
            const kept = [step.src, step.revealSrc, step.cutSrc];
            const replaced = [existing.src, existing.revealSrc].filter(file => file && !kept.includes(file));
            if (replaced.length > 0) {
                try {
                    await this.removeUnusedMediaUseCase.execute(replaced);
                } catch (error) {
                    console.error('Step media cleanup failed', error);
                }
            }
        }
    }
}

module.exports = UpdateStepUseCase;
