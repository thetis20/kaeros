const StepRepository = require("../../port/repository/StepRepository");

const CLEANUP_DELAY_MS = 2000;

class DeleteStepUseCase {

    /**
     * @param {StepRepository} stepRepository
     * @param {?import('../../port/DubbingCutStorage')} dubbingCutStorage
     * @param {?{execute: (workflowId: string) => Promise<void>}} sweepWorkflowMediaUseCase
     * @param {(fn: Function, ms: number) => any} schedule
     * @param {(handle: any) => void} cancel
     */
    constructor(
        stepRepository,
        dubbingCutStorage = null,
        sweepWorkflowMediaUseCase = null,
        schedule = (fn, ms) => setTimeout(fn, ms),
        cancel = (handle) => clearTimeout(handle)
    ) {
        this.stepRepository = stepRepository;
        this.dubbingCutStorage = dubbingCutStorage;
        this.sweepWorkflowMediaUseCase = sweepWorkflowMediaUseCase;
        this.schedule = schedule;
        this.cancel = cancel;
        this.pending = new Map();
        this.timer = null;
    }

    /**
     * @param {string} workflowId
     * @param {string} id
     */
    async execute(workflowId, id) {
        await this.stepRepository.delete(workflowId, id);

        if (!this.dubbingCutStorage && !this.sweepWorkflowMediaUseCase) return;
        // Saving a workflow removes every step then recreates the kept ones, so the
        // files may only go once the step has not come back.
        this.pending.set(id, workflowId);
        if (this.timer !== null) this.cancel(this.timer);
        this.timer = this.schedule(() => this.flush(), CLEANUP_DELAY_MS);
    }

    async flush() {
        this.timer = null;
        const pending = [...this.pending.entries()];
        this.pending.clear();
        const stepsByWorkflow = new Map();
        for (const [id, workflowId] of pending) {
            if (!this.dubbingCutStorage) break;
            try {
                if (!stepsByWorkflow.has(workflowId)) {
                    stepsByWorkflow.set(workflowId, await this.stepRepository.getByWorkflowId(workflowId));
                }
                if (stepsByWorkflow.get(workflowId).some((step) => step.id === id)) continue;
                await this.dubbingCutStorage.removeStale(id, null);
            } catch (error) {
                console.error('Dubbing cut cleanup failed', error);
            }
        }
        if (!this.sweepWorkflowMediaUseCase) return;
        for (const workflowId of new Set(pending.map(([, workflowId]) => workflowId))) {
            try {
                await this.sweepWorkflowMediaUseCase.execute(workflowId);
            } catch (error) {
                console.error('Workflow media cleanup failed', error);
            }
        }
    }
}

module.exports = DeleteStepUseCase;
