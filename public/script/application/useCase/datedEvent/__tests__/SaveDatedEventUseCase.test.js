const SaveDatedEventUseCase = require('../SaveDatedEventUseCase.js');
const DeleteDatedEventUseCase = require('../DeleteDatedEventUseCase.js');
const {makeRepository, event} = require('./helpers.js');

describe('SaveDatedEventUseCase', () => {
    let repository;
    let useCase;

    beforeEach(() => {
        repository = makeRepository();
        useCase = new SaveDatedEventUseCase(repository);
    });

    it('creates an event with an id and resolves the default display window', () => {
        const saved = useCase.execute({titre: '  Concert  ', debut: '2024-07-01', fin: '', afficherDu: '', afficherAu: null});
        expect(saved).toEqual({
            id: expect.any(String), titre: 'Concert', description: '', debut: '2024-07-01', heureDebut: null,
            fin: null, heureFin: null, afficherDu: '2024-07-01', afficherAu: '2024-07-01', tags: [], score: 0,
        });
        expect(repository.getAll()).toEqual([saved]);
    });

    it('defaults the window to the whole period when fin is given', () => {
        const saved = useCase.execute({titre: 'JO', debut: '2024-07-26', heureDebut: '20:00', fin: '2024-08-11', heureFin: '23:59'});
        expect(saved.afficherDu).toBe('2024-07-26');
        expect(saved.afficherAu).toBe('2024-08-11');
    });

    it('trims tags, drops blanks and dedupes ignoring case', () => {
        const saved = useCase.execute({titre: 'X', debut: '2024-07-01', tags: [' Sport ', 'sport', '', 'Politique', 'Sport']});
        expect(saved.tags).toEqual(['Sport', 'Politique']);
    });

    it.each([
        ['missing titre', {debut: '2024-07-01'}],
        ['blank titre', {titre: '  ', debut: '2024-07-01'}],
        ['missing debut', {titre: 'X'}],
        ['impossible date', {titre: 'X', debut: '2024-02-31'}],
        ['malformed date', {titre: 'X', debut: '01/07/2024'}],
        ['impossible hour', {titre: 'X', debut: '2024-07-01', heureDebut: '25:00'}],
        ['impossible minute', {titre: 'X', debut: '2024-07-01', heureDebut: '12:60'}],
        ['fin before debut', {titre: 'X', debut: '2024-07-02', fin: '2024-07-01'}],
        ['heureFin without fin', {titre: 'X', debut: '2024-07-02', heureFin: '10:00'}],
        ['heureFin before heureDebut on one day', {titre: 'X', debut: '2024-07-02', fin: '2024-07-02', heureDebut: '10:00', heureFin: '09:00'}],
        ['window starting after debut', {titre: 'X', debut: '2024-07-02', afficherDu: '2024-07-03'}],
        ['window ending before fin', {titre: 'X', debut: '2024-07-02', fin: '2024-07-10', afficherAu: '2024-07-09'}],
        ['non-array tags', {titre: 'X', debut: '2024-07-02', tags: 'Sport'}],
        ['non numeric score', {titre: 'X', debut: '2024-07-02', score: 'high'}],
    ])('rejects %s', (name, input) => {
        expect(() => useCase.execute(input)).toThrow();
        expect(repository.saveAll).not.toHaveBeenCalled();
    });

    it('updates an existing event and keeps its score when none is sent', () => {
        repository = makeRepository([event({id: 'a', score: 6.5}), event({id: 'b', titre: 'Autre'})]);
        useCase = new SaveDatedEventUseCase(repository);
        const saved = useCase.execute({id: 'a', titre: 'Nouveau', debut: '2024-07-26'});
        expect(saved.score).toBe(6.5);
        expect(repository.getAll().map((e) => [e.id, e.titre])).toEqual([['a', 'Nouveau'], ['b', 'Autre']]);
        expect(useCase.execute({id: 'a', titre: 'Nouveau', debut: '2024-07-26', score: 2}).score).toBe(2);
    });

    it('rejects the update of an unknown id', () => {
        expect(() => useCase.execute({id: 'nope', titre: 'X', debut: '2024-07-01'})).toThrow('not found');
    });

    it('lets the write error of an unreadable store surface', () => {
        repository.saveAll.mockImplementation(() => {
            throw new Error('unreadable');
        });
        expect(() => useCase.execute({titre: 'X', debut: '2024-07-01'})).toThrow('unreadable');
    });
});

describe('DeleteDatedEventUseCase', () => {
    it('removes the event and returns true', () => {
        const repository = makeRepository([event({id: 'a'}), event({id: 'b'})]);
        expect(new DeleteDatedEventUseCase(repository).execute('a')).toBe(true);
        expect(repository.getAll().map((e) => e.id)).toEqual(['b']);
    });

    it('rejects an unknown id', () => {
        expect(() => new DeleteDatedEventUseCase(makeRepository()).execute('x')).toThrow('not found');
    });
});
