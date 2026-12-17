const ListNumberOneRunsUseCase = require('../ListNumberOneRunsUseCase.js');

describe('ListNumberOneRunsUseCase', () => {
    it('returns nothing without data', () => {
        expect(new ListNumberOneRunsUseCase({findNumerosUn: () => []}).execute()).toEqual([]);
    });

    it('returns the runs by ascending date with weeks and link only', () => {
        const useCase = new ListNumberOneRunsUseCase({findNumerosUn: () => [
            {date: '1990-12-15', artiste: 'Queen', titre: 'Innuendo', trackId: null},
            {date: '1990-12-22', artiste: 'Queen', titre: 'Innuendo', trackId: 'track-1'},
            {date: '1991-01-12', artiste: 'Céline Dion', titre: 'Un autre', trackId: null},
            {date: '1991-01-19', artiste: 'Queen', titre: 'Innuendo', trackId: null},
        ]});

        expect(useCase.execute()).toEqual([
            {date: '1990-12-15', artiste: 'Queen', titre: 'Innuendo', semaines: 2, trackId: 'track-1'},
            {date: '1991-01-12', artiste: 'Céline Dion', titre: 'Un autre', semaines: 1, trackId: null},
            {date: '1991-01-19', artiste: 'Queen', titre: 'Innuendo', semaines: 1, trackId: null},
        ]);
    });
});
