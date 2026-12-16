const GetHistoricalDayUseCase = require('../GetHistoricalDayUseCase.js');

describe('GetHistoricalDayUseCase', () => {
    let repository;
    let useCase;

    beforeEach(() => {
        repository = {
            findWeather: jest.fn().mockReturnValue(null),
            findNumerosUn: jest.fn().mockReturnValue([]),
        };
        useCase = new GetHistoricalDayUseCase(repository, () => new Date(2026, 11, 10));
    });

    it('returns the weather and radio of the day', () => {
        repository.findWeather.mockReturnValue({tmin: 1, tmax: 5, resume: 'Pluie'});

        expect(useCase.execute('2020-05-10')).toEqual({
            date: '2020-05-10',
            meteo: {tmin: 1, tmax: 5, resume: 'Pluie'},
            radio: {actuel: null, precedents: []},
        });
        expect(repository.findWeather).toHaveBeenCalledWith('2020-05-10');
    });

    describe('radio', () => {
        const song = (date, artiste, titre) => ({date, artiste, titre});
        const helene = 'Hélène';
        const run = [
            song('1979-01-06', 'Sardou', helene), song('1979-01-13', 'Sardou', helene), song('1979-01-20', 'Sardou', helene),
            song('1979-01-27', 'Orchestre', 'Valses'), song('1979-02-03', 'Orchestre', 'Valses'),
            song('1979-02-10', 'Orchestre', 'Valses'), song('1979-02-17', 'Orchestre', 'Valses'),
            song('1979-02-24', 'Sardou', helene), song('1979-03-03', 'Sardou', helene),
        ];

        it('returns no radio data when there is no data', () => {
            expect(useCase.execute('2020-05-10').radio).toEqual({actuel: null, precedents: []});
        });

        it('handles a non-consecutive repeat of the same title', () => {
            repository.findNumerosUn.mockReturnValue(run);

            expect(useCase.execute('1979-03-03').radio).toEqual({
                actuel: {artiste: 'Sardou', titre: helene, depuis: '1979-02-24', semaines: 2},
                precedents: [{artiste: 'Orchestre', titre: 'Valses'}],
            });
        });

        it('counts a run spanning a year boundary and lists up to 2 distinct previous', () => {
            repository.findNumerosUn.mockReturnValue([
                song('1978-11-25', 'C', 'Old'), song('1978-12-02', 'B', 'Mid'), song('1978-12-09', 'B', 'Mid'),
                song('1978-12-23', 'A', 'Now'), song('1978-12-30', 'A', 'Now'), song('1979-01-06', 'A', 'Now'),
            ]);

            expect(useCase.execute('1979-01-10').radio).toEqual({
                actuel: {artiste: 'A', titre: 'Now', depuis: '1978-12-23', semaines: 3},
                precedents: [{artiste: 'B', titre: 'Mid'}, {artiste: 'C', titre: 'Old'}],
            });
        });

        it('counts weeks only up to the current entry', () => {
            repository.findNumerosUn.mockReturnValue(run);

            expect(useCase.execute('1979-01-15').radio.actuel).toEqual({
                artiste: 'Sardou', titre: helene, depuis: '1979-01-06', semaines: 2,
            });
        });

        it('returns no current song before the data starts', () => {
            repository.findNumerosUn.mockReturnValue(run);

            expect(useCase.execute('1979-01-05').radio).toEqual({actuel: null, precedents: []});
        });

        it('returns no current song 14 days or more after the last entry', () => {
            repository.findNumerosUn.mockReturnValue(run);

            expect(useCase.execute('1979-03-16').radio.actuel).not.toBeNull();
            expect(useCase.execute('1979-03-17').radio).toEqual({actuel: null, precedents: []});
        });

        it('drops previous songs whose last week is more than 92 days before', () => {
            repository.findNumerosUn.mockReturnValue([
                song('1979-01-06', 'Old', 'Gone'), song('1979-04-07', 'Prev', 'Kept'), song('1979-04-14', 'Now', 'Song'),
            ]);

            expect(useCase.execute('1979-04-14').radio.precedents).toEqual([{artiste: 'Prev', titre: 'Kept'}]);
            repository.findNumerosUn.mockReturnValue([song('1979-01-12', 'Old', 'Edge'), song('1979-04-14', 'Now', 'Song')]);
            expect(useCase.execute('1979-04-14').radio.precedents).toEqual([{artiste: 'Old', titre: 'Edge'}]);
            repository.findNumerosUn.mockReturnValue([song('1979-01-11', 'Old', 'Edge'), song('1979-04-14', 'Now', 'Song')]);
            expect(useCase.execute('1979-04-14').radio.precedents).toEqual([]);
        });
    });

    it('returns null weather when none is known', () => {
        expect(useCase.execute('2020-05-10').meteo).toBeNull();
    });

    it('accepts the bounds 1965-01-01 and today', () => {
        expect(() => useCase.execute('1965-01-01')).not.toThrow();
        expect(() => useCase.execute('2026-12-10')).not.toThrow();
    });

    it.each(['1964-12-31', '2026-12-11'])('rejects out of range date %s', (date) => {
        expect(() => useCase.execute(date)).toThrow('Date out of range');
    });

    it.each(['2020-5-1', '20200501', '2020-02-30', '2020-13-01', '', null, undefined, 20200501])('rejects invalid date %p', (date) => {
        expect(() => useCase.execute(date)).toThrow('Invalid date');
    });
});
