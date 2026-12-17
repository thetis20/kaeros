import { withNumberOnes } from '../numberOnes';

const m = (id, artiste, titre, extra = {}) => ({ id, kind: 'musique', name: id, artiste, titre, ...extra });
const run = (date, artiste, titre, semaines, trackId = null) => ({ date, artiste, titre, semaines, trackId });

describe('withNumberOnes', () => {
    it('sums weeks and takes the earliest date over several runs of one song', () => {
        const [track] = withNumberOnes([m('a', 'Goldman', 'Je te donne')], [
            run('1985-07-06', 'Goldman', 'Je te donne', 1),
            run('1985-04-20', 'goldman', 'JE TE DONNE', 2),
        ]);
        expect(track.datePremiereN1).toBe('1985-04-20');
        expect(track.semainesN1).toBe(3);
    });

    it('gives priority to the explicit link even when artiste and titre differ', () => {
        const [track] = withNumberOnes([m('a', 'Un', 'Titre')], [run('1990-01-06', 'Autre', 'Autre', 4, 'a')]);
        expect(track.semainesN1).toBe(4);
    });

    it('does not count a run linked to another existing track', () => {
        const tracks = withNumberOnes([m('a', 'Eux', 'Titre'), m('b', 'Autre', 'Autre')], [run('1990-01-06', 'Eux', 'Titre', 4, 'b')]);
        expect(tracks[0]).not.toHaveProperty('semainesN1');
        expect(tracks[1].semainesN1).toBe(4);
    });

    it('falls back on artiste and titre when the linked track was deleted or is a bruitage', () => {
        const tracks = withNumberOnes([m('a', 'Eux', 'Titre'), m('fx', 'Eux', 'Titre', { kind: 'bruitage' })], [
            run('1990-01-06', 'Eux', 'Titre', 2, 'gone'),
            run('1990-02-06', 'Eux', 'Titre', 1, 'fx'),
        ]);
        expect(tracks[0].semainesN1).toBe(3);
        expect(tracks[1]).not.toHaveProperty('semainesN1');
    });

    it('does not match a cover sharing only the title', () => {
        const [track] = withNumberOnes([m('a', 'Reprise', 'Titre')], [run('1990-01-06', 'Original', 'Titre', 5)]);
        expect(track).not.toHaveProperty('datePremiereN1');
        expect(track).not.toHaveProperty('semainesN1');
    });

    it('gives unlinked runs to the first of several tracks with the same artiste and titre', () => {
        const tracks = withNumberOnes([m('a', 'Eux', 'Titre'), m('b', 'Eux', 'Titre')], [run('1990-01-06', 'Eux', 'Titre', 2)]);
        expect(tracks[0].semainesN1).toBe(2);
        expect(tracks[1]).not.toHaveProperty('semainesN1');
    });

    it('drops stale fields, gives nothing to bruitages and never mutates', () => {
        const input = [m('a', 'Eux', 'Titre', { datePremiereN1: '1900-01-01', semainesN1: 9 }), m('fx', 'Eux', 'Titre', { kind: 'bruitage', semainesN1: 2 })];
        const snapshot = JSON.parse(JSON.stringify(input));
        const output = withNumberOnes(input, []);
        expect(output[0]).not.toHaveProperty('semainesN1');
        expect(output[0]).not.toHaveProperty('datePremiereN1');
        expect(output[1]).not.toHaveProperty('semainesN1');
        expect(output[0]).not.toBe(input[0]);
        expect(input).toEqual(snapshot);
    });
});
