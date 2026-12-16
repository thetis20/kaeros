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

    it.each([
        ['hits', {artiste: 'a', titre: ''}],
        ['hits', {artiste: '', titre: 'a'}],
    ])('rejects invalid %s value %j', (category, value) => {
        expect(() => save(category, value)).toThrow('Invalid');
    });

    it('converts a hit', () => {
        save('hits', {artiste: ' A ', titre: 'T'});
        expect(repository.writeEntry).toHaveBeenCalledWith('hits', '2020-05-10', ['A', 'T']);
    });

    it('passes null as a deletion', () => {
        save('meteo', null);

        expect(repository.writeEntry).toHaveBeenCalledWith('meteo', '2020-05-10', null);
    });

    it.each(['nope', 'evenements', 'films'])('rejects the category %s', (category) => {
        expect(() => save(category, null)).toThrow('Invalid category');
    });

    it('rejects bad dates', () => {
        expect(() => save('meteo', null, '2030-01-01')).toThrow('Date out of range');
        expect(() => save('meteo', null, 'x')).toThrow('Invalid date');
        expect(() => useCase.execute()).toThrow('Invalid date');
    });
});
