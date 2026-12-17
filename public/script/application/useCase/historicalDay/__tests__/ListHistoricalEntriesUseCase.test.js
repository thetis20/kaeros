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
        expect(result.items).toEqual([{date: '1991-03-02', fin: '1991-03-02', artiste: 'Céline Dion', titre: 'Where Does My Heart Beat Now', semaines: 1, trackId: null}]);
        expect(useCase.execute({category: 'hits'}).items[0].artiste).toBe('Queen');
    });

    describe('hits as runs', () => {
        const hits = [
            {date: '1990-12-15', artiste: 'Queen', titre: 'Innuendo'},
            {date: '1990-12-22', artiste: 'Queen', titre: 'Innuendo'},
            {date: '1991-01-05', artiste: 'Queen', titre: 'Innuendo'},
            {date: '1991-01-12', artiste: 'Céline Dion', titre: 'Pour que tu m\'aimes encore'},
            {date: '1991-01-19', artiste: 'Queen', titre: 'Innuendo'},
        ];
        const runs = new ListHistoricalEntriesUseCase({findNumerosUn: () => hits});

        it('lists one item per run, newest first, without the dates', () => {
            const result = runs.execute({category: 'hits'});
            expect(result.total).toBe(3);
            expect(result.items).toEqual([
                {date: '1991-01-19', fin: '1991-01-19', artiste: 'Queen', titre: 'Innuendo', semaines: 1, trackId: null},
                {date: '1991-01-12', fin: '1991-01-12', artiste: 'Céline Dion', titre: 'Pour que tu m\'aimes encore', semaines: 1, trackId: null},
                {date: '1990-12-15', fin: '1991-01-05', artiste: 'Queen', titre: 'Innuendo', semaines: 3, trackId: null},
            ]);
        });

        it('exposes the track link of a run', () => {
            const linked = new ListHistoricalEntriesUseCase({findNumerosUn: () => [
                {date: '1990-12-15', artiste: 'Queen', titre: 'Innuendo'},
                {date: '1990-12-22', artiste: 'Queen', titre: 'Innuendo', trackId: 'track-1'},
            ]});

            expect(linked.execute({category: 'hits'}).items).toEqual([
                {date: '1990-12-15', fin: '1990-12-22', artiste: 'Queen', titre: 'Innuendo', semaines: 2, trackId: 'track-1'},
            ]);
        });

        it('keeps a run spanning two years under both years', () => {
            expect(runs.execute({category: 'hits', year: 1990}).items.map((e) => e.date)).toEqual(['1990-12-15']);
            expect(runs.execute({category: 'hits', year: 1991}).items.map((e) => e.date)).toEqual(['1991-01-19', '1991-01-12', '1990-12-15']);
            expect(runs.execute({category: 'hits'}).years).toEqual([1991, 1990]);
        });

        it('finds a run by the date of any of its weeks', () => {
            expect(runs.execute({category: 'hits', query: '1990-12-22'}).items.map((e) => e.date)).toEqual(['1990-12-15']);
        });

        it('caches on the array returned by the repository', () => {
            const spy = jest.fn(() => hits);
            const cached = new ListHistoricalEntriesUseCase({findNumerosUn: spy});
            const first = cached.execute({category: 'hits'}).items[0];
            expect(cached.execute({category: 'hits'}).items[0]).toBe(first);
            expect(cached.indexed.get(hits)).toBeDefined();
        });
    });

    it('clamps the page and rejects unknown categories', () => {
        expect(useCase.execute({category: 'hits', page: 12}).page).toBe(1);
        expect(() => useCase.execute({category: 'films'})).toThrow('Invalid category');
        expect(() => useCase.execute()).toThrow('Invalid category');
    });
});
