const SweepWorkflowMediaUseCase = require('../SweepWorkflowMediaUseCase');

describe('SweepWorkflowMediaUseCase', () => {
    it('keeps every file referenced by the workflow steps and by any theme', async () => {
        const stepRepository = {getByWorkflowId: jest.fn().mockResolvedValue([
            {id: 's1', name: 'Doublage', type: 'dubbing-video', src: '/m/w1/src.mp4', revealSrc: '/m/w1/reveal.png', cutSrc: '/m/w1/cut.mp4'},
            {id: 's2', name: 'Image', type: 'image', src: '/m/w1/img.png'},
            {id: 's3', name: 'Temps', type: 'time'},
        ])};
        const themeRepository = {getAll: jest.fn().mockResolvedValue([
            {id: 't1', imageBackground: '/m/w1/bg.png', dubbingBackground: null},
        ])};
        const storage = {sweep: jest.fn().mockResolvedValue(undefined)};

        await new SweepWorkflowMediaUseCase(stepRepository, themeRepository, storage).execute('w1');

        expect(stepRepository.getByWorkflowId).toHaveBeenCalledWith('w1');
        const [workflowId, keep] = storage.sweep.mock.calls[0];
        expect(workflowId).toBe('w1');
        expect(keep).toEqual(expect.arrayContaining([
            '/m/w1/src.mp4', '/m/w1/reveal.png', '/m/w1/cut.mp4', '/m/w1/img.png', '/m/w1/bg.png',
        ]));
    });
});
