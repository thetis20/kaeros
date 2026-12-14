const ListThemeUseCase = require('../ListThemeUseCase');
const SaveThemeUseCase = require('../SaveThemeUseCase');
const DeleteThemeUseCase = require('../DeleteThemeUseCase');
const GetThemeUseCase = require('../GetThemeUseCase');
const Theme = require('../../../entity/Theme');

function fakeRepository(initial = []) {
    const themes = [...initial];
    return {
        themes,
        getAll: jest.fn(async () => themes),
        getById: jest.fn(async (id) => themes.find(t => t.id === id) || null),
        create: jest.fn(async (t) => { themes.push(t) }),
        update: jest.fn(async (id, t) => { themes.splice(themes.findIndex(x => x.id === id), 1, t) }),
        delete: jest.fn(async (id) => { themes.splice(themes.findIndex(x => x.id === id), 1) }),
    };
}

describe('ListThemeUseCase', () => {
    it('reconstructs Theme entities', async () => {
        const createdAt = new Date('2024-01-01T00:00:00.000Z');
        const repository = fakeRepository([{id: 't1', name: 'Noel', imageBackground: '/a.png', dubbingBackground: null, createdAt, updatedAt: createdAt}]);

        const themes = await new ListThemeUseCase(repository).execute();

        expect(themes[0]).toBeInstanceOf(Theme);
        expect(themes[0]).toEqual(new Theme('t1', 'Noel', '/a.png', null, createdAt, createdAt));
    });
});

describe('GetThemeUseCase', () => {
    it('returns the theme for a known id', async () => {
        const useCase = new GetThemeUseCase(fakeRepository([{id: 't1', name: 'Noel'}]));

        expect((await useCase.execute('t1')).name).toBe('Noel');
    });

    it('returns null for an unknown, null or undefined id', async () => {
        const repository = fakeRepository();
        const useCase = new GetThemeUseCase(repository);

        expect(await useCase.execute('nope')).toBeNull();
        expect(await useCase.execute(null)).toBeNull();
        expect(await useCase.execute(undefined)).toBeNull();
        expect(repository.getById).toHaveBeenCalledTimes(1);
    });
});

describe('SaveThemeUseCase', () => {
    it('rejects an empty name', async () => {
        const repository = fakeRepository();

        await expect(new SaveThemeUseCase(repository).execute({name: '   '})).rejects.toThrow();
        expect(repository.create).not.toHaveBeenCalled();
    });

    it('creates a theme when the id is unknown', async () => {
        const repository = fakeRepository();

        const theme = await new SaveThemeUseCase(repository).execute({name: ' Noel ', imageBackground: '/a.png'});

        expect(theme.id).toBeTruthy();
        expect(theme.name).toBe('Noel');
        expect(repository.create).toHaveBeenCalledWith(theme);
        expect(theme.dubbingBackground).toBeNull();
    });

    it('updates an existing theme and refreshes updatedAt', async () => {
        const createdAt = new Date('2024-01-01T00:00:00.000Z');
        const repository = fakeRepository([{id: 't1', name: 'Noel', imageBackground: '/a.png', dubbingBackground: null, createdAt, updatedAt: createdAt}]);

        const theme = await new SaveThemeUseCase(repository).execute({id: 't1', name: 'Noel 2', imageBackground: null, dubbingBackground: '/d.png'});

        expect(repository.create).not.toHaveBeenCalled();
        expect(repository.update).toHaveBeenCalledWith('t1', theme);
        expect(theme.name).toBe('Noel 2');
        expect(theme.imageBackground).toBeNull();
        expect(theme.dubbingBackground).toBe('/d.png');
        expect(theme.createdAt).toBe(createdAt);
        expect(theme.updatedAt.getTime()).toBeGreaterThan(createdAt.getTime());
    });
});

describe('DeleteThemeUseCase', () => {
    it('deletes through the repository', async () => {
        const repository = fakeRepository([{id: 't1', name: 'Noel'}]);

        await new DeleteThemeUseCase(repository).execute('t1');

        expect(repository.delete).toHaveBeenCalledWith('t1');
    });
});
