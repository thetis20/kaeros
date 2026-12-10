const GetHistoricalDayUseCase = require('../GetHistoricalDayUseCase.js');

describe('GetHistoricalDayUseCase', () => {
    let repository;
    let useCase;

    beforeEach(() => {
        repository = {
            findWeather: jest.fn().mockReturnValue(null),
            findEvents: jest.fn((date) => [{score: 5, texte: `evt ${date}`}]),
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
