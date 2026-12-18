const {sourcesFromStep} = require('../../entity/step/stepMediaSources.js');

class SweepWorkflowMediaUseCase {

    /**
     * @param {import('../../port/repository/StepRepository')} stepRepository
     * @param {{getAll: Function}} themeRepository
     * @param {import('../../port/WorkflowMediaStorage')} workflowMediaStorage
     */
    constructor(stepRepository, themeRepository, workflowMediaStorage) {
        this.stepRepository = stepRepository;
        this.themeRepository = themeRepository;
        this.workflowMediaStorage = workflowMediaStorage;
    }

    /**
     * Imported media live in the workflow's own folder, which also holds the imported
     * theme's images: those may serve other workflows, so every theme file is kept.
     *
     * @param {string} workflowId
     */
    async execute(workflowId) {
        const steps = await this.stepRepository.getByWorkflowId(workflowId);
        const themes = await this.themeRepository.getAll();
        const keep = [
            ...steps.flatMap((step) => sourcesFromStep(step).map((source) => source.src)),
            ...themes.flatMap((theme) => [theme.imageBackground, theme.dubbingBackground]),
        ];
        await this.workflowMediaStorage.sweep(workflowId, keep);
    }
}

module.exports = SweepWorkflowMediaUseCase;
