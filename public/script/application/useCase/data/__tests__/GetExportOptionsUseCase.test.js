const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const GetExportOptionsUseCase = require('../GetExportOptionsUseCase.js');

describe('GetExportOptionsUseCase', () => {
    let dataDir;

    beforeEach(async () => {
        dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-opt-'));
    });

    afterEach(async () => {
        await fs.rm(dataDir, {recursive: true, force: true});
    });

    it('reports available cetait-ici files, track counts by kind and sessions', async () => {
        await fs.writeFile(path.join(dataDir, 'meteo-angers.json'), '{}');
        await fs.writeFile(path.join(dataDir, 'musique.json'), '{}');
        const useCase = new GetExportOptionsUseCase(
            {execute: async () => [{kind: 'musique'}, {kind: 'musique'}, {kind: 'bruitage'}]},
            {execute: async () => [{id: 'w1', name: 'Show', color: '#fff'}]},
            dataDir,
            {execute: async () => [{id: 'th1'}, {id: 'th2'}]},
            {getAll: () => [{id: 'e1'}, {id: 'e2'}, {id: 'e3'}]}
        );

        expect(await useCase.execute()).toEqual({
            meteo: true, hits: true, evenementsDates: 3,
            musiques: 2, bruitages: 1, themes: 2,
            sessions: [{id: 'w1', name: 'Show'}],
        });
    });

    it('reports nothing when the data dir does not exist', async () => {
        const useCase = new GetExportOptionsUseCase({execute: async () => []}, {execute: async () => []}, path.join(dataDir, 'missing'));

        expect(await useCase.execute()).toEqual({
            meteo: false, hits: false, evenementsDates: 0, musiques: 0, bruitages: 0, themes: 0, sessions: [],
        });
    });
});
