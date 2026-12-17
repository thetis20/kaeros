import { findTrackForHit } from '../trackMatch';

const m = (id, artiste, titre, kind = 'musique') => ({ id, kind, name: id, artiste, titre });

describe('findTrackForHit', () => {
    it('matches ignoring case and accents', () => {
        const tracks = [m('a', 'Mylène Farmer', 'Désenchantée')];
        expect(findTrackForHit(tracks, { artiste: 'MYLENE FARMER', titre: 'desenchantee' })).toBe(tracks[0]);
    });

    it('normalizes featuring variants', () => {
        const tracks = [m('a', 'Daft Punk feat. Pharrell', 'Get Lucky')];
        expect(findTrackForHit(tracks, { artiste: 'Daft Punk featuring Pharrell', titre: 'Get Lucky' })).toBe(tracks[0]);
        expect(findTrackForHit(tracks, { artiste: 'Daft Punk ft Pharrell', titre: 'Get Lucky' })).toBe(tracks[0]);
        expect(findTrackForHit(tracks, { artiste: 'Daft Punk & Pharrell', titre: 'Get Lucky' })).toBe(tracks[0]);
        expect(findTrackForHit(tracks, { artiste: 'Daft Punk et Pharrell', titre: 'Get Lucky' })).toBe(tracks[0]);
    });

    it('collapses punctuation and whitespace', () => {
        const tracks = [m('a', 'AC/DC', "Hells  Bells!")];
        expect(findTrackForHit(tracks, { artiste: 'AC DC', titre: 'Hells Bells' })).toBe(tracks[0]);
    });

    it('prefers the exact artiste and titre match', () => {
        const tracks = [m('a', 'Autre', 'Titre'), m('b', 'Eux', 'Titre')];
        expect(findTrackForHit(tracks, { artiste: 'Eux', titre: 'Titre' })).toBe(tracks[1]);
    });

    it('falls back on the titre when it is unique', () => {
        const tracks = [m('a', 'Johnny Hallyday', 'Que je t aime'), m('b', 'X', 'Y')];
        expect(findTrackForHit(tracks, { artiste: 'Johnny', titre: 'Que je t’aime' })).toBe(tracks[0]);
    });

    it('returns null when the titre is ambiguous', () => {
        const tracks = [m('a', 'A', 'Titre'), m('b', 'B', 'Titre')];
        expect(findTrackForHit(tracks, { artiste: 'C', titre: 'Titre' })).toBeNull();
    });

    it('ignores bruitages and tracks without artiste or titre', () => {
        const tracks = [m('a', 'A', 'Titre', 'bruitage'), { id: 'b', kind: 'musique', name: 'Titre' }];
        expect(findTrackForHit(tracks, { artiste: 'A', titre: 'Titre' })).toBeNull();
    });
});

describe('findTrackForHit with trackId', () => {
    it('prefers the linked track over artiste and titre', () => {
        const tracks = [m('a', 'Eux', 'Titre'), m('b', 'Autre', 'Autre titre')];
        expect(findTrackForHit(tracks, { artiste: 'Eux', titre: 'Titre', trackId: 'b' })).toBe(tracks[1]);
    });

    it('falls back when the linked track no longer exists', () => {
        const tracks = [m('a', 'Eux', 'Titre')];
        expect(findTrackForHit(tracks, { artiste: 'Eux', titre: 'Titre', trackId: 'gone' })).toBe(tracks[0]);
    });

    it('ignores a link to a bruitage and treats a missing kind as musique', () => {
        const tracks = [m('a', 'Eux', 'Titre'), m('fx', 'X', 'Y', 'bruitage'), { id: 'legacy', name: 'l' }];
        expect(findTrackForHit(tracks, { artiste: 'Eux', titre: 'Titre', trackId: 'fx' })).toBe(tracks[0]);
        expect(findTrackForHit(tracks, { artiste: 'Z', titre: 'Z', trackId: 'legacy' })).toBe(tracks[2]);
    });
});
