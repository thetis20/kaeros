const WorkflowRepository = require("../../port/repository/WorkflowRepository");

class DeleteWorkflowUseCase {

    /**
     * @param {WorkflowRepository} workflowRepository
     * @param {?import('../../port/repository/StepRepository')} stepRepository
     * @param {?import('../../port/DubbingCutStorage')} dubbingCutStorage
     * @param {?{execute: (workflowId: string) => Promise<void>}} sweepWorkflowMediaUseCase
     */
    constructor(
        workflowRepository,
        stepRepository = null,
        dubbingCutStorage = null,
        sweepWorkflowMediaUseCase = null
    ) {
        this.workflowRepository = workflowRepository;
        this.stepRepository = stepRepository;
        this.dubbingCutStorage = dubbingCutStorage;
        this.sweepWorkflowMediaUseCase = sweepWorkflowMediaUseCase;
    }

    /**
     * @param {string} id
     */
    async execute(id) {
        const steps = this.stepRepository && this.dubbingCutStorage
            ? await this.stepRepository.getByWorkflowId(id)
            : [];

        await this.workflowRepository.delete(id);

        for (const step of steps.filter((s) => s.type === 'dubbing-video')) {
            try {
                await this.dubbingCutStorage.removeStale(step.id, null);
            } catch (error) {
                console.error('Dubbing cut cleanup failed', error);
            }
        }

        if (this.sweepWorkflowMediaUseCase) {
            try {
                await this.sweepWorkflowMediaUseCase.execute(id);
            } catch (error) {
                console.error('Workflow media cleanup failed', error);
            }
        }
    }
}

module.exports = DeleteWorkflowUseCase;
