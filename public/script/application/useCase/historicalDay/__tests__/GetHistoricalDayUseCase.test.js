const GetHistoricalDayUseCase = require('../GetHistoricalDayUseCase.js');

describe('GetHistoricalDayUseCase', () => {
    let repository;
    let useCase;

    beforeEach(() => {
        repository = {
            findWeather: jest.fn().mockReturnValue(null),
            findEvents: jest.fn((date) => [{score: 5, texte: `evt ${date}`}]),
            findFilms: jest.fn().mockReturnValue([]),
            findNumerosUn: jest.fn().mockReturnValue([]),
        };
        useCase = new GetHistoricalDayUseCase(repository, () => new Date(2026, 11, 10));
    });

    it('returns weather and events for the day and the 3 previous days', () => {
        repository.findWeather.mockReturnValue({tmin: 1, tmax: 5, resume: 'Pluie'});

        const result = useCase.execute('2020-05-10');

        expect(result.date).toBe('2020-05-10');
        expect(result.meteo).toEqual({tmin: 1, tmax: 5, resume: 'Pluie'});
        expect(repository.findWeather).toHaveBeenCalledWith('2020-05-10');
        expect(result.jours.map(({date, offset}) => [date, offset])).toEqual([
            ['2020-05-10', 0], ['2020-05-09', 1], ['2020-05-08', 2], ['2020-05-07', 3],
        ]);
        expect(result.jours[1].evenements).toEqual([{score: 5, texte: 'evt 2020-05-09'}]);
    });

    it('crosses month and year boundaries', () => {
        const result = useCase.execute('1970-01-02');

        expect(result.jours.map((j) => j.date)).toEqual(['1970-01-02', '1970-01-01', '1969-12-31', '1969-12-30']);
    });

    it('crosses a leap day', () => {
        const result = useCase.execute('2024-03-01');

        expect(result.jours.map((j) => j.date)).toEqual(['2024-03-01', '2024-02-29', '2024-02-28', '2024-02-27']);
    });

    it('honors daysBefore', () => {
        expect(useCase.execute('2020-05-10', 1).jours).toHaveLength(2);
        expect(useCase.execute('2020-05-10', 0).jours).toHaveLength(1);
    });

    it('returns an empty cinema list when there are no films', () => {
        expect(useCase.execute('2020-05-10').cinema).toEqual([]);
    });

    it('collects films over 7 days across a month boundary, sorted by date desc then score desc', () => {
        const film = (score, titre, realisateurs) => ({score, titre, realisateurs});
        const films = {
            '1977-11-02': [film(3, 'C', 'RC'), film(9, 'A', '')],
            '1977-10-27': [film(5, 'Z', 'RZ')],
            '1977-10-31': [film(1, 'M', 'RM')],
            '1977-10-26': [film(9, 'Hors fenetre', 'X')],
        };

        repository.findFilms.mockImplementation((date) => films[date] ?? []);

        const result = useCase.execute('1977-11-02');

        expect(repository.findFilms.mock.calls.map(([d]) => d).sort()).toEqual([
            '1977-10-27', '1977-10-28', '1977-10-29', '1977-10-30', '1977-10-31', '1977-11-01', '1977-11-02',
        ]);
        expect(result.cinema).toEqual([
            {date: '1977-11-02', titre: 'A', realisateurs: '', score: 9},
            {date: '1977-11-02', titre: 'C', realisateurs: 'RC', score: 3},
            {date: '1977-10-31', titre: 'M', realisateurs: 'RM', score: 1},
            {date: '1977-10-27', titre: 'Z', realisateurs: 'RZ', score: 5},
        ]);
    });

    it('honors filmDays', () => {
        useCase.execute('2020-05-10', 3, 2);

        expect(repository.findFilms.mock.calls.map(([d]) => d)).toEqual(['2020-05-10', '2020-05-09']);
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
