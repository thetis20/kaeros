const {sourcesFromStep} = require('../../entity/step/stepMediaSources.js');

class CheckWorkflowMediaUseCase {

    /**
     * @param {import('../step/ListStepByWorkflowUseCase')} listStepByWorkflowUseCase
     * @param {import('../track/ListTrackUseCase')} listTrackUseCase
     * @param {import('./CheckMediaFilesUseCase')} checkMediaFilesUseCase
     * @param {import('../workflow/ListWorkflowUseCase')} [listWorkflowUseCase]
     * @param {import('../../port/repository/ThemeRepository')} [themeRepository]
     */
    constructor(
        listStepByWorkflowUseCase,
        listTrackUseCase,
        checkMediaFilesUseCase,
        listWorkflowUseCase,
        themeRepository
    ) {
        this.listStepByWorkflowUseCase = listStepByWorkflowUseCase;
        this.listTrackUseCase = listTrackUseCase;
        this.checkMediaFilesUseCase = checkMediaFilesUseCase;
        this.listWorkflowUseCase = listWorkflowUseCase;
        this.themeRepository = themeRepository;
    }

    /**
     * @param {string} workflowId
     */
    async execute(workflowId) {
        const steps = await this.listStepByWorkflowUseCase.execute(workflowId);
        const audios = await this.listTrackUseCase.execute();

        const stepItems = steps.flatMap((step) => sourcesFromStep(step));
        const audioItems = audios.map((audio) => ({
            id: audio.id,
            kind: 'audio',
            name: audio.name,
            src: audio.src,
        }));

        const themeItems = await this.themeItems(workflowId);

        return this.checkMediaFilesUseCase.execute([...stepItems, ...themeItems, ...audioItems]);
    }

    async themeItems(workflowId) {
        if (!this.listWorkflowUseCase || !this.themeRepository) {
            return [];
        }
        const workflows = await this.listWorkflowUseCase.execute();
        const workflow = workflows.find((w) => w.id === workflowId);
        if (!workflow || !workflow.themeId) {
            return [];
        }
        const theme = await this.themeRepository.getById(workflow.themeId);
        if (!theme) {
            return [];
        }
        return ['imageBackground', 'dubbingBackground']
            .filter((role) => theme[role])
            .map((role) => ({
                id: `theme:${theme.id}:${role}`,
                kind: 'theme',
                themeId: theme.id,
                role,
                name: theme.name,
                src: theme[role],
                type: 'image',
            }));
    }
}

module.exports = CheckWorkflowMediaUseCase;