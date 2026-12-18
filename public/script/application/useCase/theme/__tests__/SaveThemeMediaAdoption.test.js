const SaveThemeUseCase = require('../SaveThemeUseCase');

const fakeMediaFiles = () => ({adopt: jest.fn(async (file, folder, baseName) => file ? `/managed/${folder}/${baseName}` : file)});

function fakeRepository(initial = []) {
    const themes = [...initial];
    return {
        themes,
        getById: jest.fn(async id => themes.find(t => t.id === id) || null),
        create: jest.fn(async t => { themes.push(t); }),
        update: jest.fn(async (id, t) => { themes.splice(themes.findIndex(x => x.id === id), 1, t); }),
    };
}

describe('SaveThemeUseCase media adoption', () => {
    it('stores adopted backgrounds on creation', async () => {
        const repository = fakeRepository();
        const mediaFiles = fakeMediaFiles();

        const theme = await new SaveThemeUseCase(repository, null, mediaFiles)
            .execute({name: 'Noel', imageBackground: '/ext/a.png', dubbingBackground: '/ext/b.png'});

        expect(theme.imageBackground).toBe(`/managed/themes/${theme.id}-imageBackground`);
        expect(theme.dubbingBackground).toBe(`/managed/themes/${theme.id}-dubbingBackground`);
        expect(repository.create).toHaveBeenCalledWith(theme);
    });

    it('cleans the previous managed file once replaced by an adopted one', async () => {
        const repository = fakeRepository([{id: 't1', name: 'Noel', imageBackground: '/managed/themes/old.png', dubbingBackground: null}]);
        const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};

        const theme = await new SaveThemeUseCase(repository, cleanup, fakeMediaFiles())
            .execute({id: 't1', name: 'Noel', imageBackground: '/ext/new.png', dubbingBackground: null});

        expect(theme.imageBackground).toBe('/managed/themes/t1-imageBackground');
        expect(cleanup.execute).toHaveBeenCalledWith(['/managed/themes/old.png']);
    });

    it('leaves paths untouched without mediaFiles', async () => {
        const theme = await new SaveThemeUseCase(fakeRepository()).execute({name: 'Noel', imageBackground: '/ext/a.png'});

        expect(theme.imageBackground).toBe('/ext/a.png');
    });
});
