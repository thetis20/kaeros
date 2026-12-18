const path = require('path');
const AdoptExternalMediaUseCase = require('../AdoptExternalMediaUseCase');

describe('AdoptExternalMediaUseCase', () => {
    let adopt;

    function build({tracks = [], steps = {}, themes = []} = {}) {
        adopt = jest.fn(async (file, folder, baseName) =>
            typeof file === 'string' && file.startsWith('/Users/') ? `/app/${folder}/${baseName}.x` : file);
        const repos = {
            track: {getAll: jest.fn().mockResolvedValue(tracks), update: jest.fn().mockResolvedValue()},
            workflow: {getAll: jest.fn().mockResolvedValue(Object.keys(steps).map((id) => ({id})))},
            step: {getByWorkflowId: jest.fn((id) => Promise.resolve(steps[id] || [])), update: jest.fn().mockResolvedValue()},
            theme: {getAll: jest.fn().mockResolvedValue(themes), update: jest.fn().mockResolvedValue()},
        };
        const useCase = new AdoptExternalMediaUseCase(repos.track, repos.workflow, repos.step, repos.theme, {adopt});
        return {useCase, repos};
    }

    it('copies track files and saves only the tracks that changed', async () => {
        const {useCase, repos} = build({tracks: [
            {id: 't1', src: '/Users/me/a.mp3', updatedAt: 'x'},
            {id: 't2', src: '/app/tracks/b.mp3'},
        ]});

        expect(await useCase.execute()).toBe(1);

        expect(repos.track.update).toHaveBeenCalledTimes(1);
        expect(repos.track.update).toHaveBeenCalledWith('t1', {id: 't1', src: '/app/tracks/t1.x', updatedAt: 'x'});
    });

    it('copies step src and revealSrc into the workflow folder but never cutSrc', async () => {
        const {useCase, repos} = build({steps: {w1: [
            {id: 's1', type: 'dubbing-video', src: '/Users/me/v.mp4', revealSrc: '/Users/me/r.png', cutSrc: '/Users/me/c.mp4'},
            {id: 's2', type: 'text', src: '/Users/me/ignored.png'},
        ]}});

        expect(await useCase.execute()).toBe(2);

        const folder = path.join('media', 'w1');
        expect(adopt).toHaveBeenCalledWith('/Users/me/v.mp4', folder, 's1');
        expect(adopt).toHaveBeenCalledWith('/Users/me/r.png', folder, 's1-reveal');
        expect(adopt).not.toHaveBeenCalledWith('/Users/me/c.mp4', expect.anything(), expect.anything());
        expect(adopt).not.toHaveBeenCalledWith('/Users/me/ignored.png', expect.anything(), expect.anything());
        expect(repos.step.update).toHaveBeenCalledTimes(1);
        expect(repos.step.update.mock.calls[0].slice(0, 2)).toEqual(['w1', 's1']);
        expect(repos.step.update.mock.calls[0][2].cutSrc).toBe('/Users/me/c.mp4');
    });

    it('copies theme backgrounds', async () => {
        const {useCase, repos} = build({themes: [{id: 'th', imageBackground: '/Users/me/i.png', dubbingBackground: null}]});

        expect(await useCase.execute()).toBe(1);

        expect(repos.theme.update).toHaveBeenCalledWith('th', {id: 'th', imageBackground: '/app/themes/th-imageBackground.x', dubbingBackground: null});
    });

    it('logs and skips an entity that fails, then goes on', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const {useCase, repos} = build({tracks: [
            {id: 't1', src: '/Users/me/a.mp3'},
            {id: 't2', src: '/Users/me/b.mp3'},
        ]});
        repos.track.update.mockRejectedValueOnce(new Error('boom'));

        await useCase.execute();

        expect(repos.track.update).toHaveBeenCalledTimes(2);
        expect(console.error).toHaveBeenCalled();
    });
});
