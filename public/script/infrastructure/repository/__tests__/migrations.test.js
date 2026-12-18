const os = require('os');
const fs = require('fs');
const Store = require('electron-store').default;
const migrations = require('../migrations.js');

describe('migrations 0.1.0 (folders/audios_* -> flat tracks)', () => {
    let legacyPath;

    afterEach(() => {
        if (legacyPath && fs.existsSync(legacyPath)) fs.unlinkSync(legacyPath);
    });

    it("copies every folder's audios into a flat tracks array tagged Musique, without deleting the old folders/audios_* keys", () => {
        const name = 'test-migration-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.0.1', migrations});
        legacyPath = legacy.path;
        legacy.set('folders', [{id: 'f1', name: 'Rock', color: '#ff0000', createdAt: '2024-01-01', updatedAt: '2024-01-01'}]);
        legacy.set('audios_f1', [
            {id: 'a1', name: 'Track A', src: '/tmp/a1.mp3', color: '#00ff00', playing: false, createdAt: '2024-02-01', updatedAt: '2024-02-02'},
        ]);

        const migrated = new Store({name, cwd, projectVersion: '0.1.0', migrations});

        expect(migrated.get('tracks')).toEqual([
            {id: 'a1', name: 'Track A', src: '/tmp/a1.mp3', color: '#00ff00', tag: 'Musique', createdAt: '2024-02-01', updatedAt: '2024-02-02'},
        ]);
        expect(migrated.get('folders')).toEqual([{id: 'f1', name: 'Rock', color: '#ff0000', createdAt: '2024-01-01', updatedAt: '2024-01-01'}]);
        expect(migrated.get('audios_f1')).toEqual([
            {id: 'a1', name: 'Track A', src: '/tmp/a1.mp3', color: '#00ff00', playing: false, createdAt: '2024-02-01', updatedAt: '2024-02-02'},
        ]);
    });

    it('is additive: appends to any pre-existing tracks instead of overwriting them', () => {
        const name = 'test-migration-additive-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.0.1', migrations});
        legacyPath = legacy.path;
        legacy.set('tracks', [{id: 'existing', name: 'Existing Track', src: '/tmp/e.mp3', color: '#000000', tag: 'Disco'}]);
        legacy.set('folders', [{id: 'f1', name: 'Rock', color: '#ff0000'}]);
        legacy.set('audios_f1', [{id: 'a1', name: 'Track A', src: '/tmp/a1.mp3', color: '#00ff00', createdAt: '2024-02-01', updatedAt: '2024-02-02'}]);

        const migrated = new Store({name, cwd, projectVersion: '0.1.0', migrations});

        expect(migrated.get('tracks')).toEqual([
            {id: 'existing', name: 'Existing Track', src: '/tmp/e.mp3', color: '#000000', tag: 'Disco'},
            {id: 'a1', name: 'Track A', src: '/tmp/a1.mp3', color: '#00ff00', tag: 'Musique', createdAt: '2024-02-01', updatedAt: '2024-02-02'},
        ]);
    });

    it('leaves an empty tracks array when there are no folders at all', () => {
        const name = 'test-migration-empty-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.0.1', migrations});
        legacyPath = legacy.path;

        const migrated = new Store({name, cwd, projectVersion: '0.1.0', migrations});

        expect(migrated.get('tracks')).toEqual([]);
    });
});

describe('migrations 0.3.0 (tag string -> tags[] + seed Tag store)', () => {
    let legacyPath;

    afterEach(() => {
        if (legacyPath && fs.existsSync(legacyPath)) fs.unlinkSync(legacyPath);
    });

    it('seeds the 2 fixed tags with their historical colors when the tag store is empty', () => {
        const name = 'test-migration-030-seed-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.1.0', migrations});
        legacyPath = legacy.path;

        const migrated = new Store({name, cwd, projectVersion: '0.3.0', migrations});

        const tags = migrated.get('tags');
        expect(tags).toHaveLength(2);
        expect(tags.map(t => t.name)).toEqual(['Musique', 'Bruitage']);
        expect(tags.map(t => t.color)).toEqual(['#4C6EFF', '#F76707']);
        tags.forEach(t => expect(t.id).toEqual(expect.any(String)));
    });

    it('does not duplicate fixed tags if they already exist (idempotent)', () => {
        const name = 'test-migration-030-idempotent-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.1.0', migrations});
        legacyPath = legacy.path;
        legacy.set('tags', [{id: 'existing-musique', name: 'Musique', color: '#4C6EFF'}]);

        const migrated = new Store({name, cwd, projectVersion: '0.3.0', migrations});

        const tags = migrated.get('tags');
        expect(tags.filter(t => t.name === 'Musique')).toHaveLength(1);
        expect(tags.find(t => t.name === 'Musique').id).toBe('existing-musique');
        expect(tags.map(t => t.name).sort()).toEqual(['Bruitage', 'Musique']);
    });

    it("rewrites each track's tag string into a tags id array, dropping the tag and color fields", () => {
        const name = 'test-migration-030-rewrite-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.1.0', migrations});
        legacyPath = legacy.path;
        legacy.set('tracks', [
            {id: 't1', name: 'Track One', src: '/tmp/t1.mp3', color: '#4C6EFF', tag: 'Musique', createdAt: '2024-01-01', updatedAt: '2024-01-01'},
            {id: 't2', name: 'Track Two', src: '/tmp/t2.mp3', color: '#F76707', tag: 'Bruitage'},
        ]);

        const migrated = new Store({name, cwd, projectVersion: '0.3.0', migrations});

        const tags = migrated.get('tags');
        const musiqueId = tags.find(t => t.name === 'Musique').id;
        const bruitageId = tags.find(t => t.name === 'Bruitage').id;
        const tracks = migrated.get('tracks');

        expect(tracks.find(t => t.id === 't1')).toEqual({id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: [musiqueId], createdAt: '2024-01-01', updatedAt: '2024-01-01'});
        expect(tracks.find(t => t.id === 't2')).toEqual({id: 't2', name: 'Track Two', src: '/tmp/t2.mp3', tags: [bruitageId]});
    });

    it('falls back to an empty tags array when the legacy tag name has no match', () => {
        const name = 'test-migration-030-fallback-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.1.0', migrations});
        legacyPath = legacy.path;
        legacy.set('tracks', [{id: 't1', name: 'Track One', src: '/tmp/t1.mp3', color: '#000', tag: 'Jazz'}]);

        const migrated = new Store({name, cwd, projectVersion: '0.3.0', migrations});

        expect(migrated.get('tracks').find(t => t.id === 't1')).toEqual({id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: []});
    });

    it('leaves a track untouched if it was already migrated (tags already an array)', () => {
        const name = 'test-migration-030-already-migrated-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();

        const legacy = new Store({name, cwd, projectVersion: '0.1.0', migrations});
        legacyPath = legacy.path;
        legacy.set('tracks', [{id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: ['some-tag-id']}]);

        const migrated = new Store({name, cwd, projectVersion: '0.3.0', migrations});

        expect(migrated.get('tracks')).toEqual([{id: 't1', name: 'Track One', src: '/tmp/t1.mp3', tags: ['some-tag-id']}]);
    });
});

