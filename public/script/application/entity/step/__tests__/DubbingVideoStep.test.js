const DubbingVideoStep = require('../DubbingVideoStep');

describe('DubbingVideoStep entity', () => {
    it('assigns id, name, src, description, time, segments, cutSrc, createdAt and updatedAt from the constructor', () => {
        const createdAt = new Date('2024-01-01T00:00:00.000Z');
        const updatedAt = new Date('2024-01-02T00:00:00.000Z');
        const segments = [{startOffsetMs: 250, endOffsetMs: 5000, fadeInMs: 1500, fadeOutMs: 2000}];
        const step = new DubbingVideoStep('s1', 'Step One', '/tmp/video.mp4', 'A description', '2min', segments, '/tmp/cut.mp4', '/tmp/reveal.png', 60, createdAt, updatedAt);

        expect(step.id).toBe('s1');
        expect(step.name).toBe('Step One');
        expect(step.type).toBe('dubbing-video');
        expect(step.src).toBe('/tmp/video.mp4');
        expect(step.description).toBe('A description');
        expect(step.time).toBe('2min');
        expect(step.segments).toBe(segments);
        expect(step.cutSrc).toBe('/tmp/cut.mp4');
        expect(step.revealSrc).toBe('/tmp/reveal.png');
        expect(step.revealScale).toBe(60);
        expect(step.createdAt).toBe(createdAt);
        expect(step.updatedAt).toBe(updatedAt);
    });

    it('defaults segments to an empty list and cutSrc to null when omitted', () => {
        const step = new DubbingVideoStep('s1', 'Step One', '/tmp/video.mp4', 'A description', '2min');

        expect(step.segments).toEqual([]);
        expect(step.cutSrc).toBeNull();
        expect(step.revealSrc).toBeNull();
        expect(step.revealScale).toBe(80);
        expect(step.createdAt).toBeInstanceOf(Date);
        expect(step.updatedAt).toBeInstanceOf(Date);
    });
});
