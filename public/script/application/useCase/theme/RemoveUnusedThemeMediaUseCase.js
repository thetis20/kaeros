const path = require('path');
const {sourcesFromStep} = require('../../entity/step/stepMediaSources.js');

class RemoveUnusedThemeMediaUseCase {

    /**
     * @param {{getAll: Function}} themeRepository
     * @param {{getAll: Function}} workflowRepository
     * @param {{getByWorkflowId: Function}} stepRepository
     * @param {import('../../port/ManagedMediaFiles')} managedMediaFiles
     */
    constructor(themeRepository, workflowRepository, stepRepository, managedMediaFiles) {
        this.themeRepository = themeRepository;
        this.workflowRepository = workflowRepository;
        this.stepRepository = stepRepository;
        this.managedMediaFiles = managedMediaFiles;
    }

    /**
     * Run once the theme is deleted or saved. An imported workflow stores its theme
     * images next to its steps' media and may share one file between both.
     *
     * @param {(?string)[]} candidates images the theme no longer uses
     */
    async execute(candidates) {
        const managed = candidates.filter((file) => this.managedMediaFiles.isManaged(file));
        if (managed.length === 0) return;

        const used = new Set();
        for (const theme of await this.themeRepository.getAll()) {
            [theme.imageBackground, theme.dubbingBackground].filter(Boolean).forEach((file) => used.add(path.resolve(file)));
        }
        for (const workflow of await this.workflowRepository.getAll()) {
            for (const step of await this.stepRepository.getByWorkflowId(workflow.id)) {
                sourcesFromStep(step).forEach((source) => source.src && used.add(path.resolve(source.src)));
            }
        }

        for (const file of new Set(managed.map((f) => path.resolve(f)))) {
            if (!used.has(file)) await this.managedMediaFiles.remove(file);
        }
    }
}

module.exports = RemoveUnusedThemeMediaUseCase;
