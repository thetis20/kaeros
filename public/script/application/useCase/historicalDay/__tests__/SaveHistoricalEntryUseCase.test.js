const SaveHistoricalEntryUseCase = require('../SaveHistoricalEntryUseCase.js');

describe('SaveHistoricalEntryUseCase', () => {
    let repository;
    let useCase;
    const manifest = {format: 'kaeros-cetait-ici'};

    beforeEach(() => {
        repository = {writeEntry: jest.fn().mockReturnValue(manifest)};
        useCase = new SaveHistoricalEntryUseCase(repository, () => new Date(2026, 11, 10));
    });

    const save = (category, value, date = '2020-05-10') => useCase.execute({date, category, value});

    it('converts a meteo to positional form and returns the manifest', () => {
        expect(save('meteo', {tmin: -1, tmax: 4, resume: ' Pluie ', precipitations: 2})).toBe(manifest);
        expect(repository.writeEntry).toHaveBeenCalledWith('meteo', '2020-05-10', [-1, 4, 'Pluie', 2]);
    });

    it.each([[undefined], [''], [null]])('stores precipitations %p as null', (precipitations) => {
        save('meteo', {tmin: 1, tmax: 1, resume: 'Sec', precipitations});
        expect(repository.writeEntry).toHaveBeenCalledWith('meteo', '2020-05-10', [1, 1, 'Sec', null]);
    });

    it.each([
        [{tmin: 'a', tmax: 1, resume: 'x'}],
        [{tmin: 1, tmax: NaN, resume: 'x'}],
        [{tmin: 5, tmax: 1, resume: 'x'}],
        [{tmin: 1, tmax: 2, resume: '  '}],
        [{tmin: 1, tmax: 2, resume: 'x', precipitations: -1}],
        [{tmin: 1, tmax: 2, resume: 'x', precipitations: 'a'}],
    ])('rejects the invalid meteo %j', (value) => {
        expect(() => save('meteo', value)).toThrow('Invalid');
        expect(repository.writeEntry).not.toHaveBeenCalled();
    });

    it('converts events and films', () => {
        save('evenements', [{score: 5, texte: ' Fait '}]);
        save('films', [{score: 8, titre: 'Film', realisateurs: ' Moi '}, {score: 2, titre: 'Autre'}]);

        expect(repository.writeEntry).toHaveBeenNthCalledWith(1, 'evenements', '2020-05-10', [[5, 'Fait']]);
        expect(repository.writeEntry).toHaveBeenNthCalledWith(2, 'films', '2020-05-10', [[8, 'Film', 'Moi'], [2, 'Autre', '']]);
    });

    it('stores a zero score when none is given', () => {
        save('evenements', [{texte: 'Fait'}]);
        save('films', [{titre: 'Film'}]);

        expect(repository.writeEntry).toHaveBeenNthCalledWith(1, 'evenements', '2020-05-10', [[0, 'Fait']]);
        expect(repository.writeEntry).toHaveBeenNthCalledWith(2, 'films', '2020-05-10', [[0, 'Film', '']]);
    });

    it.each([
        ['evenements', 'x'],
        ['evenements', [{score: '5', texte: 'a'}]],
        ['evenements', [{score: 5, texte: ' '}]],
        ['films', [{score: 5, titre: '', realisateurs: ''}]],
        ['films', [{score: 5, titre: 'a', realisateurs: 3}]],
        ['hits', {artiste: 'a', titre: ''}],
        ['hits', {artiste: '', titre: 'a'}],
    ])('rejects invalid %s value %j', (category, value) => {
        expect(() => save(category, value)).toThrow('Invalid');
    });

    it('converts a hit', () => {
        save('hits', {artiste: ' A ', titre: 'T'});
        expect(repository.writeEntry).toHaveBeenCalledWith('hits', '2020-05-10', ['A', 'T']);
    });

    it('passes null and empty lists as deletions', () => {
        save('meteo', null);
        save('films', []);

        expect(repository.writeEntry).toHaveBeenNthCalledWith(1, 'meteo', '2020-05-10', null);
        expect(repository.writeEntry).toHaveBeenNthCalledWith(2, 'films', '2020-05-10', []);
    });

    it('rejects an unknown category and bad dates', () => {
        expect(() => save('nope', null)).toThrow('Invalid category');
        expect(() => save('meteo', null, '2030-01-01')).toThrow('Date out of range');
        expect(() => save('meteo', null, 'x')).toThrow('Invalid date');
        expect(() => useCase.execute()).toThrow('Invalid date');
    });
});
