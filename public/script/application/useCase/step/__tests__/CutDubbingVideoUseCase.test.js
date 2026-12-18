const path = require('path');
const CutDubbingVideoUseCase = require('../CutDubbingVideoUseCase');

describe('CutDubbingVideoUseCase', () => {
    const segment = {startOffsetMs: 1000, endOffsetMs: 5000, fadeInMs: 500, fadeOutMs: 500};
    let cutter;
    let useCase;

    beforeEach(() => {
        cutter = {cut: jest.fn().mockResolvedValue(undefined)};
        useCase = new CutDubbingVideoUseCase(cutter, '/data/cuts', () => 1234);
    });

    it('cuts into <outputDir>/<stepId>-<timestamp>.mp4 and returns that path', async () => {
        const result = await useCase.execute({src: '/in.mp4', stepId: 's1', segments: [segment]});

        const expected = path.join('/data/cuts', 's1-1234.mp4');
        expect(result).toBe(expected);
        expect(cutter.cut).toHaveBeenCalledWith('/in.mp4', [segment], expected);
    });

    it('propagates a cutter failure', async () => {
        cutter.cut.mockRejectedValue(new Error('ffmpeg exited with code 1'));

        await expect(useCase.execute({src: '/in.mp4', stepId: 's1', segments: [segment]})).rejects.toThrow('ffmpeg exited with code 1');
    });

    it.each([
        ['an empty src', {src: '', stepId: 's1', segments: [segment]}, 'Invalid dubbing source'],
        ['a missing step id', {src: '/in.mp4', stepId: '', segments: [segment]}, 'Invalid dubbing step id'],
        ['no segment', {src: '/in.mp4', stepId: 's1', segments: []}, 'At least one segment'],
        ['a negative start', {src: '/in.mp4', stepId: 's1', segments: [{...segment, startOffsetMs: -1}]}, 'Segment 1: invalid start'],
        ['a non-integer start', {src: '/in.mp4', stepId: 's1', segments: [{...segment, startOffsetMs: 1.5}]}, 'Segment 1: invalid start'],
        ['an end equal to start', {src: '/in.mp4', stepId: 's1', segments: [{...segment, endOffsetMs: 1000}]}, 'Segment 1: invalid end'],
        ['a null end', {src: '/in.mp4', stepId: 's1', segments: [segment, {...segment, endOffsetMs: null}]}, 'Segment 2: invalid end'],
        ['a negative fade in', {src: '/in.mp4', stepId: 's1', segments: [{...segment, fadeInMs: -1}]}, 'Segment 1: invalid fade in'],
        ['a negative fade out', {src: '/in.mp4', stepId: 's1', segments: [{...segment, fadeOutMs: -1}]}, 'Segment 1: invalid fade out'],
        ['fades longer than the segment', {src: '/in.mp4', stepId: 's1', segments: [{...segment, fadeInMs: 2500, fadeOutMs: 2000}]}, 'fades longer'],
    ])('rejects %s', async (label, payload, message) => {
        await expect(useCase.execute(payload)).rejects.toThrow(message);
        expect(cutter.cut).not.toHaveBeenCalled();
    });
});
