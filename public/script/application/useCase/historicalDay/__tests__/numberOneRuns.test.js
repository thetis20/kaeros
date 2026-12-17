const {groupRuns} = require('../numberOneRuns.js');

const entry = (date, artiste, titre) => ({date, artiste, titre});

describe('groupRuns', () => {
    it('returns nothing for no entries', () => {
        expect(groupRuns([])).toEqual([]);
    });

    it('groups consecutive entries of the same song whatever the gap', () => {
        const runs = groupRuns([
            entry('1981-05-04', 'A', 'X'),
            entry('1981-05-11', 'A', 'X'),
            entry('1981-05-25', 'A', 'X'),
            entry('1981-06-01', 'B', 'Y'),
        ]);

        expect(runs).toEqual([
            {date: '1981-05-04', fin: '1981-05-25', artiste: 'A', titre: 'X', semaines: 3, trackId: null, dates: ['1981-05-04', '1981-05-11', '1981-05-25']},
            {date: '1981-06-01', fin: '1981-06-01', artiste: 'B', titre: 'Y', semaines: 1, trackId: null, dates: ['1981-06-01']},
        ]);
    });

    it('forms a second run when a song comes back later', () => {
        const runs = groupRuns([entry('1981-01-03', 'A', 'X'), entry('1981-01-10', 'B', 'Y'), entry('1981-01-17', 'A', 'X')]);

        expect(runs.map((run) => [run.date, run.semaines])).toEqual([['1981-01-03', 1], ['1981-01-10', 1], ['1981-01-17', 1]]);
    });

    it('requires the same artist and the same title', () => {
        const runs = groupRuns([entry('1981-01-03', 'A', 'X'), entry('1981-01-10', 'A', 'Y'), entry('1981-01-17', 'B', 'Y')]);

        expect(runs).toHaveLength(3);
    });

    it('carries the first non-null track link of the run', () => {
        const runs = groupRuns([
            {...entry('1981-01-03', 'A', 'X'), trackId: null},
            {...entry('1981-01-10', 'A', 'X'), trackId: 't1'},
            {...entry('1981-01-17', 'A', 'X'), trackId: 't2'},
            {...entry('1981-01-24', 'B', 'Y'), trackId: 't3'},
            entry('1981-01-31', 'C', 'Z'),
        ]);

        expect(runs.map((run) => run.trackId)).toEqual(['t1', 't3', null]);
    });

    it('keeps a run across a year change', () => {
        const [run] = groupRuns([entry('1980-12-27', 'A', 'X'), entry('1981-01-03', 'A', 'X')]);

        expect(run).toMatchObject({date: '1980-12-27', fin: '1981-01-03', semaines: 2});
    });
});
