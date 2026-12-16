import { saintOfDay, SAINT_KEYS } from '../saints';
import moment from 'moment';

describe('saints', () => {
    it('has exactly the 366 days of a leap year, with a name each', () => {
        const expected = [];
        for (let day = moment('2024-01-01'); day.year() === 2024; day.add(1, 'day')) expected.push(day.format('MM-DD'));

        expect(SAINT_KEYS).toHaveLength(366);
        expect([...SAINT_KEYS].sort()).toEqual(expected);
        for (const key of SAINT_KEYS) expect(saintOfDay(`2024-${key}`).trim()).not.toBe('');
    });

    it('uses Saint, Sainte and Saints correctly', () => {
        expect(saintOfDay('1991-12-01')).toBe('Sainte Florence');
        expect(saintOfDay('1991-12-06')).toBe('Saint Nicolas');
        expect(saintOfDay('2024-06-29')).toBe('Saints Pierre et Paul');
    });

    it('keeps the names of feasts', () => {
        expect(saintOfDay('2023-12-25')).toBe('Noël');
        expect(saintOfDay('2023-11-01')).toBe('Toussaint');
    });

    it('answers for 29 February and ignores the year', () => {
        expect(saintOfDay('2023-02-28')).toBe(saintOfDay('1990-02-28'));
        expect(saintOfDay('2024-02-29')).toBe('Saint Auguste');
    });

    it('returns an empty string for an invalid date', () => {
        expect(saintOfDay('')).toBe('');
        expect(saintOfDay(undefined)).toBe('');
        expect(saintOfDay('1991-13-45')).toBe('');
    });
});
