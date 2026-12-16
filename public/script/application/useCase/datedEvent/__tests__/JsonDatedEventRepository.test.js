const fs = require('fs');
const os = require('os');
const path = require('path');
const JsonDatedEventRepository = require('../../../../infrastructure/repository/JsonDatedEventRepository.js');
const {event} = require('./helpers.js');

describe('JsonDatedEventRepository', () => {
    let dir;
    let file;

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-dated-'));
        file = path.join(dir, 'evenements-dates.json');
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        fs.rmSync(dir, {recursive: true, force: true});
        jest.restoreAllMocks();
    });

    it('starts empty without a file, then writes {version, evenements} atomically', () => {
        const repository = new JsonDatedEventRepository(path.join(dir, 'nested'));
        expect(repository.exists()).toBe(false);
        expect(repository.getAll()).toEqual([]);
        repository.saveAll([event()]);
        const nested = path.join(dir, 'nested', 'evenements-dates.json');
        expect(JSON.parse(fs.readFileSync(nested, 'utf8'))).toEqual({version: 1, evenements: [event()]});
        expect(fs.existsSync(`${nested}.tmp`)).toBe(false);
        expect(repository.exists()).toBe(true);
    });

    it('serves reads from the cache until reset', () => {
        const repository = new JsonDatedEventRepository(dir);
        repository.saveAll([event({id: 'a'})]);
        fs.writeFileSync(file, JSON.stringify({version: 1, evenements: [event({id: 'a'}), event({id: 'b'})]}));
        expect(repository.getAll()).toHaveLength(1);
        repository.reset();
        expect(repository.getAll()).toHaveLength(2);
    });

    it.each([
        ['invalid JSON', '{nope'],
        ['wrong shape', JSON.stringify({evenements: []})],
        ['wrong version', JSON.stringify({version: 2, evenements: []})],
        ['an entry that is not an event', JSON.stringify({version: 1, evenements: [{id: 'a'}]})],
        ['a bare array', JSON.stringify([event()])],
    ])('reads an empty list with a warning and refuses to overwrite a file with %s', (name, content) => {
        fs.writeFileSync(file, content);
        const repository = new JsonDatedEventRepository(dir);
        expect(repository.exists()).toBe(true);
        expect(repository.getAll()).toEqual([]);
        expect(console.warn).toHaveBeenCalled();
        expect(() => repository.saveAll([event()])).toThrow('unreadable');
        expect(fs.readFileSync(file, 'utf8')).toBe(content);
    });
});
