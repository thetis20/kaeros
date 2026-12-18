const CreateStepUseCase = require('../CreateStepUseCase');
const UpdateStepUseCase = require('../UpdateStepUseCase');
const StepFactory = require('../../../entity/step/StepFactory');

const fakeMediaFiles = () => ({adopt: jest.fn(async (file, folder, baseName) => `/managed/${folder}/${baseName}`)});

function imageStep(extra = {}) {
    return StepFactory.fromData({id: 's1', name: 'Image', type: 'image', src: '/ext/a.png', time: '1min', ...extra});
}

function dubbingStep(extra = {}) {
    return StepFactory.fromData({
        id: 's1', name: 'Doublage', type: 'dubbing-video', src: '/ext/in.mp4', time: '1min',
        segments: [{startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 0, fadeOutMs: 0}],
        ...extra,
    });
}

describe('Step media adoption', () => {
    describe('CreateStepUseCase', () => {
        it('stores the adopted path of a media step', async () => {
            const repository = {create: jest.fn().mockResolvedValue(undefined)};
            const mediaFiles = fakeMediaFiles();

            const step = await new CreateStepUseCase(repository, null, mediaFiles).execute('w1', imageStep());

            expect(mediaFiles.adopt).toHaveBeenCalledWith('/ext/a.png', expect.stringContaining('w1'), 's1');
            expect(step.src).toMatch(/\/managed\/.*w1\/s1$/);
            expect(repository.create.mock.calls[0][1].src).toBe(step.src);
        });

        it('adopts the reveal image but never the cut', async () => {
            const repository = {create: jest.fn().mockResolvedValue(undefined)};
            const mediaFiles = fakeMediaFiles();

            const step = await new CreateStepUseCase(repository, null, mediaFiles)
                .execute('w1', dubbingStep({revealSrc: '/ext/reveal.png', cutSrc: '/cuts/s1-1.mp4'}));

            expect(step.revealSrc).toMatch(/s1-reveal$/);
            expect(step.cutSrc).toBe('/cuts/s1-1.mp4');
            expect(mediaFiles.adopt).toHaveBeenCalledTimes(2);
        });

        it('leaves non-media steps alone', async () => {
            const repository = {create: jest.fn().mockResolvedValue(undefined)};
            const mediaFiles = fakeMediaFiles();
            const step = StepFactory.fromData({id: 's2', name: 'Temps', type: 'time', impro: '1', minutes: '2'});

            await new CreateStepUseCase(repository, null, mediaFiles).execute('w1', step);

            expect(mediaFiles.adopt).not.toHaveBeenCalled();
        });

        it('keeps the source untouched without mediaFiles', async () => {
            const repository = {create: jest.fn().mockResolvedValue(undefined)};

            const step = await new CreateStepUseCase(repository).execute('w1', imageStep());

            expect(step.src).toBe('/ext/a.png');
        });
    });

    describe('UpdateStepUseCase', () => {
        it('adopts the new source and cleans the replaced one', async () => {
            const repository = {
                getByWorkflowId: async () => [{id: 's1', src: '/managed/old.png', revealSrc: null}],
                update: jest.fn().mockResolvedValue(undefined),
            };
            const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};

            await new UpdateStepUseCase(repository, fakeMediaFiles(), cleanup).execute('w1', 's1', imageStep());

            expect(repository.update.mock.calls[0][2].src).toMatch(/s1$/);
            expect(cleanup.execute).toHaveBeenCalledWith(['/managed/old.png']);
        });

        it('does not clean a source the dubbing step now plays as its cut', async () => {
            const repository = {
                getByWorkflowId: async () => [{id: 's1', src: '/managed/in.mp4'}],
                update: jest.fn().mockResolvedValue(undefined),
            };
            const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};
            const step = dubbingStep({src: '/managed/in.mp4', cutSrc: '/managed/in.mp4'});

            await new UpdateStepUseCase(repository, {adopt: async file => file}, cleanup).execute('w1', 's1', step);

            expect(cleanup.execute).not.toHaveBeenCalled();
        });

        it('cleans the old source when a dubbing step switches to its cut', async () => {
            const repository = {
                getByWorkflowId: async () => [{id: 's1', src: '/managed/in.mp4'}],
                update: jest.fn().mockResolvedValue(undefined),
            };
            const cleanup = {execute: jest.fn().mockResolvedValue(undefined)};
            const step = dubbingStep({src: '/cuts/s1-1.mp4', cutSrc: '/cuts/s1-1.mp4'});

            await new UpdateStepUseCase(repository, {adopt: async file => file}, cleanup).execute('w1', 's1', step);

            expect(cleanup.execute).toHaveBeenCalledWith(['/managed/in.mp4']);
        });

        it('behaves as before without mediaFiles and cleanup', async () => {
            const repository = {update: jest.fn().mockResolvedValue(undefined)};

            await new UpdateStepUseCase(repository).execute('w1', 's1', imageStep());

            expect(repository.update.mock.calls[0][2].src).toBe('/ext/a.png');
        });
    });
});
