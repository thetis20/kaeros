const GetHistoricalDataStatusUseCase = require('../GetHistoricalDataStatusUseCase.js');

describe('GetHistoricalDataStatusUseCase', () => {
    it('reports imported data with its manifest', () => {
        const manifest = {format: 'kaeros-cetait-ici', version: 1};
        const useCase = new GetHistoricalDataStatusUseCase({readManifest: () => manifest});

        expect(useCase.execute()).toEqual({imported: true, manifest});
    });

    it('reports not imported when there is no manifest', () => {
        const useCase = new GetHistoricalDataStatusUseCase({readManifest: () => null});

        expect(useCase.execute()).toEqual({imported: false, manifest: null});
    });
});
