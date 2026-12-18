const path = require("path");
const Step = require("../../entity/step/Step");

const MEDIA_TYPES = ['image', 'video', 'dubbing-video'];
const ValidStepUseCase = require("./ValidStepUseCase");
const StepRepository = require("../../port/repository/StepRepository");

class CreateStepUseCase {
    /**
     * 
     * @param {StepRepository} stepRepository
     * @param {?import('../../port/DubbingCutStorage')} dubbingCutStorage
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     */
    constructor(
        stepRepository,
        dubbingCutStorage = null,
        mediaFiles = null
    ) {
        this.validStepUseCase = new ValidStepUseCase();
        this.stepRepository = stepRepository;
        this.dubbingCutStorage = dubbingCutStorage;
        this.mediaFiles = mediaFiles;
    }

    /**
     * @param {string} workflowId 
     * @param {Step} step 
     * @param {?int} afterIndex
     * @returns {Promise<Step>}
     */
    async execute(workflowId, step, afterIndex) {
        this.validStepUseCase.execute(step);
        if (this.mediaFiles && MEDIA_TYPES.includes(step.type)) {
            const folder = path.join('media', workflowId);
            step.src = await this.mediaFiles.adopt(step.src, folder, step.id);
            if (step.revealSrc) {
                step.revealSrc = await this.mediaFiles.adopt(step.revealSrc, folder, `${step.id}-reveal`);
            }
        }
        await this.stepRepository.create(workflowId, step, afterIndex);

        // Cleanup waits for the save: a recut left unsaved must not delete the file the saved step plays.
        if (this.dubbingCutStorage && step.type === 'dubbing-video') {
            try {
                await this.dubbingCutStorage.removeStale(step.id, step.cutSrc ?? null);
            } catch (error) {
                console.error('Dubbing cut cleanup failed', error);
            }
        }

        return step;
    }
}

module.exports = CreateStepUseCase;