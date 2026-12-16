const ListDatedEventsUseCase = require('../ListDatedEventsUseCase.js');
const {makeRepository, event} = require('./helpers.js');

const many = (count) => Array.from({length: count}, (_, i) => event({
    id: `e${i}`, titre: `Événement ${i}`, debut: `2000-01-${String((i % 28) + 1).padStart(2, '0')}`, tags: i % 2 ? ['Sport'] : [],
}));

describe('ListDatedEventsUseCase', () => {
    it('orders by debut descending and paginates by 50, clamping the page', () => {
        const useCase = new ListDatedEventsUseCase(makeRepository(many(120)));
        const first = useCase.execute();
        expect(first).toMatchObject({total: 120, page: 1, pageSize: 50});
        expect(first.items).toHaveLength(50);
        expect(first.items[0].debut >= first.items[49].debut).toBe(true);
        expect(useCase.execute({page: 3}).items).toHaveLength(20);
        expect(useCase.execute({page: 99}).page).toBe(3);
        expect(useCase.execute({page: 0}).page).toBe(1);
        expect(useCase.execute({page: 'abc'}).page).toBe(1);
    });

    it('searches without case or accents, all words required', () => {
        const events = [event({id: 'a', titre: 'Élection présidentielle'}), event({id: 'b', titre: 'Coupe du monde'})];
        const useCase = new ListDatedEventsUseCase(makeRepository(events));
        expect(useCase.execute({query: 'ELECTION presidentielle'}).items.map((e) => e.id)).toEqual(['a']);
        expect(useCase.execute({query: 'election monde'}).total).toBe(0);
    });

    it('filters by tag and by year overlap, while years and tags cover the whole dataset', () => {
        const events = [
            event({id: 'a', debut: '1999-12-30', fin: '2001-02-01', afficherDu: '1999-12-30', afficherAu: '2001-02-01', tags: ['Sport']}),
            event({id: 'b', debut: '2000-06-01', afficherDu: '2000-06-01', afficherAu: '2000-06-01', tags: ['Politique']}),
            event({id: 'c', debut: '2005-06-01', afficherDu: '2005-06-01', afficherAu: '2005-06-01'}),
        ];
        const useCase = new ListDatedEventsUseCase(makeRepository(events));
        expect(useCase.execute({year: 2000}).items.map((e) => e.id).sort()).toEqual(['a', 'b']);
        expect(useCase.execute({tag: 'Sport'}).items.map((e) => e.id)).toEqual(['a']);
        const filtered = useCase.execute({tag: 'Politique', year: 2000});
        expect(filtered.items.map((e) => e.id)).toEqual(['b']);
        expect(filtered.years).toEqual([2005, 2001, 2000, 1999]);
        expect(filtered.tags).toEqual(['Politique', 'Sport']);
    });

    it('reflects changes made after the first call', () => {
        const repository = makeRepository([event({id: 'a'})]);
        const useCase = new ListDatedEventsUseCase(repository);
        expect(useCase.execute().total).toBe(1);
        repository.saveAll([event({id: 'a'}), event({id: 'b'})]);
        expect(useCase.execute().total).toBe(2);
    });
});
