import {extractDurationMs, formatRoundedDuration, splitMs, joinMs, formatMs, formatTimecode, parseTimecode} from '../duration';

describe('formatRoundedDuration', () => {
    it.each([
        [165000, '2min45'],
        [90000, '1min30'],
        [180000, '3min'],
        [172000, '2min45'],
        [173000, '3min'],
        [45000, '45s'],
        [3000, '15s'],
        [60000, '1min'],
        [67000, '1min'],
        [68000, '1min15'],
    ])('%i ms -> %s', (ms, expected) => {
        expect(formatRoundedDuration(ms)).toBe(expected);
    });

    it('returns null for an unusable duration', () => {
        expect(formatRoundedDuration(0)).toBeNull();
        expect(formatRoundedDuration(NaN)).toBeNull();
        expect(formatRoundedDuration(-1)).toBeNull();
    });
});

describe('extractDurationMs', () => {
    it('uses the whole media when no offsets are set', () => {
        expect(extractDurationMs({}, 120000)).toBe(120000);
    });

    it('subtracts the start offset and stops at the end offset', () => {
        expect(extractDurationMs({startOffsetMs: '10000', endOffsetMs: '70000'}, 120000)).toBe(60000);
    });

    it('treats an empty end offset as the end of the media', () => {
        expect(extractDurationMs({startOffsetMs: 20000, endOffsetMs: ''}, 120000)).toBe(100000);
    });

    it('caps the end offset at the media duration', () => {
        expect(extractDurationMs({endOffsetMs: 500000}, 120000)).toBe(120000);
    });

    it('returns null when the media duration is unknown or the window is empty', () => {
        expect(extractDurationMs({}, null)).toBeNull();
        expect(extractDurationMs({startOffsetMs: 130000}, 120000)).toBeNull();
    });
});

describe('splitMs', () => {
    it('splits a total into minutes, seconds and milliseconds', () => {
        expect(splitMs(65250)).toEqual({min: '1', sec: '5', ms: '250'});
        expect(splitMs('1000')).toEqual({min: '0', sec: '1', ms: '0'});
    });

    it.each([[''], [null], [undefined]])('returns empty parts for %p', (value) => {
        expect(splitMs(value)).toEqual({min: '', sec: '', ms: ''});
    });
});

describe('joinMs', () => {
    it('sums the parts into milliseconds', () => {
        expect(joinMs({min: '1', sec: '5', ms: '250'})).toBe(65250);
        expect(joinMs({min: '', sec: '12', ms: ''})).toBe(12000);
    });

    it('accepts seconds above 59', () => {
        expect(joinMs({min: '0', sec: '90', ms: '0'})).toBe(90000);
    });

    it('returns an empty string when every part is empty', () => {
        expect(joinMs({min: '', sec: '', ms: ''})).toBe('');
    });

    it('keeps a negative part so validation can reject it', () => {
        expect(joinMs({min: '', sec: '', ms: '-1'})).toBe(-1);
    });
});

describe('formatMs', () => {
    it.each([
        [65250, '1:05.250'],
        [0, '0:00.000'],
        ['9000', '0:09.000'],
        ['', '0:00.000'],
    ])('%p -> %s', (value, expected) => {
        expect(formatMs(value)).toBe(expected);
    });
});

describe('formatTimecode', () => {
    it.each([
        [42000, '00:42.000'],
        [1236378, '20:36.378'],
        [7500000, '125:00.000'],
        [0, '00:00.000'],
        ['', ''],
        [null, ''],
    ])('%p -> %p', (value, expected) => {
        expect(formatTimecode(value)).toBe(expected);
    });
});

describe('parseTimecode', () => {
    it.each([
        ['20:36.378', 1236378],
        ['1:5', 65000],
        ['01:05.25', 65250],
        ['1:05.', 65000],
        ['42', 42000],
        ['3.5', 3500],
        ['125:00.000', 7500000],
        ['  00:12.345 ', 12345],
        ['', ''],
        ['   ', ''],
        ['1:60', null],
        ['abc', null],
        ['1:2:3', null],
        ['1.2345', null],
        ['-5', null],
    ])('%p -> %p', (text, expected) => {
        expect(parseTimecode(text)).toBe(expected);
    });
});

describe('segmentsDurationMs', () => {
    const {segmentsDurationMs, segmentErrors} = require('../duration');

    it('sums the segment durations, treating a blank end as the media duration', () => {
        expect(segmentsDurationMs([{startOffsetMs: 0, endOffsetMs: 5000}, {startOffsetMs: 10000, endOffsetMs: ''}], 20000)).toBe(15000);
    });

    it('returns null without segments or with an unusable one', () => {
        expect(segmentsDurationMs([], 1000)).toBeNull();
        expect(segmentsDurationMs([{startOffsetMs: 0, endOffsetMs: ''}], null)).toBeNull();
        expect(segmentsDurationMs([{startOffsetMs: 5, endOffsetMs: 5}], 1000)).toBeNull();
    });

    it('reports segment errors', () => {
        expect(segmentErrors({startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 1000, fadeOutMs: 1000}, 6000)).toEqual({});
        expect(segmentErrors({startOffsetMs: -1, endOffsetMs: 5000}, null).start).toBe('start');
        expect(segmentErrors({startOffsetMs: 0, endOffsetMs: 7000}, 6000).end).toBe('endTooLate');
        expect(segmentErrors({startOffsetMs: 0, endOffsetMs: 1500, fadeInMs: 1000, fadeOutMs: 1000}, null).fade).toBe('fadeSum');
    });
});