describe('migrations 0.11.0 (remove the Musique and Bruitage tags)', () => {
    let legacyPath;

    afterEach(() => {
        if (legacyPath && fs.existsSync(legacyPath)) fs.unlinkSync(legacyPath);
    });

    const legacyStore = suffix => {
        const name = 'test-migration-0110-' + suffix + '-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();
        const legacy = new Store({name, cwd, projectVersion: '0.10.0', migrations});
        legacyPath = legacy.path;
        return {legacy, name, cwd};
    };

    it('sets the missing kind from the Bruitage tag before removing both tags, keeping other tags and fields', () => {
        const {legacy, name, cwd} = legacyStore('kind');
        legacy.set('tags', [
            {id: 'tm', name: 'Musique', color: '#4C6EFF'},
            {id: 'tb', name: 'Bruitage', color: '#F76707'},
            {id: 'tj', name: 'Jazz', color: '#000'},
        ]);
        legacy.set('tracks', [
            {id: 'a', name: 'A', src: '/a.mp3', tags: ['tm'], startOffsetMs: 5},
            {id: 'b', name: 'B', src: '/b.wav', tags: ['tb', 'tj']},
            {id: 'c', name: 'C', src: '/c.mp3', tags: ['tm', 'tj'], kind: 'bruitage'},
            {id: 'd', name: 'D', src: '/d.mp3', tags: ['tj']},
        ]);

        const migrated = new Store({name, cwd, projectVersion: '0.11.0', migrations});

        expect(migrated.get('tags')).toEqual([{id: 'tj', name: 'Jazz', color: '#000'}]);
        expect(migrated.get('tracks')).toEqual([
            {id: 'a', name: 'A', src: '/a.mp3', tags: [], startOffsetMs: 5, kind: 'musique'},
            {id: 'b', name: 'B', src: '/b.wav', tags: ['tj'], kind: 'bruitage'},
            {id: 'c', name: 'C', src: '/c.mp3', tags: ['tj'], kind: 'bruitage'},
            {id: 'd', name: 'D', src: '/d.mp3', tags: ['tj'], kind: 'musique'},
        ]);
    });

    it('tolerates missing tracks and tags keys and tracks without a tags array', () => {
        const {legacy, name, cwd} = legacyStore('missing');
        legacy.set('tracks', [{id: 'a', name: 'A', src: '/a.mp3'}]);

        const migrated = new Store({name, cwd, projectVersion: '0.11.0', migrations});

        expect(migrated.get('tags')).toEqual([]);
        expect(migrated.get('tracks')).toEqual([{id: 'a', name: 'A', src: '/a.mp3', tags: [], kind: 'musique'}]);

        const second = legacyStore('empty');
        const migratedEmpty = new Store({name: second.name, cwd: second.cwd, projectVersion: '0.11.0', migrations});
        expect(migratedEmpty.get('tracks')).toEqual([]);
        expect(migratedEmpty.get('tags')).toEqual([]);
        fs.unlinkSync(migratedEmpty.path);
    });
});

describe('migrations 0.15.0 (remove the workflow color)', () => {
    it('strips color from every workflow and keeps the other fields', () => {
        const name = 'test-migration-wf-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();
        const legacy = new Store({name, cwd, projectVersion: '0.11.0', migrations});
        legacy.set('workflows', [
            {id: 'w1', name: 'A', color: '#fff', themeId: 't1', createdAt: 'x', updatedAt: 'y'},
            {id: 'w2', name: 'B', color: '#000'},
        ]);

        const migrated = new Store({name, cwd, projectVersion: '0.15.0', migrations});

        expect(migrated.get('workflows')).toEqual([
            {id: 'w1', name: 'A', themeId: 't1', createdAt: 'x', updatedAt: 'y'},
            {id: 'w2', name: 'B'},
        ]);
        fs.unlinkSync(migrated.path);
    });

    it('tolerates a missing workflows key', () => {
        const name = 'test-migration-wf-empty-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const cwd = os.tmpdir();
        const legacy = new Store({name, cwd, projectVersion: '0.11.0', migrations});
        legacy.set('tags', []);

        const migrated = new Store({name, cwd, projectVersion: '0.15.0', migrations});

        expect(migrated.get('workflows')).toEqual([]);
        fs.unlinkSync(migrated.path);
    });
});
