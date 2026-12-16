const fs = require('fs/promises');
const path = require('path');

const CETAIT_ICI_FILES = {
    meteo: 'meteo-angers.json',
    hits: 'musique.json',
};

class GetExportOptionsUseCase {
    /**
     * @param {{execute: Function}} listTrackUseCase
     * @param {{execute: Function}} listWorkflowUseCase
     * @param {string} dataDir
     * @param {{execute: Function}} [listThemeUseCase]
     * @param {{getAll: Function}} [datedEventRepository]
     */
    constructor(listTrackUseCase, listWorkflowUseCase, dataDir, listThemeUseCase = {execute: async () => []}, datedEventRepository = {getAll: () => []}) {
        this.listTrackUseCase = listTrackUseCase;
        this.listWorkflowUseCase = listWorkflowUseCase;
        this.dataDir = dataDir;
        this.listThemeUseCase = listThemeUseCase;
        this.datedEventRepository = datedEventRepository;
    }

    /**
     * @returns {Promise<{meteo: boolean, hits: boolean, evenementsDates: number, musiques: number, bruitages: number, themes: number, sessions: {id: string, name: string}[]}>}
     */
    async execute() {
        const options = {};
        for (const [key, file] of Object.entries(CETAIT_ICI_FILES)) {
            options[key] = await this._exists(path.join(this.dataDir, file));
        }

        options.evenementsDates = this.datedEventRepository.getAll().length;

        const tracks = await this.listTrackUseCase.execute();
        options.musiques = tracks.filter((track) => track.kind === 'musique').length;
        options.bruitages = tracks.filter((track) => track.kind === 'bruitage').length;

        options.themes = (await this.listThemeUseCase.execute()).length;

        const workflows = await this.listWorkflowUseCase.execute();
        options.sessions = workflows.map(({id, name}) => ({id, name}));

        return options;
    }

    async _exists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        } catch (err) {
            return false;
        }
    }
}

GetExportOptionsUseCase.CETAIT_ICI_FILES = CETAIT_ICI_FILES;

module.exports = GetExportOptionsUseCase;
