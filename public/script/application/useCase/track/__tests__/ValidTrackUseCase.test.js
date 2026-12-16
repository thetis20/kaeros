const ValidTrackUseCase = require('../ValidTrackUseCase');

describe('ValidTrackUseCase', () => {
    const validTrackUseCase = new ValidTrackUseCase();

    it('accepts a track with a non-empty name and a non-empty tags array', () => {
        const track = {name: 'Track One', tags: ['tag1']};
        expect(validTrackUseCase.execute(track)).toBe(track);
    });

    it('accepts a track with several tags', () => {
        expect(() => validTrackUseCase.execute({name: 'Track One', tags: ['tag1', 'tag2']})).not.toThrow();
    });

    it('rejects a missing or empty name', () => {
        expect(() => validTrackUseCase.execute({name: '', tags: ['tag1']})).toThrow('Invalid track name');
        expect(() => validTrackUseCase.execute({tags: ['tag1']})).toThrow('Invalid track name');
    });

    it('accepts an empty tags array', () => {
        expect(() => validTrackUseCase.execute({name: 'Track One', tags: []})).not.toThrow();
    });

    it('rejects a missing or non-array tags value', () => {
        expect(() => validTrackUseCase.execute({name: 'Track One'})).toThrow('Invalid track tags');
        expect(() => validTrackUseCase.execute({name: 'Track One', tags: 'tag1'})).toThrow('Invalid track tags');
    });

    it('defaults a missing startOffsetMs to 0', () => {
        const track = {name: 'Track One', tags: ['tag1']};
        const result = validTrackUseCase.execute(track);
        expect(result.startOffsetMs).toBe(0);
    });

    it('keeps a valid non-negative integer startOffsetMs', () => {
        const track = {name: 'Track One', tags: ['tag1'], startOffsetMs: 250};
        const result = validTrackUseCase.execute(track);
        expect(result.startOffsetMs).toBe(250);
    });

    it('coerces a numeric string startOffsetMs to a number', () => {
        const track = {name: 'Track One', tags: ['tag1'], startOffsetMs: '250'};
        const result = validTrackUseCase.execute(track);
        expect(result.startOffsetMs).toBe(250);
    });

    it('rejects a negative startOffsetMs', () => {
        expect(() => validTrackUseCase.execute({name: 'Track One', tags: ['tag1'], startOffsetMs: -1})).toThrow('Invalid track start offset');
    });

    it('rejects a non-integer startOffsetMs', () => {
        expect(() => validTrackUseCase.execute({name: 'Track One', tags: ['tag1'], startOffsetMs: 1.5})).toThrow('Invalid track start offset');
    });

    describe('kind and music fields', () => {
        const base = () => ({name: 'T', tags: ['tag1']});

        it('defaults a missing kind to musique', () => {
            expect(validTrackUseCase.execute(base()).kind).toBe('musique');
        });

        it('rejects an unknown kind', () => {
            expect(() => validTrackUseCase.execute({...base(), kind: 'jingle'})).toThrow('Invalid track kind');
        });

        it('strips music fields from a bruitage', () => {
            const track = validTrackUseCase.execute({...base(), kind: 'bruitage', artiste: 'A', titre: 'B', annee: 2000, datePremiereN1: '2000-01-01', semainesN1: 2});
            expect(track).toEqual({name: 'T', tags: ['tag1'], kind: 'bruitage', startOffsetMs: 0});
        });

        it('coerces numeric strings and trims texts', () => {
            const track = validTrackUseCase.execute({...base(), artiste: '  Sheila ', titre: ' Titre', annee: '1965', semainesN1: '14', datePremiereN1: '1965-08-07'});
            expect(track).toMatchObject({artiste: 'Sheila', titre: 'Titre', annee: 1965, semainesN1: 14, datePremiereN1: '1965-08-07'});
        });

        it('removes empty or null music fields', () => {
            const track = validTrackUseCase.execute({...base(), artiste: '', titre: '   ', annee: null, semainesN1: '', datePremiereN1: ''});
            expect(Object.keys(track).sort()).toEqual(['kind', 'name', 'startOffsetMs', 'tags']);
        });

        it('rejects an invalid year', () => {
            expect(() => validTrackUseCase.execute({...base(), annee: 1899})).toThrow('Invalid track year');
            expect(() => validTrackUseCase.execute({...base(), annee: 2101})).toThrow('Invalid track year');
            expect(() => validTrackUseCase.execute({...base(), annee: 'abc'})).toThrow('Invalid track year');
            expect(() => validTrackUseCase.execute({...base(), annee: 1990.5})).toThrow('Invalid track year');
        });

        it('rejects invalid weeks', () => {
            expect(() => validTrackUseCase.execute({...base(), semainesN1: 0})).toThrow('Invalid track weeks');
            expect(() => validTrackUseCase.execute({...base(), semainesN1: 1.5})).toThrow('Invalid track weeks');
        });

        it('rejects a malformed date', () => {
            expect(() => validTrackUseCase.execute({...base(), datePremiereN1: '07/08/1965'})).toThrow('Invalid track date');
        });
    });
});
