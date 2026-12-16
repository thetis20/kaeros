const ListHistoricalEntriesUseCase = require('../ListHistoricalEntriesUseCase.js');

const weather = (date, resume) => ({date, tmin: 1, tmax: 9, resume, precipitations: null});

describe('ListHistoricalEntriesUseCase', () => {
    const repository = {
        findAllWeather: () => [weather('1990-01-01', 'Ciel dégagé'), weather('1991-12-01', 'Pluie fine'), weather('1991-12-02', 'Neige et vent')],
        findNumerosUn: () => [
            {date: '1991-03-02', artiste: 'Céline Dion', titre: 'Where Does My Heart Beat Now'},
            {date: '1992-03-02', artiste: 'Queen', titre: 'Innuendo'},
        ],
    };
    const useCase = new ListHistoricalEntriesUseCase(repository);

    it('lists weather, most recent first, with the years of the whole dataset', () => {
        const result = useCase.execute({category: 'meteo'});
        expect(result.items.map((e) => e.date)).toEqual(['1991-12-02', '1991-12-01', '1990-01-01']);
        expect(result).toMatchObject({total: 3, page: 1, pageSize: 50, years: [1991, 1990]});
        expect(result.items[0]).toEqual({date: '1991-12-02', tmin: 1, tmax: 9, resume: 'Neige et vent', precipitations: null});
    });

    it('filters by year and searches without accents', () => {
        expect(useCase.execute({category: 'meteo', year: 1991}).total).toBe(2);
        expect(useCase.execute({category: 'meteo', query: 'degage'}).items.map((e) => e.date)).toEqual(['1990-01-01']);
        expect(useCase.execute({category: 'meteo', query: 'vent', year: 1990}).total).toBe(0);
    });

    it('lists hits and searches artist and title', () => {
        const result = useCase.execute({category: 'hits', query: 'celine'});
        expect(result.items).toEqual([{date: '1991-03-02', artiste: 'Céline Dion', titre: 'Where Does My Heart Beat Now'}]);
        expect(useCase.execute({category: 'hits'}).items[0].artiste).toBe('Queen');
    });

    it('clamps the page and rejects unknown categories', () => {
        expect(useCase.execute({category: 'hits', page: 12}).page).toBe(1);
        expect(() => useCase.execute({category: 'films'})).toThrow('Invalid category');
        expect(() => useCase.execute()).toThrow('Invalid category');
    });
});
