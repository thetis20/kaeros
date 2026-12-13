import '../i18n';
import i18n from 'i18next';
import { trackLabel } from '../trackLabel';

const t = (key, options) => i18n.t(key, options);

describe('trackLabel', () => {
    it('returns the name for a bruitage', () => {
        expect(trackLabel({ kind: 'bruitage', name: 'Applaudissements', artiste: 'A', titre: 'B' }, t)).toBe('Applaudissements');
    });

    it('returns the name when artiste or titre is missing', () => {
        expect(trackLabel({ kind: 'musique', name: 'Nom', artiste: 'A' }, t)).toBe('Nom');
    });

    it('treats a missing kind as musique', () => {
        expect(trackLabel({ name: 'Nom', artiste: 'A', titre: 'B' }, t)).toBe('A — B');
    });

    it('appends the year and the weeks at number one', () => {
        expect(trackLabel({ kind: 'musique', name: 'x', artiste: 'Daft Punk', titre: 'One More Time', annee: 2000, semainesN1: 12 }, t))
            .toBe('Daft Punk — One More Time · 2000 · 12 sem. n°1');
    });

    it('uses the singular form for one week', () => {
        expect(trackLabel({ kind: 'musique', name: 'x', artiste: 'A', titre: 'B', semainesN1: 1 }, t)).toBe('A — B · 1 sem. n°1');
    });
});
