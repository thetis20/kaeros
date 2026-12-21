const GetDubbingVideoInfoUseCase = require('../GetDubbingVideoInfoUseCase');

describe('GetDubbingVideoInfoUseCase', () => {
    let videoProbe;
    let useCase;

    beforeEach(() => {
        videoProbe = {probe: jest.fn(async () => ({fps: 29.97, durationMs: 1000}))};
        useCase = new GetDubbingVideoInfoUseCase(videoProbe);
    });

    it.each([
        ['an empty src', {src: ''}],
        ['a missing src', {}],
        ['a non-string src', {src: 3}],
    ])('rejects %s', async (label, payload) => {
        await expect(useCase.execute(payload)).rejects.toThrow('Invalid dubbing source');
        expect(videoProbe.probe).not.toHaveBeenCalled();
    });

    it('returns the fps read by the probe', async () => {
        await expect(useCase.execute({src: '/in.mp4'})).resolves.toEqual({fps: 29.97});
        expect(videoProbe.probe).toHaveBeenCalledWith('/in.mp4');
    });

    it('returns a null fps when the probe cannot read it', async () => {
        videoProbe.probe.mockResolvedValue({fps: null, durationMs: null});
        await expect(useCase.execute({src: '/in.mp4'})).resolves.toEqual({fps: null});
    });
});
