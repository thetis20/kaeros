const fs = require('fs/promises');
const path = require('path');

const CETAIT_ICI_FILES = {
    meteo: 'meteo-angers.json',
    evenements: 'evenements.json',
    films: 'films.json',
    hits: 'musique.json',
};

class GetExportOptionsUseCase {
    /**
     * @param {{execute: Function}} listTrackUseCase
     * @param {{execute: Function}} listWorkflowUseCase
     * @param {string} dataDir
     */
    constructor(listTrackUseCase, listWorkflowUseCase, dataDir) {
        this.listTrackUseCase = listTrackUseCase;
        this.listWorkflowUseCase = listWorkflowUseCase;
        this.dataDir = dataDir;
    }

    /**
     * @returns {Promise<{meteo: boolean, evenements: boolean, films: boolean, hits: boolean, musiques: number, bruitages: number, sessions: {id: string, name: string}[]}>}
     */
    async execute() {
        const options = {};
        for (const [key, file] of Object.entries(CETAIT_ICI_FILES)) {
            options[key] = await this._exists(path.join(this.dataDir, file));
        }

        const tracks = await this.listTrackUseCase.execute();
        options.musiques = tracks.filter((track) => track.kind === 'musique').length;
        options.bruitages = tracks.filter((track) => track.kind === 'bruitage').length;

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
