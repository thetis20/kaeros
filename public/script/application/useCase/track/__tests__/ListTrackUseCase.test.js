const ListTrackUseCase = require('../ListTrackUseCase');
const Audio = require('../../../entity/Audio');

describe('ListTrackUseCase', () => {
    const noTags = {getAll: async () => []};

    it('reconstructs Audio entities from raw stored track data', async () => {
        const createdAt = new Date('2024-01-01T00:00:00.000Z');
        const updatedAt = new Date('2024-01-02T00:00:00.000Z');
        const fakeRepository = {
            getAll: async () => [{id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: ['tag1'], startOffsetMs: 250, createdAt, updatedAt}],
        };
        const listTrackUseCase = new ListTrackUseCase(fakeRepository, noTags);

        const tracks = await listTrackUseCase.execute();

        expect(tracks).toHaveLength(1);
        expect(tracks[0]).toBeInstanceOf(Audio);
        expect(tracks[0]).toEqual(new Audio('t1', 'Track One', '/tmp/t1.mp3', ['tag1'], 250, createdAt, updatedAt));
    });

    it('defaults startOffsetMs to 0 for tracks stored before the field existed', async () => {
        const fakeRepository = {
            getAll: async () => [{id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: ['tag1']}],
        };
        const listTrackUseCase = new ListTrackUseCase(fakeRepository, noTags);

        const tracks = await listTrackUseCase.execute();

        expect(tracks[0].startOffsetMs).toBe(0);
    });

    it('derives kind bruitage from the Bruitage tag for tracks stored without kind', async () => {
        const tagRepository = {getAll: async () => [{id: 'b', name: 'Bruitage'}, {id: 'm', name: 'Musique'}]};
        const trackRepository = {getAll: async () => [
            {id: 't1', name: 'A', src: '/a', tags: ['b']},
            {id: 't2', name: 'B', src: '/b', tags: ['m']},
            {id: 't3', name: 'C', src: '/c', tags: ['x'], kind: 'musique', artiste: 'Art'},
        ]};

        const tracks = await new ListTrackUseCase(trackRepository, tagRepository).execute();

        expect(tracks.map(t => t.kind)).toEqual(['bruitage', 'musique', 'musique']);
        expect(tracks[2].artiste).toBe('Art');
    });

    it('keeps a stored kind over the tags', async () => {
        const tagRepository = {getAll: async () => [{id: 'b', name: 'Bruitage'}]};
        const trackRepository = {getAll: async () => [{id: 't1', name: 'A', src: '/a', tags: ['b'], kind: 'musique'}]};

        const tracks = await new ListTrackUseCase(trackRepository, tagRepository).execute();

        expect(tracks[0].kind).toBe('musique');
    });

    it('returns an empty array when there are no stored tracks', async () => {
        const fakeRepository = {getAll: async () => []};
        const listTrackUseCase = new ListTrackUseCase(fakeRepository, noTags);

        expect(await listTrackUseCase.execute()).toEqual([]);
    });
});
