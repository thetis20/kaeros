const DubbingVideoTrack = require('../DubbingVideoTrack');
const DubbingVideoStep = require('../../step/DubbingVideoStep');

describe('DubbingVideoTrack', () => {
    const segments = [{startOffsetMs: 2000, endOffsetMs: 9000, fadeInMs: 300, fadeOutMs: 400}];

    it('plays the cut file without offsets or fades when the step has one', () => {
        const step = new DubbingVideoStep('s1', 'Step', '/tmp/src.mp4', 'd', '1min', segments, '/tmp/cut.mp4');
        const track = new DubbingVideoTrack(step);

        expect(track.src).toBe('/tmp/cut.mp4');
        expect(track.startOffsetMs).toBe(0);
        expect(track.endOffsetMs).toBeNull();
        expect(track.fadeInMs).toBe(0);
        expect(track.fadeOutMs).toBe(0);
    });

    it('derives offsets and fades from the first segment without a cut file', () => {
        const step = new DubbingVideoStep('s1', 'Step', '/tmp/src.mp4', 'd', '1min', segments);
        const track = new DubbingVideoTrack(step);

        expect(track.src).toBe('/tmp/src.mp4');
        expect(track.startOffsetMs).toBe(2000);
        expect(track.endOffsetMs).toBe(9000);
        expect(track.fadeInMs).toBe(300);
        expect(track.fadeOutMs).toBe(400);
        expect(track.paused).toBe(true);
    });

    it('falls back to defaults when there is no segment', () => {
        const track = new DubbingVideoTrack(new DubbingVideoStep('s1', 'Step', '/tmp/src.mp4', 'd', '1min'));

        expect(track.startOffsetMs).toBe(0);
        expect(track.endOffsetMs).toBeNull();
        expect(track.fadeInMs).toBe(1000);
        expect(track.fadeOutMs).toBe(1000);
    });
});
