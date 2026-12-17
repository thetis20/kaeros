const SaveNumberOneRunUseCase = require('../SaveNumberOneRunUseCase.js');

describe('SaveNumberOneRunUseCase', () => {
    const manifest = {format: 'kaeros-cetait-ici'};
    let entries;
    let repository;
    let useCase;

    const hit = (date, artiste = 'A', titre = 'X') => ({date, artiste, titre});
    const song = ['New', 'Song'];
    const value = (semaines, artiste = ' New ', titre = 'Song') => ({artiste, titre, semaines});

    beforeEach(() => {
        entries = [
            hit('2020-01-04'), hit('2020-01-11'), hit('2020-01-20'),
            hit('2020-03-07', 'B', 'Y'),
        ];
        repository = {
            findNumerosUn: jest.fn(() => entries),
            writeEntries: jest.fn().mockReturnValue(manifest),
        };
        useCase = new SaveNumberOneRunUseCase(repository, () => new Date(2026, 11, 10));
    });

    describe('adding', () => {
        it('writes one entry every 7 days in a single write', () => {
            expect(useCase.execute({date: '2020-02-01', value: value(3)})).toEqual({manifest});

            expect(repository.writeEntries).toHaveBeenCalledTimes(1);
            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-02-01': song, '2020-02-08': song, '2020-02-15': song,
            });
        });

        it('refuses a week overlapping an existing entry, even of the same song', () => {
            expect(useCase.execute({date: '2020-01-20', value: value(1, 'A', 'X')}))
                .toEqual({conflict: {date: '2020-01-20', artiste: 'A', titre: 'X'}});
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });

        it('refuses when an entry falls inside the 6 days following the last week', () => {
            expect(useCase.execute({date: '2020-03-01', value: value(1)}))
                .toEqual({conflict: {date: '2020-03-07', artiste: 'B', titre: 'Y'}});
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });

        it('accepts a start in the middle of an earlier week', () => {
            expect(useCase.execute({date: '2020-01-26', value: value(1)})).toEqual({manifest});
        });

        it('rejects a last week after today', () => {
            expect(() => useCase.execute({date: '2026-12-05', value: value(2)})).toThrow('Date out of range');
            expect(() => useCase.execute({date: '2020-02-01', value: value(1e9)})).toThrow('Invalid semaines');
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });

        it.each([
            [{artiste: '', titre: 'T', semaines: 1}, 'Invalid artiste'],
            [{artiste: 'A', titre: ' ', semaines: 1}, 'Invalid titre'],
            [{artiste: 'A', titre: 'T', semaines: 0}, 'Invalid semaines'],
            [{artiste: 'A', titre: 'T', semaines: 1.5}, 'Invalid semaines'],
            [{artiste: 'A', titre: 'T', semaines: '2'}, 'Invalid semaines'],
        ])('rejects %j', (invalid, message) => {
            expect(() => useCase.execute({date: '2020-02-01', value: invalid})).toThrow(message);
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });

        it('rejects a bad date', () => {
            expect(() => useCase.execute({date: '2030-01-01', value: value(1)})).toThrow('Date out of range');
            expect(() => useCase.execute()).toThrow('Invalid date');
        });
    });

    describe('track link', () => {
        const linked = ['New', 'Song', 'track-1'];

        it('writes the link on every week of a new run', () => {
            useCase.execute({date: '2020-02-01', value: {...value(2), trackId: 'track-1'}});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {'2020-02-01': linked, '2020-02-08': linked});
        });

        it('writes two-element entries for an undefined or null link', () => {
            useCase.execute({date: '2020-02-01', value: {...value(1), trackId: undefined}});
            useCase.execute({date: '2020-02-08', value: {...value(1), trackId: null}});

            expect(repository.writeEntries).toHaveBeenNthCalledWith(1, 'hits', {'2020-02-01': song});
            expect(repository.writeEntries).toHaveBeenNthCalledWith(2, 'hits', {'2020-02-08': song});
        });

        it('adds a link to an existing run', () => {
            useCase.execute({date: '2020-01-04', editing: true, value: {artiste: 'A', titre: 'X', semaines: 3, trackId: 't'}});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-04': ['A', 'X', 't'], '2020-01-11': ['A', 'X', 't'], '2020-01-20': ['A', 'X', 't'],
            });
        });

        it('changes the link of a linked run and extends it with the link', () => {
            entries = [{...hit('2020-01-04'), trackId: 'old'}, {...hit('2020-01-11'), trackId: 'old'}];

            useCase.execute({date: '2020-01-04', editing: true, value: {artiste: 'A', titre: 'X', semaines: 3, trackId: 'new'}});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-04': ['A', 'X', 'new'], '2020-01-11': ['A', 'X', 'new'], '2020-01-18': ['A', 'X', 'new'],
            });
        });

        it('removes the link by rewriting two-element entries', () => {
            entries = [{...hit('2020-01-04'), trackId: 'old'}, {...hit('2020-01-11'), trackId: 'old'}];

            useCase.execute({date: '2020-01-04', editing: true, value: {artiste: 'A', titre: 'X', semaines: 2, trackId: null}});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {'2020-01-04': ['A', 'X'], '2020-01-11': ['A', 'X']});
        });

        it.each(['', '  ', 12, {}, []])('rejects the link %j', (trackId) => {
            expect(() => useCase.execute({date: '2020-02-01', value: {...value(1), trackId}})).toThrow('Invalid trackId');
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });
    });

    describe('editing', () => {
        it('drops the last weeks when shortened', () => {
            useCase.execute({date: '2020-01-04', editing: true, value: value(2, 'A', 'X')});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-20': null, '2020-01-04': ['A', 'X'], '2020-01-11': ['A', 'X'],
            });
        });

        it('keeps irregular existing dates and appends 7 days after the last one', () => {
            useCase.execute({date: '2020-01-04', editing: true, value: value(4, 'A', 'X')});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-04': ['A', 'X'], '2020-01-11': ['A', 'X'], '2020-01-20': ['A', 'X'], '2020-01-27': ['A', 'X'],
            });
        });

        it('rewrites the song on every kept week', () => {
            useCase.execute({date: '2020-01-04', editing: true, value: value(3)});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-04': song, '2020-01-11': song, '2020-01-20': song,
            });
        });

        it('does not check conflicts when nothing is added', () => {
            expect(useCase.execute({date: '2020-01-04', editing: true, value: value(3)})).toEqual({manifest});
        });

        it('ignores its own weeks but refuses other entries in the added range', () => {
            expect(useCase.execute({date: '2020-01-04', editing: true, value: value(11, 'A', 'X')}))
                .toEqual({conflict: {date: '2020-03-07', artiste: 'B', titre: 'Y'}});
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });

        it('throws when no run starts at the date', () => {
            expect(() => useCase.execute({date: '2020-01-11', editing: true, value: value(1)})).toThrow('not found');
        });

        it('rejects an extension past today', () => {
            entries = [hit('2026-11-21'), hit('2026-11-28')];

            expect(() => useCase.execute({date: '2026-11-21', editing: true, value: value(4, 'A', 'X')})).toThrow('Date out of range');
        });
    });

    describe('deleting', () => {
        it('removes every week of the run', () => {
            expect(useCase.execute({date: '2020-01-04', value: null})).toEqual({manifest});

            expect(repository.writeEntries).toHaveBeenCalledWith('hits', {
                '2020-01-04': null, '2020-01-11': null, '2020-01-20': null,
            });
        });

        it('throws when no run starts at the date', () => {
            expect(() => useCase.execute({date: '2020-01-11', value: null})).toThrow('not found');
            expect(repository.writeEntries).not.toHaveBeenCalled();
        });
    });
});
