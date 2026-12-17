const CreateTrackUseCase = require('../CreateTrackUseCase');

describe('CreateTrackUseCase', () => {
    function fakeRepository() {
        const created = [];
        return {created, create: async (track) => { created.push(track); }};
    }

    it('generates a fresh id and persists a valid track', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        const result = await createTrackUseCase.execute({name: 'Track One', src: '/tmp/t1.mp3', tags: ['tag1']});

        expect(result.id).toEqual(expect.any(String));
        expect(result.id.length).toBeGreaterThan(0);
        expect(result.name).toBe('Track One');
        expect(result.tags).toEqual(['tag1']);
        expect(repository.created).toEqual([result]);
    });

    it('defaults startOffsetMs to 0 when omitted', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        const result = await createTrackUseCase.execute({name: 'Track One', src: '/tmp/t1.mp3', tags: ['tag1']});

        expect(result.startOffsetMs).toBe(0);
    });

    it('persists a normalized startOffsetMs when provided', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        const result = await createTrackUseCase.execute({name: 'Track One', src: '/tmp/t1.mp3', tags: ['tag1'], startOffsetMs: '250'});

        expect(result.startOffsetMs).toBe(250);
    });

    it('throws and does not persist when the track is invalid', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        await expect(createTrackUseCase.execute({name: '', src: '/tmp/t1.mp3', tags: ['tag1']})).rejects.toThrow('Invalid track name');
        expect(repository.created).toEqual([]);
    });

    it('passes kind and music fields to the persisted track', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        const result = await createTrackUseCase.execute({name: 'A — B', src: '/tmp/t.mp3', tags: ['tag1'], kind: 'musique', artiste: 'A', titre: 'B', annee: '1999', datePremiereN1: '1999-01-02', semainesN1: 3});

        expect(result).not.toHaveProperty('datePremiereN1');
        expect(result).not.toHaveProperty('semainesN1');

        expect(result).toMatchObject({kind: 'musique', artiste: 'A', titre: 'B', annee: 1999});
        expect(repository.created).toEqual([result]);
    });

    it('creates a bruitage without music fields', async () => {
        const repository = fakeRepository();
        const createTrackUseCase = new CreateTrackUseCase(repository);

        const result = await createTrackUseCase.execute({name: 'Pop', src: '/tmp/t.mp3', tags: ['tag1'], kind: 'bruitage', artiste: 'ignored'});

        expect(result.kind).toBe('bruitage');
        expect(result).not.toHaveProperty('artiste');
    });
});
