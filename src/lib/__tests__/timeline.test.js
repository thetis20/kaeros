import {msToPx, pxToMs, frameMs, stepFrames, tickStep, snap, applyDrag, formatTimecode, frameIndex} from '../timeline';

describe('timeline', () => {
    it('converts between ms and px', () => {
        expect(msToPx(2000, 0.1)).toBeCloseTo(200);
        expect(pxToMs(200, 0.1)).toBeCloseTo(2000);
    });

    it('computes frame duration', () => {
        expect(frameMs()).toBe(40);
        expect(frameMs(50)).toBe(20);
    });

    it('steps by frames from the nearest frame boundary and clamps at 0', () => {
        expect(stepFrames(1010, 1)).toBe(1040);
        expect(stepFrames(1030, -1)).toBe(1000);
        expect(stepFrames(10, -5)).toBe(0);
        expect(stepFrames(0, 0)).toBe(0);
        expect(stepFrames(1000, 2, 50)).toBe(1040);
    });

    it('indexes frames and formats timecodes', () => {
        expect(frameIndex(1000)).toBe(25);
        expect(frameIndex(1039)).toBe(25);
        expect(formatTimecode(0)).toBe('00:00:00.000');
        expect(formatTimecode(3723456)).toBe('01:02:03.456');
        expect(formatTimecode(-5)).toBe('00:00:00.000');
    });

    describe('tickStep', () => {
        it('picks the smallest major wide enough', () => {
            expect(tickStep(1).major).toBe(100);
            expect(tickStep(0.1).major).toBe(1000);
            expect(tickStep(0.01).major).toBe(10000);
        });

        it('uses the frame when zoomed far in', () => {
            const {major, minor} = tickStep(5);
            expect(major).toBe(40);
            expect(minor).toBe(40);
        });

        it('subdivides with a minor step of at least 8px', () => {
            const {major, minor} = tickStep(0.1);
            expect(major).toBe(1000);
            expect(minor).toBe(200);
            expect(minor * 0.1).toBeGreaterThanOrEqual(8);
        });

        it('falls back to the largest step when very zoomed out', () => {
            expect(tickStep(0.00001).major).toBe(600000);
        });
    });

    describe('snap', () => {
        it('snaps to the nearest target within tolerance', () => {
            expect(snap(1000, [900, 1050, 2000], 8, 0.1)).toBe(1050);
        });

        it('keeps the value when nothing is close', () => {
            expect(snap(1000, [1200], 8, 0.1)).toBe(1000);
            expect(snap(1000, [], 8, 0.1)).toBe(1000);
        });
    });

    describe('applyDrag', () => {
        const seg = {startOffsetMs: 2000, endOffsetMs: 5000};

        it('moves while preserving length and clamping', () => {
            expect(applyDrag(seg, 'move', 1000, 10000)).toEqual({startOffsetMs: 3000, endOffsetMs: 6000});
            expect(applyDrag(seg, 'move', -5000, 10000)).toEqual({startOffsetMs: 0, endOffsetMs: 3000});
            expect(applyDrag(seg, 'move', 9000, 10000)).toEqual({startOffsetMs: 7000, endOffsetMs: 10000});
        });

        it('drags the start without crossing the end', () => {
            expect(applyDrag(seg, 'start', 500, 10000)).toEqual({startOffsetMs: 2500, endOffsetMs: 5000});
            expect(applyDrag(seg, 'start', 9000, 10000)).toEqual({startOffsetMs: 4900, endOffsetMs: 5000});
            expect(applyDrag(seg, 'start', -9000, 10000)).toEqual({startOffsetMs: 0, endOffsetMs: 5000});
        });

        it('drags the end without crossing the start', () => {
            expect(applyDrag(seg, 'end', 500, 10000)).toEqual({startOffsetMs: 2000, endOffsetMs: 5500});
            expect(applyDrag(seg, 'end', -9000, 10000)).toEqual({startOffsetMs: 2000, endOffsetMs: 2100});
            expect(applyDrag(seg, 'end', 9000, 10000)).toEqual({startOffsetMs: 2000, endOffsetMs: 10000});
        });

        it('rounds to integers and honours a custom minimum', () => {
            expect(applyDrag(seg, 'start', 10.6, 10000)).toEqual({startOffsetMs: 2011, endOffsetMs: 5000});
            expect(applyDrag(seg, 'start', 9000, 10000, 500)).toEqual({startOffsetMs: 4500, endOffsetMs: 5000});
        });

        it('accepts string and blank values', () => {
            expect(applyDrag({startOffsetMs: '1000', endOffsetMs: ''}, 'end', 0, 8000)).toEqual({startOffsetMs: 1000, endOffsetMs: 8000});
        });
    });
});
