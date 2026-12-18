const CreateStepUseCase = require('../CreateStepUseCase');
const StepFactory = require('../../../entity/step/StepFactory');

describe('CreateStepUseCase dubbing cut cleanup', () => {
    let repository;
    let storage;

    beforeEach(() => {
        repository = {create: jest.fn().mockResolvedValue(undefined)};
        storage = {removeStale: jest.fn().mockResolvedValue(undefined)};
    });

    function dubbingStep(cutSrc) {
        return StepFactory.fromData({
            id: 's1', name: 'Doublage', type: 'dubbing-video', src: '/in.mp4', time: '1min',
            segments: [{startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 0, fadeOutMs: 0}],
            cutSrc,
        });
    }

    it('removes the stale cuts of a saved dubbing step, keeping its own', async () => {
        await new CreateStepUseCase(repository, storage).execute('w1', dubbingStep('/cuts/s1-2.mp4'));

        expect(repository.create).toHaveBeenCalled();
        expect(storage.removeStale).toHaveBeenCalledWith('s1', '/cuts/s1-2.mp4');
    });

    it('still saves the step when the cleanup fails', async () => {
        storage.removeStale.mockRejectedValue(new Error('EACCES'));
        jest.spyOn(console, 'error').mockImplementation(() => {});

        await expect(new CreateStepUseCase(repository, storage).execute('w1', dubbingStep(null))).resolves.toBeDefined();
        expect(repository.create).toHaveBeenCalled();
    });

    it('leaves other step types alone', async () => {
        const step = StepFactory.fromData({id: 's2', name: 'Temps', type: 'time', impro: '1', minutes: '2'});

        await new CreateStepUseCase(repository, storage).execute('w1', step);

        expect(storage.removeStale).not.toHaveBeenCalled();
    });
});
