const RemoveUnusedMediaUseCase = require('../RemoveUnusedMediaUseCase');
const DeleteThemeUseCase = require('../../theme/DeleteThemeUseCase');
const SaveThemeUseCase = require('../../theme/SaveThemeUseCase');

describe('RemoveUnusedMediaUseCase', () => {
    let files;

    function build({themes = [], steps = {}, tracks = []} = {}) {
        files = {
            isManaged: jest.fn((file) => typeof file === 'string' && file.startsWith('/app/')),
            remove: jest.fn().mockResolvedValue(undefined),
        };
        return new RemoveUnusedMediaUseCase(
            {getAll: jest.fn().mockResolvedValue(themes)},
            {getAll: jest.fn().mockResolvedValue(Object.keys(steps).map((id) => ({id})))},
            {getByWorkflowId: jest.fn((id) => Promise.resolve(steps[id] || []))},
            {getAll: jest.fn().mockResolvedValue(tracks)},
            files
        );
    }

    it('removes an unused image the app copied', async () => {
        await build().execute(['/app/themes/bg.png', null]);

        expect(files.remove).toHaveBeenCalledWith('/app/themes/bg.png');
    });

    it('never touches a file outside the app folders', async () => {
        await build().execute(['/Users/me/Pictures/bg.png']);

        expect(files.remove).not.toHaveBeenCalled();
    });

    it('keeps a file a track still uses', async () => {
        const useCase = build({tracks: [{id: 't1', src: '/app/tracks/t1.mp3'}]});

        await useCase.execute(['/app/tracks/t1.mp3', '/app/tracks/t2.mp3']);

        expect(files.remove.mock.calls).toEqual([['/app/tracks/t2.mp3']]);
    });

    it('keeps an image another theme or a step still uses', async () => {
        const useCase = build({
            themes: [{id: 't2', imageBackground: '/app/media/w1/bg.png', dubbingBackground: null}],
            steps: {w1: [{id: 's1', name: 'Image', type: 'image', src: '/app/media/w1/shared.png'}]},
        });

        await useCase.execute(['/app/media/w1/bg.png', '/app/media/w1/shared.png', '/app/media/w1/gone.png']);

        expect(files.remove.mock.calls).toEqual([['/app/media/w1/gone.png']]);
    });
});

describe('theme use cases call the media cleanup', () => {
    it('cleans the images of a deleted theme after deleting it', async () => {
        const repository = {
            getById: jest.fn().mockResolvedValue({id: 't1', imageBackground: '/app/themes/a.png', dubbingBackground: '/app/themes/b.png'}),
            delete: jest.fn().mockResolvedValue(undefined),
        };
        const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};

        await new DeleteThemeUseCase(repository, cleanup).execute('t1');

        expect(repository.delete).toHaveBeenCalledWith('t1');
        expect(cleanup.execute).toHaveBeenCalledWith(['/app/themes/a.png', '/app/themes/b.png']);
    });

    it('cleans only the images a saved theme replaced', async () => {
        const repository = {
            getById: jest.fn().mockResolvedValue({id: 't1', name: 'Noel', imageBackground: '/app/themes/old.png', dubbingBackground: '/app/themes/keep.png', createdAt: new Date()}),
            update: jest.fn().mockResolvedValue(undefined),
        };
        const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};

        await new SaveThemeUseCase(repository, cleanup).execute({id: 't1', name: 'Noel', imageBackground: '/Users/me/new.png', dubbingBackground: '/app/themes/keep.png'});

        expect(cleanup.execute).toHaveBeenCalledWith(['/app/themes/old.png']);
    });

    it('still deletes the theme when the cleanup fails', async () => {
        const repository = {
            getById: jest.fn().mockResolvedValue({id: 't1', imageBackground: '/app/themes/a.png', dubbingBackground: null}),
            delete: jest.fn().mockResolvedValue(undefined),
        };
        jest.spyOn(console, 'error').mockImplementation(() => {});

        await expect(new DeleteThemeUseCase(repository, {execute: jest.fn().mockRejectedValue(new Error('EACCES'))}).execute('t1')).resolves.toBeUndefined();
        expect(repository.delete).toHaveBeenCalledWith('t1');
    });
});
