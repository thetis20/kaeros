import {extractDurationMs, formatRoundedDuration, splitMs, joinMs, formatMs} from '../duration';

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
