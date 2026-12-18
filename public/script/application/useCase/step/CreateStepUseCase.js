const Step = require("../../entity/step/Step");
const ValidStepUseCase = require("./ValidStepUseCase");
const StepRepository = require("../../port/repository/StepRepository");

class CreateStepUseCase {
    /**
     * 
     * @param {StepRepository} stepRepository
     * @param {?import('../../port/DubbingCutStorage')} dubbingCutStorage
     */
    constructor(
        stepRepository,
        dubbingCutStorage = null
    ) {
        this.validStepUseCase = new ValidStepUseCase();
        this.stepRepository = stepRepository;
        this.dubbingCutStorage = dubbingCutStorage;
    }

    /**
     * @param {string} workflowId 
     * @param {Step} step 
     * @param {?int} afterIndex
     * @returns {Promise<Step>}
     */
    async execute(workflowId, step, afterIndex) {
        this.validStepUseCase.execute(step);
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